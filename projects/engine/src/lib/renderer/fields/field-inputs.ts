import { Directive, input } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';

import type { FieldDefinition } from '../../definition/schema/field.schema';

/** The inputs every field component receives: its definition and its Signal Forms field. */
@Directive()
export abstract class FieldComponent<F extends FieldDefinition, V> {
  readonly field = input.required<F>();
  readonly tree = input.required<FieldTree<V>>();
}
