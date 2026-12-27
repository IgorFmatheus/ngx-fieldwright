import { createIssue, type DefinitionIssue, type DefinitionPath } from '../issues';
import type { DefinitionLimits } from '../limits';
import {
  AGE_READING_OPS,
  RULE_KINDS,
  valueProblem,
  type ValueKind,
  type ValueOp,
  type ValueTarget,
} from '../operators';
import type { Condition } from '../schema/condition.schema';
import type { FormDefinition } from '../schema/definition.schema';
import type { ValueField } from '../schema/field.schema';
import type { ValueRule } from '../schema/rule.schema';
import { DependencyGraph, findCycles, type DependencyNode, type DependencyState } from './cycles';
import {
  buildFieldIndex,
  resolveReference,
  type FieldIndex,
  type IndexedField,
  type Scope,
} from '../references';

export interface SemanticOptions {
  readonly limits: DefinitionLimits;
  /** Names of the validators the application registered; when absent, any name is accepted. */
  readonly validators?: readonly string[];
}

/** A state another field's condition reads. */
interface Dependency {
  readonly target: IndexedField;
  readonly state: DependencyState;
}

const node = (field: IndexedField, state: DependencyState): DependencyNode =>
  `${field.path}:${state}`;

const kindsText = (kinds: readonly string[]): string => kinds.join(', ');

function targetOf(entry: IndexedField, read?: 'age'): ValueTarget | null {
  const field = entry.field;
  if (field.kind === 'group') return null;
  return {
    kind: field.kind,
    options: field.kind === 'select' ? field.options.map((option) => option.value) : undefined,
    read,
  };
}

class SemanticChecker {
  readonly issues: DefinitionIssue[] = [];

  constructor(
    private readonly index: FieldIndex,
    private readonly options: SemanticOptions,
  ) {}

  private report(...args: Parameters<typeof createIssue>): void {
    this.issues.push(createIssue(...args));
  }

  private resolve(reference: string, from: Scope, path: DefinitionPath): IndexedField | null {
    const found = resolveReference(this.index, reference, from);
    if (!found) {
      this.report('unknown_reference', path, `There is no field "${reference}"`);
    }
    return found;
  }

  /** Checks `read` on a target of kind `kind`; returns false when it is not allowed. */
  private checkRead(
    read: string | undefined,
    kind: ValueKind,
    op: ValueOp,
    path: DefinitionPath,
  ): boolean {
    if (read === undefined) return true;
    if (kind !== 'date') {
      this.report('rule_not_allowed', path, `The "${read}" reading exists only on date fields`);
      return false;
    }
    if (!AGE_READING_OPS.includes(op)) {
      this.report(
        'rule_not_allowed',
        path,
        `The "${read}" reading works only with: ${kindsText(AGE_READING_OPS)}`,
      );
      return false;
    }
    return true;
  }

  private checkOpAllowed(
    op: ValueOp,
    kind: ValueKind,
    path: DefinitionPath,
    what: string,
  ): boolean {
    const kinds = RULE_KINDS[op];
    if (kinds.includes(kind)) return true;
    this.report(
      'rule_not_allowed',
      path,
      `"${op}" is not allowed on ${what} of kind "${kind}"; it applies to: ${kindsText(kinds)}`,
    );
    return false;
  }

  /** Validates a condition and collects the states it reads. */
  checkCondition(
    condition: Condition,
    path: DefinitionPath,
    from: Scope,
    dependencies: Dependency[],
    depth = 0,
  ): void {
    if ('all' in condition || 'any' in condition) {
      const key = 'all' in condition ? 'all' : 'any';
      const items: readonly Condition[] = 'all' in condition ? condition.all : condition.any;
      if (depth + 1 > this.options.limits.maxConditionDepth) {
        this.report(
          'condition_too_deep',
          path,
          `Composite conditions nest deeper than the limit of ${this.options.limits.maxConditionDepth} levels`,
        );
        return;
      }
      items.forEach((item, i) =>
        this.checkCondition(item, [...path, key, i], from, dependencies, depth + 1),
      );
      return;
    }

    const target = this.resolve(condition.field, from, [...path, 'field']);
    if (!target) return;

    if ('is' in condition) {
      if (condition.is === 'required' && target.field.kind === 'group') {
        this.report(
          'incompatible_reference',
          [...path, 'is'],
          `"${target.path}" is a group and has no required rule`,
        );
        return;
      }
      dependencies.push({ target, state: condition.is });
      return;
    }

    const kind = target.field.kind;
    if (kind === 'group') {
      this.report(
        'incompatible_reference',
        [...path, 'field'],
        `"${target.path}" is a group; a condition can only compare a field's value`,
      );
      return;
    }
    // A hidden field never satisfies a condition, so the comparison depends on its visibility.
    dependencies.push({ target, state: 'visible' });

    if (!this.checkOpAllowed(condition.op, kind, [...path, 'op'], `field "${target.path}"`)) return;
    if (!this.checkRead(condition.read, kind, condition.op, [...path, 'read'])) return;
    const problem = valueProblem(
      targetOf(target, condition.read) as ValueTarget,
      condition.op,
      condition.value,
    );
    if (problem) this.report('incompatible_value', [...path, 'value'], problem);
  }

  private checkRule(
    entry: IndexedField,
    field: ValueField,
    rule: ValueRule,
    path: DefinitionPath,
  ): void {
    if (rule.when) this.checkCondition(rule.when, [...path, 'when'], entry.scope, []);

    if ('validator' in rule) {
      const registered = this.options.validators;
      if (registered && !registered.includes(rule.validator)) {
        this.report(
          'unknown_validator',
          [...path, 'validator'],
          `No validator named "${rule.validator}" is registered`,
        );
      }
      return;
    }

    if (!this.checkOpAllowed(rule.op, field.kind, [...path, 'op'], 'a field')) return;
    const read = 'read' in rule ? rule.read : undefined;
    if (!this.checkRead(read, field.kind, rule.op, [...path, 'read'])) return;

    const valueFrom = 'valueFrom' in rule ? rule.valueFrom : undefined;
    if (valueFrom !== undefined) {
      const source = this.resolve(valueFrom, entry.scope, [...path, 'valueFrom']);
      if (!source) return;
      if (source === entry) {
        this.report(
          'incompatible_reference',
          [...path, 'valueFrom'],
          'A rule cannot compare a field with itself',
        );
      } else if (read !== undefined) {
        this.report(
          'incompatible_reference',
          [...path, 'valueFrom'],
          '"valueFrom" cannot be combined with a reading',
        );
      } else if (source.field.kind !== field.kind) {
        this.report(
          'incompatible_reference',
          [...path, 'valueFrom'],
          `"${source.path}" is a ${source.field.kind} field; it must be a ${field.kind} field like this one`,
        );
      }
      return;
    }

    const value = 'value' in rule ? rule.value : undefined;
    const problem = valueProblem(targetOf(entry, read) as ValueTarget, rule.op, value);
    if (problem) this.report('incompatible_value', [...path, 'value'], problem);
  }

  checkField(entry: IndexedField, graph: DependencyGraph): void {
    const { field, location, scope } = entry;
    const visible = node(entry, 'visible');
    if (scope.owner) graph.addEdge(visible, node(scope.owner, 'visible'), null);

    if (field.visibleWhen) {
      const source = [...location, 'visibleWhen'];
      const dependencies: Dependency[] = [];
      this.checkCondition(field.visibleWhen, source, scope, dependencies);
      for (const dep of dependencies) graph.addEdge(visible, node(dep.target, dep.state), source);
    }
    if (field.kind === 'group') return;

    const required = node(entry, 'required');
    // Visibility wins: a hidden field is never required.
    graph.addEdge(required, visible, null);
    if (field.requiredWhen) {
      const source = [...location, 'requiredWhen'];
      const dependencies: Dependency[] = [];
      this.checkCondition(field.requiredWhen, source, scope, dependencies);
      for (const dep of dependencies) graph.addEdge(required, node(dep.target, dep.state), source);
    }

    if (field.requiredMessage !== undefined && field.required !== true && !field.requiredWhen) {
      this.report(
        'required_message_without_rule',
        [...location, 'requiredMessage'],
        '"requiredMessage" needs "required": true or "requiredWhen"',
      );
    }

    if (field.kind === 'select') {
      const values = new Set<string | number>();
      field.options.forEach((option, i) => {
        if (values.has(option.value)) {
          this.report(
            'duplicate_option',
            [...location, 'options', i, 'value'],
            `The option value ${JSON.stringify(option.value)} is already used in this select`,
          );
        }
        values.add(option.value);
      });
    }

    field.rules?.forEach((rule, i) =>
      this.checkRule(entry, field, rule, [...location, 'rules', i]),
    );
  }
}

/** Runs every semantic check and returns the issues with the dependency graph it built. */
export function analyzeSemantics(
  definition: FormDefinition,
  options: SemanticOptions,
): { issues: DefinitionIssue[]; graph: DependencyGraph } {
  const { index, issues } = buildFieldIndex(definition);
  const checker = new SemanticChecker(index, options);
  const graph = new DependencyGraph();

  for (const entry of index.all) {
    graph.addNode(node(entry, 'visible'), entry.location);
    if (entry.field.kind !== 'group') graph.addNode(node(entry, 'required'), entry.location);
  }
  for (const entry of index.all) checker.checkField(entry, graph);

  return { issues: [...issues, ...checker.issues, ...findCycles(graph)], graph };
}

/** Checks references, kinds, values and cycles on a definition whose shape is valid. */
export function checkSemantics(
  definition: FormDefinition,
  options: SemanticOptions,
): DefinitionIssue[] {
  return analyzeSemantics(definition, options).issues;
}
