import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { TextField } from '../../definition/schema/field.schema';
import { FieldComponent } from './field-inputs';

@Component({
  selector: 'fw-text-field',
  imports: [FormField, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field>
      <mat-label>{{ field().label }}</mat-label>
      <input matInput [formField]="tree()" />
      @if (field().hint; as hint) {
        <mat-hint>{{ hint }}</mat-hint>
      }
      @for (error of tree()().errors(); track $index) {
        <mat-error>{{ error.message }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class FwTextField extends FieldComponent<TextField, string> {}
