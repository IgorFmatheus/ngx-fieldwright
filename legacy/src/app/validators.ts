// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { AbstractControl, ValidatorFn, Validators } from '@angular/forms';
import { compare, evaluate } from './definition';

const isEmpty = (v: any) => v === null || v === undefined || v === '';

/** One validator per value rule. A rule with `when` reads its condition from the parent group. */
export function ruleValidator(
  rule: any,
  lookup: (control: AbstractControl, name: string) => any,
): ValidatorFn {
  return (control) => {
    if (isEmpty(control.value)) return null;
    if (rule.when && !evaluate(rule.when, (name) => lookup(control, name))) return null;
    let ok: boolean;
    if (rule.op === 'format' && rule.value === 'email') ok = !Validators.email(control);
    else if (rule.op === 'integer') ok = Number.isInteger(control.value);
    else ok = compare(rule.op, control.value, rule.value);
    return ok ? null : { [rule.op]: { rule } };
  };
}

export function messageFor(label: string, errors: any): string {
  if (!errors) return '';
  const key = Object.keys(errors)[0];
  const rule = errors[key]?.rule;
  if (rule?.message) return rule.message;
  switch (key) {
    case 'required':
      return label + ' is required';
    case 'minLength':
      return label + ' must have at least ' + rule.value + ' characters';
    case 'maxLength':
      return label + ' must have at most ' + rule.value + ' characters';
    case 'format':
      return label + ' is not valid';
    default:
      return label + ' is not valid';
  }
}
