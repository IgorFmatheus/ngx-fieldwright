import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { submit, type FieldState, type FieldTree } from '@angular/forms/signals';

import type { CompiledForm } from '../compiler/create-form';
import type { FieldValue, FormValue } from '../compiler/values';
import type { FieldDefinition } from '../definition/schema/field.schema';
import { FwFieldList } from './field-list';

/**
 * Draws a compiled form (RF-01). The application projects its own buttons; a submit marks every
 * field as touched, emits the value when the form is valid, and otherwise moves focus to the
 * first field with an error, in definition order. Hidden fields never block it.
 */
@Component({
  selector: 'fw-form',
  imports: [FwFieldList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form novalidate (submit)="onSubmit($event)">
      <fw-field-list [fields]="form().definition.fields" [tree]="form().form" />
      <ng-content />
    </form>
  `,
})
export class FwForm {
  readonly form = input.required<CompiledForm>();
  /** The form's value, emitted only after a valid submit. */
  readonly submitted = output<FormValue>();

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const { form, definition } = this.form();
    const ok = await submit(form, async () => {
      this.submitted.emit(form().value());
    });
    if (!ok) firstError(definition.fields, form)?.focusBoundControl();
  }
}

/** The first visible field with an error, in definition order. */
function firstError(
  fields: readonly FieldDefinition[],
  tree: FieldTree<FormValue>,
): FieldState<FieldValue> | null {
  for (const field of fields) {
    const child = tree[field.name];
    if (child().hidden()) continue;
    if (field.kind === 'group') {
      const found = firstError(field.fields, child as FieldTree<FormValue>);
      if (found) return found;
    } else if (child().invalid()) {
      return child() as FieldState<FieldValue>;
    }
  }
  return null;
}
