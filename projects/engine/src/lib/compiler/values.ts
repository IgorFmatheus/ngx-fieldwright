import { isIsoDate, type ValueKind } from '../definition/operators';

/** The value of one field: text and dates as strings, numbers, select values, checkbox booleans. */
export type FieldValue = string | number | boolean | null;

/** The value of a whole form or of a group: one entry per field, keyed by name. */
export interface FormValue {
  [name: string]: FieldValue | FormValue;
}

/** The value a field of each kind starts with. */
export function emptyValue(kind: ValueKind): FieldValue {
  switch (kind) {
    case 'text':
    case 'date':
      return '';
    case 'number':
    case 'select':
      return null;
    case 'checkbox':
      return false;
  }
}

/**
 * Whether a value counts as empty for its kind. Empty fields report no value rule and never
 * satisfy a condition. A value of the wrong type counts as empty; a checkbox is never empty.
 */
export function isEmptyValue(kind: ValueKind, value: unknown): boolean {
  switch (kind) {
    case 'text':
      return typeof value !== 'string' || value === '';
    case 'number':
      return typeof value !== 'number' || !Number.isFinite(value);
    case 'select':
      return typeof value !== 'string' && typeof value !== 'number';
    case 'checkbox':
      return typeof value !== 'boolean';
    case 'date':
      return !isIsoDate(value);
  }
}
