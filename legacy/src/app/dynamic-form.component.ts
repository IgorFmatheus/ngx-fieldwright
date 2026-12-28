// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Store } from '@ngxs/store';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FormDef } from './definition';
import { DynamicFormService } from './dynamic-form.service';
import { FormSubmitted, UpdateFormValue } from './state/form.state';

@Component({
  selector: 'app-dynamic-form',
  template: `
    <form *ngIf="form" [formGroup]="form" novalidate (ngSubmit)="submit()">
      <app-dynamic-fields [fields]="definition.fields" [group]="form"></app-dynamic-fields>
      <button mat-flat-button color="primary" type="submit">Save</button>
    </form>
  `,
})
export class DynamicFormComponent implements OnChanges, OnDestroy {
  @Input() definition!: FormDef;
  @Output() submitted = new EventEmitter<any>();
  form?: FormGroup;
  private destroy$ = new Subject<void>();

  constructor(
    private forms: DynamicFormService,
    private store: Store,
  ) {}

  ngOnChanges(): void {
    this.destroy$.next();
    this.form = this.forms.build(this.definition.fields, this.destroy$);
    // The 2021 pattern: copy every change into the store.
    this.form.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => this.store.dispatch(new UpdateFormValue(value, this.form!.status)));
  }

  submit(): void {
    this.form!.markAllAsTouched();
    if (this.form!.invalid) return;
    // Disabled (hidden) controls are left out of .value.
    this.store.dispatch(new FormSubmitted(this.form!.value));
    this.submitted.emit(this.form!.value);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
