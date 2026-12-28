// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { Injectable } from '@angular/core';
import { Action, Selector, State, StateContext } from '@ngxs/store';

export class UpdateFormValue {
  static readonly type = '[Form] Update value';
  constructor(
    public value: any,
    public status: string,
  ) {}
}

export class FormSubmitted {
  static readonly type = '[Form] Submitted';
  constructor(public value: any) {}
}

export interface FormStateModel {
  value: any;
  status: string;
  submitted: any;
}

/** The form's value, copied from the FormGroup on every change, as other screens read it. */
@State<FormStateModel>({ name: 'form', defaults: { value: {}, status: 'VALID', submitted: null } })
@Injectable()
export class FormState {
  @Selector() static value(state: FormStateModel) {
    return state.value;
  }

  @Selector() static submitted(state: FormStateModel) {
    return state.submitted;
  }

  @Action(UpdateFormValue) update(ctx: StateContext<FormStateModel>, action: UpdateFormValue) {
    ctx.patchState({ value: action.value, status: action.status });
  }

  @Action(FormSubmitted) submitted(ctx: StateContext<FormStateModel>, action: FormSubmitted) {
    ctx.patchState({ submitted: action.value });
  }
}
