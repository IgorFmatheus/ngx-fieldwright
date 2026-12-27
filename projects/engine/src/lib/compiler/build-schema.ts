import type { Signal } from '@angular/core';
import {
  hidden,
  required,
  requiredError,
  validate,
  type FieldContext,
  type SchemaFn,
  type SchemaPath,
  type ValidationError,
} from '@angular/forms/signals';

import type { ValueOp } from '../definition/operators';
import {
  buildFieldIndex,
  resolveReference,
  type FieldIndex,
  type IndexedField,
} from '../definition/references';
import type { FormDefinition } from '../definition/schema/definition.schema';
import type { ValueField } from '../definition/schema/field.schema';
import type { ValueRule } from '../definition/schema/rule.schema';
import {
  compileCondition,
  evaluateCondition,
  type CompiledCondition,
  type ConditionContext,
} from './conditions';
import { DEFAULT_MESSAGES, defaultTemplate, interpolate, ValueFormatter } from './messages';
import { holds } from './rules/compare';
import { isEmptyValue, isMissing, type FieldValue, type FormValue } from './values';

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
  /** True when the value passes, read against the live form for cross-field rules. */
  readonly passes: (value: FieldValue, context: ConditionContext) => boolean;
}

interface CompiledField {
  readonly path: string;
  readonly kind: ValueField['kind'];
  readonly rules: readonly CompiledRule[];
}

/** Visibility of any field, groups included. */
interface CompiledVisibility {
  readonly path: string;
  readonly visibleWhen: CompiledCondition;
}

/** The required rule of a value field. */
interface CompiledRequired {
  readonly path: string;
  readonly kind: ValueField['kind'];
  readonly message: string;
  readonly always: boolean;
  readonly when?: CompiledCondition;
}

/** Angular's own required check: these values are empty for it, so it reports them itself. */
const nativelyEmpty = (value: unknown): boolean =>
  value === '' ||
  value === false ||
  value === null ||
  value === undefined ||
  (typeof value === 'number' && !Number.isFinite(value));

function compileRule(
  entry: IndexedField & { field: ValueField },
  rule: ValueRule,
  index: number,
  fields: FieldIndex,
  compile: (condition: NonNullable<ValueRule['when']>) => CompiledCondition,
  options: CompileOptions,
  formatter: ValueFormatter,
): CompiledRule {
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

  const messageField = {
    kind: field.kind,
    label: field.label,
    options: field.kind === 'select' ? field.options : undefined,
  };
  const template = rule.message ?? defaultTemplate(messageField, rule);

  if ('valueFrom' in rule && rule.valueFrom !== undefined) {
    // RF-02 guarantees the reference resolves to another field of the same kind.
    const source = resolveReference(fields, rule.valueFrom, entry.scope);
    if (!source) throw new Error(`Unknown field "${rule.valueFrom}" in valueFrom`);
    const { op } = rule;
    return {
      identity: { index, op },
      // `{value}` is the other field's label, so the message does not change while typing.
      message: interpolate(template, field.label, source.field.label),
      when,
      passes: (value, context) => {
        // No limit, no error: an empty or hidden source never fails the rule.
        if (!context.states.isVisible(source.path)) return true;
        const limit = context.valueOf(source.path);
        if (isEmptyValue(field.kind, limit)) return true;
        return holds(field.kind, { op, value: limit }, value, context.today);
      },
    };
  }

  return {
    identity: { index, op: rule.op },
    message: interpolate(template, field.label, formatter.ruleValue(messageField, rule)),
    when,
    passes: (value, context) => holds(field.kind, rule, value, context.today),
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
 * A Signal Forms schema for a definition. `visibleWhen` becomes `hidden()` (a hidden group hides
 * its fields, and hidden fields are not validated); `required` and `requiredWhen` become
 * `required()`, never true for a hidden field (RF-04). Each value field gets one validator that
 * runs its value rules in definition order and reports one `RuleError` per failure (RF-03);
 * a rule with `valueFrom` compares with another field's current value (RF-05).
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
  const today =
    typeof options.today === 'string' ? ((() => options.today) as () => string) : options.today;

  const fields: CompiledField[] = [];
  const visibility: CompiledVisibility[] = [];
  const requirements: CompiledRequired[] = [];
  for (const entry of index.all) {
    const { field } = entry;
    const compile = (condition: NonNullable<ValueRule['when']>) =>
      compileCondition(condition, index, entry.scope);
    if (field.visibleWhen) {
      visibility.push({ path: entry.path, visibleWhen: compile(field.visibleWhen) });
    }
    if (field.kind === 'group') continue;

    if (field.required === true || field.requiredWhen) {
      requirements.push({
        path: entry.path,
        kind: field.kind,
        message: interpolate(field.requiredMessage ?? DEFAULT_MESSAGES.required, field.label, ''),
        always: field.required === true,
        when: field.requiredWhen ? compile(field.requiredWhen) : undefined,
      });
    }

    if (!field.rules?.length) continue;
    const valueEntry = entry as IndexedField & { field: ValueField };
    const rules = field.rules.map((rule, i) =>
      compileRule(valueEntry, rule, i, index, compile, options, formatter),
    );
    fields.push({ path: entry.path, kind: field.kind, rules });
  }

  return (root) => {
    /** What conditions read inside one field's logic: values and states of the live form. */
    const contextOf = (context: FieldContext<FieldValue>): ConditionContext => ({
      valueOf: (path) => context.valueOf(pathAt(root, path)),
      states: {
        isVisible: (path) => !context.stateOf(pathAt(root, path)).hidden(),
        // Already false for a hidden field: visibility is folded into the required logic.
        isRequired: (path) => context.stateOf(pathAt(root, path)).required(),
      },
      get today() {
        return today();
      },
    });

    for (const { path, visibleWhen } of visibility) {
      hidden(pathAt(root, path), {
        when: (context) => !evaluateCondition(visibleWhen, contextOf(context)),
      });
    }

    for (const requirement of requirements) {
      const isRequired = (context: FieldContext<FieldValue>): boolean =>
        !context.state.hidden() &&
        (requirement.always ||
          (requirement.when !== undefined &&
            evaluateCondition(requirement.when, contextOf(context))));
      const target = pathAt(root, requirement.path);
      required(target, { message: requirement.message, when: isRequired });
      // Values Angular does not see as empty but the engine does: whitespace-only text and a
      // date that is not YYYY-MM-DD. One required error per field, never two.
      validate(target, (context) => {
        const value = context.value();
        return !nativelyEmpty(value) && isMissing(requirement.kind, value) && isRequired(context)
          ? requiredError({ message: requirement.message })
          : null;
      });
    }

    for (const field of fields) {
      validate(pathAt(root, field.path), (context) => {
        const value = context.value();
        if (isEmptyValue(field.kind, value)) return [];
        const conditions = contextOf(context);
        const errors: (RuleError & ValidationError.WithoutFieldTree)[] = [];
        for (const rule of field.rules) {
          if (rule.when && !evaluateCondition(rule.when, conditions)) continue;
          if (!rule.passes(value, conditions)) {
            errors.push({ kind: 'fw.rule', message: rule.message, rule: rule.identity });
          }
        }
        return errors;
      });
    }
  };
}
