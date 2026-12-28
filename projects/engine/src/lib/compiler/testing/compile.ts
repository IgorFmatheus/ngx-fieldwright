import { Injector, signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { FieldState, FieldTree } from '@angular/forms/signals';

import { parseDefinition } from '../../definition/parse-definition';
import type { FormDefinition } from '../../definition/schema/definition.schema';
import type { CompileOptions } from '../build-schema';
import { createForm } from '../create-form';
import type { FieldValue, FormValue } from '../values';

export const TODAY = '2026-12-27';

/** Parses a definition and fails the test with its issues when it is invalid. */
export function definitionOf(input: unknown, validators?: readonly string[]): FormDefinition {
  const result = parseDefinition(input, { validators });
  if (!result.ok) {
    throw new Error(
      `Invalid test definition:\n${result.issues.map((i) => `  ${i.code} at ${i.pathText}: ${i.message}`).join('\n')}`,
    );
  }
  return result.definition;
}

/** A compiled form for tests, with helpers to set values and read messages by dotted path. */
export interface TestForm {
  readonly definition: FormDefinition;
  readonly model: WritableSignal<FormValue>;
  readonly form: FieldTree<FormValue>;
  readonly today: WritableSignal<string>;
  set(path: string, value: FieldValue): TestForm;
  messages(path: string): string[];
  errors(path: string): readonly unknown[];
  /** The Signal Forms state of a field: hidden(), required(), valid() and so on. */
  state(path: string): FieldState<FieldValue>;
}

/** Builds a form from a definition, with today 2026-12-27 unless the options say otherwise. */
export function compile(input: unknown, options: Partial<CompileOptions> = {}): TestForm {
  const definition = definitionOf(
    input,
    options.validators ? Object.keys(options.validators) : undefined,
  );
  const today = signal(TODAY);
  const compiled = createForm(definition, {
    today,
    ...options,
    injector: TestBed.inject(Injector),
  });

  const fieldAt = (path: string): FieldTree<FieldValue> => {
    let current: unknown = compiled.form;
    for (const segment of path.split('.')) current = (current as Record<string, unknown>)[segment];
    return current as FieldTree<FieldValue>;
  };

  const testForm: TestForm = {
    ...compiled,
    today,
    set(path, value) {
      fieldAt(path)().value.set(value);
      return testForm;
    },
    errors: (path) => fieldAt(path)().errors(),
    state: (path) => fieldAt(path)(),
    messages: (path) =>
      fieldAt(path)()
        .errors()
        .map((error) => error.message ?? ''),
  };
  return testForm;
}

/** A definition with one field of `kind` named `f`, labelled `label`, with the given rules. */
export const withRules = (kind: string, rules: unknown[], extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  id: 'test',
  fields: [
    {
      kind,
      name: 'f',
      label: 'Field',
      ...(kind === 'select'
        ? {
            options: [
              { value: 'a', label: 'Option A' },
              { value: 'b', label: 'Option B' },
              { value: 'c', label: 'Option C' },
            ],
          }
        : {}),
      rules,
      ...extra,
    },
  ],
});
