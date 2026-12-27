import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import type { SelectField } from '../../definition/schema/field.schema';
import { FieldComponent } from './field-inputs';

@Component({
  selector: 'fw-select-field',
  imports: [FormField, MatFormFieldModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field>
      <mat-label>{{ field().label }}</mat-label>
      <mat-select [formField]="tree()">
        @for (option of field().options; track option.value) {
          <mat-option [value]="option.value">{{ option.label }}</mat-option>
        }
      </mat-select>
      @if (field().hint; as hint) {
        <mat-hint>{{ hint }}</mat-hint>
      }
      @for (error of tree()().errors(); track $index) {
        <mat-error>{{ error.message }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class FwSelectField extends FieldComponent<SelectField, string | number | null> {}
