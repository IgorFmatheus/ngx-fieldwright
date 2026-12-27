import { expectTypeOf } from 'vitest';

import type { Condition, FieldDefinition, FormDefinition, GroupField, ValueRule } from './index';

/** True only for `any`. */
type IsAny<T> = 0 extends 1 & T ? true : false;

type NestedField = GroupField['fields'][number];
type NestedGroupField = Extract<NestedField, { kind: 'group' }>['fields'][number];
type CompositeItem = Extract<Condition, { all: unknown }>['all'][number];

describe('exported types', () => {
  it('have no any, including recursive groups and composites', () => {
    expectTypeOf<IsAny<FormDefinition>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<FieldDefinition>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<NestedField>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<NestedGroupField>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<Condition>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<CompositeItem>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<ValueRule>>().toEqualTypeOf<false>();
  });

  it('narrow fields by kind', () => {
    expectTypeOf<FieldDefinition['kind']>().toEqualTypeOf<
      'text' | 'number' | 'select' | 'checkbox' | 'date' | 'group'
    >();
    expectTypeOf<NestedField['kind']>().toEqualTypeOf<FieldDefinition['kind']>();
  });
});
