import { signal, type Injector, type WritableSignal } from '@angular/core';
import { form, type FieldTree } from '@angular/forms/signals';

import type { FormDefinition } from '../definition/schema/definition.schema';
import { buildModel } from './build-model';
import { buildSchema, type CompileOptions } from './build-schema';
import type { FormValue } from './values';

export interface CreateFormOptions extends CompileOptions {
  /** Needed outside an injection context, as with Angular's `form()`. */
  readonly injector?: Injector;
}

/** The model signal and the Signal Forms field tree built from a definition. */
export interface CompiledForm {
  readonly model: WritableSignal<FormValue>;
  readonly form: FieldTree<FormValue>;
}

/**
 * Builds the model and the form in one call. For composing the compiled schema with other
 * Signal Forms logic, use `buildModel` and `buildSchema` instead.
 */
export function createForm(definition: FormDefinition, options: CreateFormOptions): CompiledForm {
  const model = signal(buildModel(definition));
  const schema = buildSchema(definition, options);
  return {
    model,
    form: form(model, schema, options.injector ? { injector: options.injector } : {}),
  };
}
