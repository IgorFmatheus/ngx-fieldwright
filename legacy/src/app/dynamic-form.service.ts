// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { Injectable } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { merge, Subject } from 'rxjs';
import { startWith, takeUntil } from 'rxjs/operators';
import { evaluate, FieldDef, sourcesOf } from './definition';
import { ruleValidator } from './validators';

@Injectable({ providedIn: 'root' })
export class DynamicFormService {
  constructor(private fb: FormBuilder) {}

  /** Builds the FormGroup, then wires one subscription per condition. */
  build(fields: FieldDef[], destroy$: Subject<void>): FormGroup {
    const root = this.group(fields);
    this.wire(root, root, fields, destroy$);
    return root;
  }

  private group(fields: FieldDef[]): FormGroup {
    const group = this.fb.group({});
    fields.forEach((f) => {
      if (f.kind === 'group') group.addControl(f.name, this.group(f.fields || []));
      else group.addControl(f.name, this.fb.control(this.initial(f)));
    });
    return group;
  }

  private initial(f: FieldDef): any {
    if (f.kind === 'checkbox') return false;
    if (f.kind === 'text') return '';
    return null;
  }

  /** A plain name is looked up in the field's own group first, then from the root. */
  private find(root: FormGroup, group: FormGroup, name: string): AbstractControl {
    return (group.get(name) || root.get(name))!;
  }

  private wire(
    root: FormGroup,
    group: FormGroup,
    fields: FieldDef[],
    destroy$: Subject<void>,
  ): void {
    fields.forEach((f) => {
      const target = group.get(f.name)!;
      const valueOf = (name: string) => this.find(root, group, name).value;
      const lookup = (_: AbstractControl, name: string) => valueOf(name);

      if (f.kind === 'group') this.wire(root, target as FormGroup, f.fields || [], destroy$);

      if (f.visibleWhen) {
        const sources = sourcesOf(f.visibleWhen).map((n) => this.find(root, group, n).valueChanges);
        merge(...sources)
          .pipe(startWith(null), takeUntil(destroy$))
          .subscribe(() => {
            const visible = evaluate(f.visibleWhen, valueOf);
            if (visible && target.disabled) target.enable({ emitEvent: false });
            if (!visible && target.enabled) target.disable({ emitEvent: false });
          });
      }

      if (f.kind === 'group') return;
      const rules: ValidatorFn[] = (f.rules || []).map((r) => ruleValidator(r, lookup));
      const required = f.kind === 'checkbox' ? Validators.requiredTrue : Validators.required;
      target.setValidators(f.required ? [required, ...rules] : rules);

      // Conditions that change the validators: required when, and rules with a when.
      const dependsOn = [
        ...sourcesOf(f.requiredWhen),
        ...(f.rules || []).flatMap((r) => sourcesOf(r.when)),
      ];
      if (dependsOn.length) {
        merge(...dependsOn.map((n) => this.find(root, group, n).valueChanges))
          .pipe(startWith(null), takeUntil(destroy$))
          .subscribe(() => {
            const isRequired = f.required || (f.requiredWhen && evaluate(f.requiredWhen, valueOf));
            target.setValidators(isRequired ? [required, ...rules] : rules);
            target.updateValueAndValidity({ emitEvent: false });
          });
      }
    });
  }
}
