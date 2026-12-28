// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { Component, Input } from '@angular/core';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { FieldDef } from './definition';
import { messageFor } from './validators';

/** Renders a list of fields; calls itself for groups. A disabled control is hidden. */
@Component({
  selector: 'app-dynamic-fields',
  template: `
    <ng-container *ngFor="let field of fields">
      <ng-container *ngIf="group.get(field.name)!.enabled">
        <ng-container [ngSwitch]="field.kind">
          <fieldset *ngSwitchCase="'group'" class="group">
            <legend>{{ field.label }}</legend>
            <app-dynamic-fields
              [fields]="field.fields || []"
              [group]="asGroup(field)"
            ></app-dynamic-fields>
          </fieldset>

          <mat-checkbox *ngSwitchCase="'checkbox'" [formControl]="asControl(field)">
            {{ field.label }}
          </mat-checkbox>

          <mat-form-field *ngSwitchCase="'select'" appearance="outline">
            <mat-label>{{ field.label }}</mat-label>
            <mat-select [formControl]="asControl(field)" [required]="isRequired(field)">
              <mat-option *ngFor="let o of field.options" [value]="o.value">{{
                o.label
              }}</mat-option>
            </mat-select>
            <mat-hint *ngIf="field.hint">{{ field.hint }}</mat-hint>
            <mat-error>{{ message(field) }}</mat-error>
          </mat-form-field>

          <mat-form-field *ngSwitchCase="'date'" appearance="outline">
            <mat-label>{{ field.label }}</mat-label>
            <input
              matInput
              [matDatepicker]="picker"
              [formControl]="asControl(field)"
              [required]="isRequired(field)"
            />
            <mat-datepicker-toggle matSuffix [for]="picker"></mat-datepicker-toggle>
            <mat-datepicker #picker></mat-datepicker>
            <mat-error>{{ message(field) }}</mat-error>
          </mat-form-field>

          <mat-form-field *ngSwitchDefault appearance="outline">
            <mat-label>{{ field.label }}</mat-label>
            <input
              matInput
              [type]="field.kind === 'number' ? 'number' : 'text'"
              [formControl]="asControl(field)"
              [required]="isRequired(field)"
            />
            <mat-hint *ngIf="field.hint">{{ field.hint }}</mat-hint>
            <mat-error>{{ message(field) }}</mat-error>
          </mat-form-field>
        </ng-container>
      </ng-container>
    </ng-container>
  `,
})
export class DynamicFieldsComponent {
  @Input() fields: FieldDef[] = [];
  @Input() group!: FormGroup;

  asControl(field: FieldDef): FormControl {
    return this.group.get(field.name) as FormControl;
  }

  asGroup(field: FieldDef): FormGroup {
    return this.group.get(field.name) as FormGroup;
  }

  // Called on every change detection cycle, for every field: the cost of zone.js and Default.
  isRequired(field: FieldDef): boolean {
    const control: AbstractControl = this.group.get(field.name)!;
    return !!control.validator && !!control.validator({ value: null } as AbstractControl)?.required;
  }

  message(field: FieldDef): string {
    return messageFor(field.label, this.group.get(field.name)!.errors);
  }
}
