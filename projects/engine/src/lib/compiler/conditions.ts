import type { Reading, ValueKind, ValueOp } from '../definition/operators';
import { resolveReference, type FieldIndex, type Scope } from '../definition/references';
import type { Condition } from '../definition/schema/condition.schema';
import { holds } from './rules/compare';
import { isEmptyValue } from './values';

/** A condition whose field references are already resolved to paths from the root. */
export type CompiledCondition =
  | {
      readonly type: 'compare';
      readonly path: string;
      readonly kind: ValueKind;
      readonly op: ValueOp;
      readonly value?: unknown;
      readonly read?: Reading;
    }
  | { readonly type: 'is'; readonly path: string; readonly is: 'visible' | 'required' }
  | { readonly type: 'all' | 'any'; readonly items: readonly CompiledCondition[] };

/** The visibility and required state of each field, by path. */
export interface FieldStates {
  isVisible(path: string): boolean;
  isRequired(path: string): boolean;
}

/** What a condition reads while it is evaluated. */
export interface ConditionContext {
  /** The current value of the field at a path; reading it makes the caller react to changes. */
  valueOf(path: string): unknown;
  readonly states: FieldStates;
  readonly today: string;
}

/**
 * Resolves the references of a condition as seen from `scope` (the referring field's siblings).
 * The definition is already validated, so an unresolved reference is a programming error.
 */
export function compileCondition(
  condition: Condition,
  index: FieldIndex,
  scope: Scope,
): CompiledCondition {
  if ('all' in condition) {
    return {
      type: 'all',
      items: condition.all.map((item) => compileCondition(item, index, scope)),
    };
  }
  if ('any' in condition) {
    return {
      type: 'any',
      items: condition.any.map((item) => compileCondition(item, index, scope)),
    };
  }
  const target = resolveReference(index, condition.field, scope);
  if (!target) throw new Error(`Unresolved field reference "${condition.field}"`);
  if ('is' in condition) return { type: 'is', path: target.path, is: condition.is };
  if (target.field.kind === 'group') throw new Error(`Cannot compare group "${target.path}"`);
  return {
    type: 'compare',
    path: target.path,
    kind: target.field.kind,
    op: condition.op,
    value: condition.value,
    read: condition.read,
  };
}

/** Whether a condition holds. A field with an empty value never satisfies a comparison. */
export function evaluateCondition(
  condition: CompiledCondition,
  context: ConditionContext,
): boolean {
  switch (condition.type) {
    case 'all':
      return condition.items.every((item) => evaluateCondition(item, context));
    case 'any':
      return condition.items.some((item) => evaluateCondition(item, context));
    case 'is':
      return condition.is === 'visible'
        ? context.states.isVisible(condition.path)
        : context.states.isRequired(condition.path);
    case 'compare': {
      const value = context.valueOf(condition.path);
      if (isEmptyValue(condition.kind, value)) return false;
      return holds(condition.kind, condition, value, context.today);
    }
  }
}

/**
 * Stand-in field states until visibility and required rules exist (RF-04): every field is
 * visible, and a field is required when its `required` is `true`.
 */
export function staticFieldStates(index: FieldIndex): FieldStates {
  const required = new Set(
    index.all
      .filter((entry) => entry.field.kind !== 'group' && entry.field.required === true)
      .map((entry) => entry.path),
  );
  return { isVisible: () => true, isRequired: (path) => required.has(path) };
}
