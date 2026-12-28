import type { FieldTree } from '@angular/forms/signals';

import type { FieldDefinition, ValueField } from '../definition/schema/field.schema';
import type { CompiledForm } from './create-form';
import { isEmptyValue, type FieldValue, type FormValue } from './values';

/** The clean result of a form: visible, declared fields only (RF-09). */
export interface Payload {
  readonly [name: string]: FieldValue | Payload;
}

/**
 * How one value field is written in the result: `null` when empty, text trimmed, a select
 * value only when it is one of the options, a checkbox always `true` or `false`.
 */
export function writeValue(field: ValueField, raw: unknown): FieldValue {
  if (field.kind === 'checkbox') return raw === true;
  if (isEmptyValue(field.kind, raw)) return null;
  switch (field.kind) {
    case 'text':
      return (raw as string).trim();
    case 'select':
      return field.options.some((option) => option.value === raw) ? (raw as string | number) : null;
    default:
      return raw as FieldValue;
  }
}

/**
 * The result of a compiled form, built from the definition and the current field states:
 * hidden fields and groups are left out, keys the definition does not declare never appear,
 * and every value is written by `writeValue`. The model is not changed.
 */
export function toPayload(compiled: CompiledForm): Payload {
  return collect(compiled.definition.fields, compiled.form);
}

function collect(fields: readonly FieldDefinition[], tree: FieldTree<FormValue>): Payload {
  const result: Record<string, FieldValue | Payload> = {};
  for (const field of fields) {
    const child = tree[field.name];
    if (child().hidden()) continue;
    result[field.name] =
      field.kind === 'group'
        ? collect(field.fields, child as FieldTree<FormValue>)
        : writeValue(field, child().value());
  }
  return result;
}
