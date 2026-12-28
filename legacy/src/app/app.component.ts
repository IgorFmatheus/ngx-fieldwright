// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { Component } from '@angular/core';
import { Select } from '@ngxs/store';
import { Observable } from 'rxjs';
import { FormDef } from './definition';
import { FormState } from './state/form.state';

const EXAMPLE: FormDef = {
  id: 'customer-signup',
  title: 'Customer signup',
  fields: [
    {
      kind: 'select',
      name: 'personType',
      label: 'Customer type',
      required: true,
      options: [
        { value: 'person', label: 'Individual' },
        { value: 'company', label: 'Company' },
      ],
    },
    {
      kind: 'text',
      name: 'companyName',
      label: 'Company name',
      required: true,
      visibleWhen: { field: 'personType', op: 'equals', value: 'company' },
      rules: [{ op: 'maxLength', value: 120 }],
    },
    { kind: 'text', name: 'email', label: 'Email', rules: [{ op: 'format', value: 'email' }] },
    { kind: 'number', name: 'age', label: 'Age', rules: [{ op: 'between', value: [0, 120] }] },
    { kind: 'date', name: 'start', label: 'Start date' },
    { kind: 'checkbox', name: 'terms', label: 'I accept the terms', required: true },
  ],
};

@Component({
  selector: 'app-root',
  template: `
    <header>
      <h1>Forms engine, 2021 reconstruction</h1>
      <p>
        Angular 12, Reactive Forms, RxJS and NGXS. An illustrative reconstruction for comparison.
      </p>
    </header>
    <main>
      <section class="pane">
        <label for="definition">Definition (JSON)</label>
        <textarea
          id="definition"
          spellcheck="false"
          [value]="text"
          (input)="edit($any($event.target).value)"
        ></textarea>
        <p role="status">{{ error || 'Parsed' }}</p>
      </section>
      <section class="pane">
        <h2>Preview</h2>
        <app-dynamic-form [definition]="definition"></app-dynamic-form>
        <h2>Value in the store (NGXS)</h2>
        <pre>{{ value$ | async | json }}</pre>
        <h2>Submitted value</h2>
        <pre class="submitted">{{ submitted$ | async | json }}</pre>
      </section>
    </main>
  `,
})
export class AppComponent {
  @Select(FormState.value) value$!: Observable<any>;
  @Select(FormState.submitted) submitted$!: Observable<any>;
  definition: FormDef = EXAMPLE;
  text = JSON.stringify(EXAMPLE, null, 2);
  error = '';

  // No validation of the definition: if it parses, it is used.
  edit(text: string): void {
    this.text = text;
    try {
      this.definition = JSON.parse(text);
      this.error = '';
    } catch (e: any) {
      this.error = e.message;
    }
  }
}
