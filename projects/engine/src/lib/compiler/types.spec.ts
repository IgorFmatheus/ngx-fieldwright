import type { WritableSignal } from '@angular/core';
import type { FieldTree, SchemaFn } from '@angular/forms/signals';
import { expectTypeOf } from 'vitest';

import type * as publicApi from '../../public-api';
import type {
  CompiledForm,
  CompileOptions,
  FieldValue,
  FormValue,
  NamedValidator,
  RuleError,
  RuleIdentity,
  ValidatorRegistry,
} from './index';

/** True only for `any`. */
type IsAny<T> = 0 extends 1 & T ? true : false;

describe('exported compiler types (7.1)', () => {
  it('have no any', () => {
    expectTypeOf<IsAny<FormValue>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<FormValue[string]>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<FieldValue>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<CompileOptions>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<CompileOptions['today']>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<ValidatorRegistry>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<Parameters<NamedValidator['check']>[0]>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<RuleError>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<RuleIdentity>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<ReturnType<typeof publicApi.buildModel>>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<ReturnType<typeof publicApi.buildSchema>>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<ReturnType<typeof publicApi.createForm>>>().toEqualTypeOf<false>();
  });

  it('have the documented shapes', () => {
    expectTypeOf<FieldValue>().toEqualTypeOf<string | number | boolean | null>();
    expectTypeOf<ReturnType<typeof publicApi.buildSchema>>().toEqualTypeOf<SchemaFn<FormValue>>();
    expectTypeOf<CompiledForm['model']>().toEqualTypeOf<WritableSignal<FormValue>>();
    expectTypeOf<CompiledForm['form']>().toEqualTypeOf<FieldTree<FormValue>>();
    expectTypeOf<RuleError['kind']>().toEqualTypeOf<'fw.rule'>();
  });
});
