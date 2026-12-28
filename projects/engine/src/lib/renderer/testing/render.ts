import { Component, Injector, input, output, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MAT_DATE_LOCALE } from '@angular/material/core';

import { createForm, type CompiledForm } from '../../compiler/create-form';
import type { FieldTree } from '@angular/forms/signals';

import type { Payload } from '../../compiler/to-payload';
import type { FieldValue } from '../../compiler/values';
import { definitionOf, TODAY } from '../../compiler/testing/compile';
import { FwForm } from '../form';

@Component({
  imports: [FwForm],
  template: `
    <fw-form [form]="compiled()" (submitted)="submitted.emit($event)">
      <button type="submit">Save</button>
    </fw-form>
  `,
})
class Host {
  readonly compiled = input.required<CompiledForm>();
  readonly submitted = output<Payload>();
}

export interface RenderedForm {
  readonly fixture: ComponentFixture<Host>;
  readonly compiled: CompiledForm;
  readonly root: HTMLElement;
  readonly emitted: Payload[];
  /** The control whose accessible label text is `label`. */
  control<E extends HTMLElement = HTMLInputElement>(label: string): E;
  /** Sets a value by dotted path, as the application would, and lets the view update. */
  set(path: string, value: FieldValue): Promise<void>;
  type(label: string, text: string): Promise<void>;
  blur(label: string): Promise<void>;
  submit(): Promise<void>;
  stable(): Promise<void>;
  /** Texts of the error messages shown in the form. */
  errors(): string[];
}

/** Renders a definition through `<fw-form>` with a projected Save button. */
export async function render(input: unknown): Promise<RenderedForm> {
  TestBed.configureTestingModule({
    providers: [{ provide: MAT_DATE_LOCALE, useValue: 'en-US' }],
  });
  const compiled = createForm(definitionOf(input), {
    today: signal(TODAY),
    injector: TestBed.inject(Injector),
  });
  const fixture = TestBed.createComponent(Host);
  fixture.componentRef.setInput('compiled', compiled);
  const emitted: Payload[] = [];
  fixture.componentInstance.submitted.subscribe((value) => emitted.push(value));
  const root = fixture.nativeElement as HTMLElement;
  const stable = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  await stable();

  const control = <E extends HTMLElement = HTMLInputElement>(label: string): E => {
    for (const element of root.querySelectorAll<HTMLElement>('input, mat-select')) {
      const labelledBy = element.getAttribute('aria-labelledby');
      const byFor = element.id ? root.querySelector(`label[for="${element.id}"]`) : null;
      const texts = [
        byFor?.textContent,
        ...(labelledBy?.split(' ').map((id) => root.querySelector(`#${id}`)?.textContent) ?? []),
        element.closest('mat-checkbox')?.textContent,
      ];
      if (texts.some((text) => text?.replace('*', '').trim() === label)) return element as E;
    }
    throw new Error(`No control labelled "${label}"`);
  };

  return {
    fixture,
    compiled,
    root,
    emitted,
    control,
    stable,
    async set(path, value) {
      let tree: unknown = compiled.form;
      for (const segment of path.split('.')) tree = (tree as Record<string, unknown>)[segment];
      (tree as FieldTree<FieldValue>)().value.set(value);
      await stable();
    },
    async type(label, text) {
      const box = control(label);
      box.focus();
      box.value = text;
      box.dispatchEvent(new Event('input'));
      box.dispatchEvent(new Event('change'));
      await stable();
    },
    async blur(label) {
      control(label).dispatchEvent(new Event('blur'));
      control(label).dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      // Some Material controls report touched in a microtask after blur.
      await Promise.resolve();
      await stable();
    },
    async submit() {
      root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
      await stable();
    },
    errors: () =>
      [...root.querySelectorAll('mat-error, .fw-error')].map((e) => e.textContent?.trim() ?? ''),
  };
}
