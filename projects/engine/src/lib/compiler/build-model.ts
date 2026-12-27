import type { FormDefinition } from '../definition/schema/definition.schema';
import type { FieldDefinition } from '../definition/schema/field.schema';
import { emptyValue, type FormValue } from './values';

function valuesOf(fields: readonly FieldDefinition[]): FormValue {
  const value: FormValue = {};
  for (const field of fields) {
    value[field.name] = field.kind === 'group' ? valuesOf(field.fields) : emptyValue(field.kind);
  }
  return value;
}

/**
 * The initial value of a form: one entry per field, keyed by name, with groups as nested objects
 * and every value field empty for its kind.
 */
export const buildModel = (definition: FormDefinition): FormValue => valuesOf(definition.fields);
