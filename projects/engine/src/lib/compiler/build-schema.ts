import type { Signal } from '@angular/core';
import {
  validate,
  type SchemaFn,
  type SchemaPath,
  type ValidationError,
} from '@angular/forms/signals';

import type { ValueOp } from '../definition/operators';
import { buildFieldIndex, type IndexedField } from '../definition/references';
import type { FormDefinition } from '../definition/schema/definition.schema';
import type { ValueField } from '../definition/schema/field.schema';
import type { ValueRule } from '../definition/schema/rule.schema';
import {
  compileCondition,
  evaluateCondition,
  staticFieldStates,
  type CompiledCondition,
  type FieldStates,
} from './conditions';
import { defaultTemplate, interpolate, ValueFormatter } from './messages';
import { holds } from './rules/compare';
import { isEmptyValue, type FieldValue, type FormValue } from './values';

/** A validator the application registers by name; a rule refers to it with `{ "validator": name }`. */
export interface NamedValidator {
  /** Default message; accepts `{label}`. A rule's own `message` replaces it. */
  readonly message: string;
  /** True when the value is valid. Never called with an empty value. */
  check(value: FieldValue): boolean;
}

export type ValidatorRegistry = Readonly<Record<string, NamedValidator>>;

export interface CompileOptions {
  /** Today's date as `YYYY-MM-DD`, or a signal holding it. The engine never reads the clock. */
  readonly today: string | Signal<string>;
  /** Locale for dates and numbers inside messages. Defaults to `en-US`. */
  readonly locale?: string;
  /** Custom validators, by the names the definition uses. */
  readonly validators?: ValidatorRegistry;
}

/** Identifies the rule an error comes from: its index in the field's `rules`. */
export interface RuleIdentity {
  readonly index: number;
  readonly op?: ValueOp;
  readonly validator?: string;
}

/** The error a failed value rule reports. `message` is final text, ready to show. */
export interface RuleError extends ValidationError {
  readonly kind: 'fw.rule';
  readonly message: string;
  readonly rule: RuleIdentity;
}

/** Whether a Signal Forms error comes from a value rule of the engine. */
export function isRuleError<E extends ValidationError>(error: E): error is E & RuleError {
  return error.kind === 'fw.rule' && 'rule' in error;
}

/** A rule ready to run: its condition resolved and its message written. */
interface CompiledRule {
  readonly identity: RuleIdentity;
  readonly message: string;
  readonly when?: CompiledCondition;
  readonly passes: (value: FieldValue, today: string) => boolean;
}

interface CompiledField {
  readonly path: string;
  readonly kind: ValueField['kind'];
  readonly rules: readonly CompiledRule[];
}

function compileRule(
  entry: IndexedField & { field: ValueField },
  rule: ValueRule,
  index: number,
  compile: (condition: NonNullable<ValueRule['when']>) => CompiledCondition,
  options: CompileOptions,
  formatter: ValueFormatter,
): CompiledRule | null {
  const { field } = entry;
  const when = rule.when ? compile(rule.when) : undefined;

  if ('validator' in rule) {
    const registered = options.validators?.[rule.validator];
    if (!registered) throw new Error(`Unregistered validator "${rule.validator}"`);
    return {
      identity: { index, validator: rule.validator },
      message: interpolate(rule.message ?? registered.message, field.label, ''),
      when,
      passes: (value) => registered.check(value),
    };
  }

  // Cross-field comparison arrives with RF-05; until then such rules report nothing.
  if ('valueFrom' in rule && rule.valueFrom !== undefined) return null;

  const messageField = {
    kind: field.kind,
    label: field.label,
    options: field.kind === 'select' ? field.options : undefined,
  };
  return {
    identity: { index, op: rule.op },
    message: interpolate(
      rule.message ?? defaultTemplate(messageField, rule),
      field.label,
      formatter.ruleValue(messageField, rule),
    ),
    when,
    passes: (value, today) => holds(field.kind, rule, value, today),
  };
}

const unregisteredValidators = (definition: FormDefinition, options: CompileOptions): string[] => {
  const names = new Set<string>();
  const visit = (fields: FormDefinition['fields']): void => {
    for (const field of fields) {
      if (field.kind === 'group') visit(field.fields);
      else for (const rule of field.rules ?? []) if ('validator' in rule) names.add(rule.validator);
    }
  };
  visit(definition.fields);
  return [...names].filter((name) => !options.validators?.[name]);
};

/** Follows a dotted path through the schema path tree. */
function pathAt(root: SchemaPath<FormValue>, path: string): SchemaPath<FieldValue> {
  let current: unknown = root;
  for (const segment of path.split('.')) current = (current as Record<string, unknown>)[segment];
  return current as SchemaPath<FieldValue>;
}

/**
 * A Signal Forms schema that checks every value field's rules (RF-03). Each field gets one
 * validator that runs its rules in definition order and reports one `RuleError` per failure.
 * Throws when the definition names a validator the options do not register.
 */
export function buildSchema(
  definition: FormDefinition,
  options: CompileOptions,
): SchemaFn<FormValue> {
  const missing = unregisteredValidators(definition, options);
  if (missing.length > 0) {
    throw new Error(
      `The definition uses validators that are not registered: ${missing.map((name) => `"${name}"`).join(', ')}`,
    );
  }

  const { index } = buildFieldIndex(definition);
  const formatter = new ValueFormatter(options.locale ?? 'en-US');
  const states: FieldStates = staticFieldStates(index);
  const today =
    typeof options.today === 'string' ? ((() => options.today) as () => string) : options.today;

  const fields: CompiledField[] = [];
  for (const entry of index.all) {
    const { field } = entry;
    if (field.kind === 'group' || !field.rules?.length) continue;
    const valueEntry = entry as IndexedField & { field: ValueField };
    const compile = (condition: NonNullable<ValueRule['when']>) =>
      compileCondition(condition, index, entry.scope);
    const rules = field.rules
      .map((rule, i) => compileRule(valueEntry, rule, i, compile, options, formatter))
      .filter((rule): rule is CompiledRule => rule !== null);
    if (rules.length > 0) fields.push({ path: entry.path, kind: field.kind, rules });
  }

  return (root) => {
    for (const field of fields) {
      validate(pathAt(root, field.path), (context) => {
        const value = context.value();
        if (isEmptyValue(field.kind, value)) return [];
        const conditionContext = {
          valueOf: (path: string) => context.valueOf(pathAt(root, path)),
          states,
          get today() {
            return today();
          },
        };
        const errors: (RuleError & ValidationError.WithoutFieldTree)[] = [];
        for (const rule of field.rules) {
          if (rule.when && !evaluateCondition(rule.when, conditionContext)) continue;
          if (!rule.passes(value, today())) {
            errors.push({ kind: 'fw.rule', message: rule.message, rule: rule.identity });
          }
        }
        return errors;
      });
    }
  };
}
