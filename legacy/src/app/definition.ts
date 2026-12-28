// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

// In 2021 the definition had no schema: interfaces with `any` and no validation before use.
export interface FieldDef {
  kind: 'text' | 'number' | 'select' | 'checkbox' | 'date' | 'group';
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  requiredWhen?: any;
  requiredMessage?: string;
  visibleWhen?: any;
  rules?: any[];
  options?: { value: any; label: string }[];
  fields?: FieldDef[];
}

export interface FormDef {
  id: string;
  title?: string;
  fields: FieldDef[];
}

/** The names a condition reads, so the caller knows what to subscribe to. */
export function sourcesOf(condition: any): string[] {
  if (!condition) return [];
  if (condition.all) return condition.all.flatMap(sourcesOf);
  if (condition.any) return condition.any.flatMap(sourcesOf);
  return [condition.field];
}

export function compare(op: string, actual: any, expected: any): boolean {
  switch (op) {
    case 'equals':
      return actual === expected;
    case 'notEquals':
      return actual !== expected;
    case 'in':
      return expected.includes(actual);
    case 'notIn':
      return !expected.includes(actual);
    case 'greaterThan':
      return actual > expected;
    case 'greaterOrEqual':
      return actual >= expected;
    case 'lessThan':
      return actual < expected;
    case 'lessOrEqual':
      return actual <= expected;
    case 'between':
      return actual >= expected[0] && actual <= expected[1];
    case 'minLength':
      return (actual || '').length >= expected;
    case 'maxLength':
      return (actual || '').length <= expected;
    default:
      return false;
  }
}

/** Evaluates a condition with a function that reads another field's value by name. */
export function evaluate(condition: any, valueOf: (name: string) => any): boolean {
  if (condition.all) return condition.all.every((c: any) => evaluate(c, valueOf));
  if (condition.any) return condition.any.some((c: any) => evaluate(c, valueOf));
  return compare(condition.op, valueOf(condition.field), condition.value);
}
