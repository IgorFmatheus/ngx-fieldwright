/**
 * The operator catalogue shared by value rules and conditions (docs/validation-rules.md).
 * Conditions and value rules use the same operators; only the effect differs.
 */

export const VALUE_KINDS = ['text', 'number', 'select', 'checkbox', 'date'] as const;
export type ValueKind = (typeof VALUE_KINDS)[number];
export type FieldKind = ValueKind | 'group';

export const COMPARISON_OPS = ['greaterThan', 'greaterOrEqual', 'lessThan', 'lessOrEqual'] as const;
export const EQUALITY_OPS = ['equals', 'notEquals'] as const;
export const BETWEEN_OPS = ['between'] as const;
export const LIST_OPS = ['in', 'notIn'] as const;
export const LENGTH_OPS = ['minLength', 'maxLength', 'exactLength'] as const;
export const FORMAT_OPS = ['format'] as const;
export const PRECISION_VALUE_OPS = ['maxDecimals', 'multipleOf'] as const;
export const NO_VALUE_OPS = ['integer', 'accepted'] as const;

export const VALUE_OPS = [
  ...COMPARISON_OPS,
  ...EQUALITY_OPS,
  ...BETWEEN_OPS,
  ...LIST_OPS,
  ...LENGTH_OPS,
  ...FORMAT_OPS,
  ...PRECISION_VALUE_OPS,
  ...NO_VALUE_OPS,
] as const;
export type ValueOp = (typeof VALUE_OPS)[number];

/** Operators whose value may come from another field through `valueFrom`. */
export const VALUE_FROM_OPS: readonly ValueOp[] = [...COMPARISON_OPS, ...EQUALITY_OPS];

/** Operators that may compare the `age` reading of a date field. */
export const AGE_READING_OPS: readonly ValueOp[] = [
  ...COMPARISON_OPS,
  ...EQUALITY_OPS,
  ...BETWEEN_OPS,
];

export const FORMATS = [
  'email',
  'phone',
  'url',
  'letters',
  'digits',
  'cpf',
  'cnpj',
  'cep',
] as const;
export type Format = (typeof FORMATS)[number];

export const READINGS = ['age'] as const;
export type Reading = (typeof READINGS)[number];

/** Property names and operators that would carry a regular expression. Never accepted. */
export const REGEX_NAMES: readonly string[] = ['pattern', 'regex'];

/** Which field kinds accept each operator. */
export const RULE_KINDS: Readonly<Record<ValueOp, readonly ValueKind[]>> = {
  greaterThan: ['number', 'date'],
  greaterOrEqual: ['number', 'date'],
  lessThan: ['number', 'date'],
  lessOrEqual: ['number', 'date'],
  between: ['number', 'date'],
  equals: VALUE_KINDS,
  notEquals: VALUE_KINDS,
  in: ['text', 'number', 'select'],
  notIn: ['text', 'number', 'select'],
  minLength: ['text'],
  maxLength: ['text'],
  exactLength: ['text'],
  format: ['text'],
  integer: ['number'],
  maxDecimals: ['number'],
  multipleOf: ['number'],
  accepted: ['checkbox'],
};

/** Field kinds that accept a named custom validator. */
export const VALIDATOR_KINDS: readonly ValueKind[] = VALUE_KINDS;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` with a real calendar date. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** What a comparison reads from the field it targets. */
export interface ValueTarget {
  readonly kind: ValueKind;
  /** Option values, for select fields. */
  readonly options?: readonly (string | number)[];
  /** `age` turns a date field into a number of years. */
  readonly read?: Reading;
}

const describeKind = (target: ValueTarget): string =>
  target.read === 'age' ? 'an age in years' : `a ${target.kind} field`;

/** Checks one scalar against the target's type; returns a reason when it does not fit. */
function scalarProblem(target: ValueTarget, value: unknown): string | null {
  if (target.read === 'age') {
    return typeof value === 'number' && Number.isFinite(value)
      ? null
      : 'Expected a number of years';
  }
  switch (target.kind) {
    case 'text':
      return typeof value === 'string' ? null : 'Expected text';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? null : 'Expected a number';
    case 'checkbox':
      return typeof value === 'boolean' ? null : 'Expected true or false';
    case 'date':
      return value === 'today' || isIsoDate(value)
        ? null
        : 'Expected a date as YYYY-MM-DD, or "today"';
    case 'select': {
      const options = target.options ?? [];
      return options.some((option) => option === value)
        ? null
        : `Expected one of the options: ${options.map((o) => JSON.stringify(o)).join(', ')}`;
    }
  }
}

const isNonNegativeInteger = (value: unknown): boolean =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** Comparable form of a scalar, or null when it cannot be ordered statically (`today`). */
function orderable(target: ValueTarget, value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (target.kind === 'date' && isIsoDate(value)) return Date.parse(`${value}T00:00:00Z`);
  return null;
}

/**
 * Checks that `value` fits operator `op` on `target`. Returns a reason when it does not,
 * or null when it fits. `hasValueFrom` means the value comes from another field.
 */
export function valueProblem(
  target: ValueTarget,
  op: ValueOp,
  value: unknown,
  hasValueFrom = false,
): string | null {
  if ((NO_VALUE_OPS as readonly string[]).includes(op)) {
    return value === undefined ? null : `"${op}" takes no value`;
  }
  if (hasValueFrom) {
    return value === undefined ? null : 'Use either "value" or "valueFrom", not both';
  }
  if (value === undefined) return `"${op}" needs a value`;

  switch (op) {
    case 'greaterThan':
    case 'greaterOrEqual':
    case 'lessThan':
    case 'lessOrEqual':
    case 'equals':
    case 'notEquals':
      return scalarProblem(target, value);
    case 'between': {
      if (!Array.isArray(value) || value.length !== 2) {
        return 'Expected a list [min, max]';
      }
      const [min, max] = value as unknown[];
      const problem = scalarProblem(target, min) ?? scalarProblem(target, max);
      if (problem) return `${problem} in [min, max]`;
      const [low, high] = [orderable(target, min), orderable(target, max)];
      return low !== null && high !== null && low > high
        ? 'The minimum is greater than the maximum'
        : null;
    }
    case 'in':
    case 'notIn': {
      if (!Array.isArray(value) || value.length === 0) return 'Expected a non-empty list';
      for (const item of value as unknown[]) {
        const problem = scalarProblem(target, item);
        if (problem) return `${problem} for ${describeKind(target)}, got ${JSON.stringify(item)}`;
      }
      return null;
    }
    case 'minLength':
    case 'maxLength':
    case 'exactLength':
    case 'maxDecimals':
      return isNonNegativeInteger(value) ? null : 'Expected a whole number, zero or more';
    case 'multipleOf':
      return typeof value === 'number' && Number.isFinite(value) && value > 0
        ? null
        : 'Expected a number greater than zero';
    case 'format':
      return (FORMATS as readonly unknown[]).includes(value)
        ? null
        : `Expected one of: ${FORMATS.join(', ')}`;
    default:
      return null;
  }
}
