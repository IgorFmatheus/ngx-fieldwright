import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatCheckboxModule } from '@angular/material/checkbox';

import type { CheckboxField } from '../../definition/schema/field.schema';
import { uniqueId } from '../ids';
import { FieldComponent } from './field-inputs';

/**
 * A checkbox is not a Material form-field control, so it shows its hint and errors itself,
 * under the same rule as the other fields: once touched.
 */
@Component({
  selector: 'fw-checkbox-field',
  imports: [FormField, MatCheckboxModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fw-checkbox" [class.fw-invalid]="showErrors()">
      <mat-checkbox
        [formField]="tree()"
        [aria-describedby]="describedBy()"
        [required]="tree()().required()"
        >{{ field().label }}</mat-checkbox
      >
      @if (field().hint; as hint) {
        <p class="fw-hint" [id]="hintId">{{ hint }}</p>
      }
      @if (showErrors()) {
        <div class="fw-errors" [id]="errorsId" aria-live="polite">
          @for (error of tree()().errors(); track $index) {
            <p class="fw-error">{{ error.message }}</p>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .fw-hint,
    .fw-error {
      margin: 0 0 0 40px;
      font: var(--mat-sys-body-small);
    }
    .fw-hint {
      color: var(--mat-sys-on-surface-variant);
    }
    .fw-error {
      color: var(--mat-sys-error);
    }
  `,
})
export class FwCheckboxField extends FieldComponent<CheckboxField, boolean> {
  protected readonly hintId = uniqueId('fw-hint');
  protected readonly errorsId = uniqueId('fw-errors');
  protected readonly showErrors = computed(() => {
    const state = this.tree()();
    return state.invalid() && state.touched();
  });
  protected readonly describedBy = computed(() =>
    [this.field().hint ? this.hintId : '', this.showErrors() ? this.errorsId : '']
      .filter(Boolean)
      .join(' '),
  );
}
