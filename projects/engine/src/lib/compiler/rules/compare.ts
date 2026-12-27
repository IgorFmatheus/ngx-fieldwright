import type { Format, Reading, ValueKind, ValueOp } from '../../definition/operators';
import { ageOn, dayNumber, resolveDate } from './dates';
import { matchesFormat } from './formats';
import { decimalPlaces, isMultipleOf } from './precision';

/** An operator with its value, as written in a rule or a condition. */
export interface Comparison {
  readonly op: ValueOp;
  readonly value?: unknown;
  readonly read?: Reading;
}

/**
 * Turns a value into what the operator compares: a date into its day number, a date read as
 * `age` into whole years, anything else unchanged. `today` resolves the value `"today"`.
 */
function normalize(
  kind: ValueKind,
  read: Reading | undefined,
  value: unknown,
  today: string,
): unknown {
  if (read === 'age') return value;
  if (kind === 'date' && typeof value === 'string') return dayNumber(resolveDate(value, today));
  return value;
}

const length = (value: unknown): number => [...String(value)].length;

/**
 * Whether `actual`, a non-empty value of a field of `kind`, satisfies the comparison. This is the
 * single definition of every operator: value rules pass when it holds, conditions are true when
 * it holds (docs/validation-rules.md, ADR 0003).
 */
export function holds(
  kind: ValueKind,
  comparison: Comparison,
  actual: unknown,
  today: string,
): boolean {
  const { op, value, read } = comparison;
  const subject =
    read === 'age' && typeof actual === 'string'
      ? ageOn(actual, today)
      : normalize(kind, read, actual, today);
  const expected = (v: unknown) => normalize(kind, read, v, today);

  switch (op) {
    case 'greaterThan':
      return (subject as number) > (expected(value) as number);
    case 'greaterOrEqual':
      return (subject as number) >= (expected(value) as number);
    case 'lessThan':
      return (subject as number) < (expected(value) as number);
    case 'lessOrEqual':
      return (subject as number) <= (expected(value) as number);
    case 'between': {
      const [min, max] = value as readonly unknown[];
      return (
        (subject as number) >= (expected(min) as number) &&
        (subject as number) <= (expected(max) as number)
      );
    }
    case 'equals':
      return subject === expected(value);
    case 'notEquals':
      return subject !== expected(value);
    case 'in':
      return (value as readonly unknown[]).some((item) => expected(item) === subject);
    case 'notIn':
      return !(value as readonly unknown[]).some((item) => expected(item) === subject);
    case 'minLength':
      return length(actual) >= (value as number);
    case 'maxLength':
      return length(actual) <= (value as number);
    case 'exactLength':
      return length(actual) === (value as number);
    case 'format':
      return typeof actual === 'string' && matchesFormat(value as Format, actual);
    case 'integer':
      return Number.isInteger(actual);
    case 'maxDecimals':
      return decimalPlaces(actual as number) <= (value as number);
    case 'multipleOf':
      return isMultipleOf(actual as number, value as number);
    case 'accepted':
      return actual === true;
  }
}
