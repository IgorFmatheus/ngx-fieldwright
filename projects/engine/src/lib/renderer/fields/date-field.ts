import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormField } from '@angular/forms/signals';

import type { DateField } from '../../definition/schema/field.schema';
import { FwDateInput } from './date-input';
import { FieldComponent } from './field-inputs';

@Component({
  selector: 'fw-date-field',
  imports: [FormField, FwDateInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fw-date-input [formField]="tree()" [label]="field().label" [hint]="field().hint" />`,
})
export class FwDateField extends FieldComponent<DateField, string> {}
