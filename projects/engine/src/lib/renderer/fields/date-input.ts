import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { provideNativeDateAdapter, type ErrorStateMatcher } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput, MatInputModule } from '@angular/material/input';

import { dateToIso, isoToDate } from '../iso-date';

/**
 * A Material date box and picker bound to a `YYYY-MM-DD` model value. Material's date adapter
 * works with `Date`; this control converts both ways and takes the field state from `[formField]`.
 */
@Component({
  selector: 'fw-date-input',
  imports: [MatFormFieldModule, MatInputModule, MatDatepickerModule],
  // The conversion works with Date, so this control always uses the native adapter; the display
  // locale comes from MAT_DATE_LOCALE, which defaults to the application's LOCALE_ID.
  providers: [provideNativeDateAdapter()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field>
      <mat-label>{{ label() }}</mat-label>
      <input
        #box
        matInput
        [matDatepicker]="picker"
        [value]="date()"
        [required]="required()"
        [errorStateMatcher]="errorState"
        (dateChange)="value.set(toIso($event.value))"
        (blur)="touch.emit()"
      />
      <mat-datepicker-toggle matIconSuffix [for]="picker" />
      <mat-datepicker #picker (closed)="touch.emit()" />
      @if (hint(); as hint) {
        <mat-hint>{{ hint }}</mat-hint>
      }
      @for (error of errors(); track $index) {
        <mat-error>{{ error.message }}</mat-error>
      }
    </mat-form-field>
  `,
})
export class FwDateInput implements FormValueControl<string> {
  readonly value = model.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>();
  // Bound by [formField] from the field state.
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly required = input(false);
  readonly invalid = input(false);
  readonly touched = input(false);
  readonly touch = output<void>();

  protected readonly date = computed(() => isoToDate(this.value()));
  protected readonly toIso = dateToIso;
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  private readonly matInput = viewChild.required(MatInput);

  /** Errors show once the field is touched, as for the other Material controls. */
  protected readonly errorState: ErrorStateMatcher = {
    isErrorState: () => this.invalid() && this.touched(),
  };

  constructor() {
    // Without a form control of its own, MatInput only re-reads its error state when asked.
    effect(() => {
      this.invalid();
      this.touched();
      this.matInput().updateErrorState();
    });
  }

  focus(options?: FocusOptions): void {
    this.box().nativeElement.focus(options);
  }
}
