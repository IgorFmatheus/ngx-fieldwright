import type { ValueField } from '../definition/schema/field.schema';
import { compile, definitionOf } from './testing/compile';
import * as compiler from './index';
import { toPayload, writeValue } from './to-payload';

const definition = (...fields: unknown[]) => ({ schemaVersion: 1, id: 'test', fields });
const options = [
  { value: 'person', label: 'Individual' },
  { value: 'company', label: 'Company' },
];
const field = (kind: string, extra: Record<string, unknown> = {}) =>
  definitionOf(definition({ kind, name: 'f', label: 'F', ...extra })).fields[0] as ValueField;

describe('writeValue (1.1)', () => {
  it('empty values are null for every kind', () => {
    expect(writeValue(field('text'), '')).toBeNull();
    expect(writeValue(field('text'), '   ')).toBeNull();
    expect(writeValue(field('number'), null)).toBeNull();
    expect(writeValue(field('select', { options }), null)).toBeNull();
    expect(writeValue(field('date'), '')).toBeNull();
    expect(writeValue(field('date'), '2026-02-30')).toBeNull();
  });

  it('values are kept as typed, with text trimmed', () => {
    expect(writeValue(field('text'), '  Ana  ')).toBe('Ana');
    expect(writeValue(field('number'), 0)).toBe(0);
    expect(writeValue(field('date'), '2026-01-15')).toBe('2026-01-15');
    expect(writeValue(field('select', { options }), 'company')).toBe('company');
  });

  it('an unknown option is null, and a checkbox is true or false', () => {
    expect(writeValue(field('select', { options }), 'other')).toBeNull();
    expect(writeValue(field('checkbox'), false)).toBe(false);
    expect(writeValue(field('checkbox'), true)).toBe(true);
    expect(writeValue(field('checkbox'), null)).toBe(false);
  });
});

describe('toPayload (1.2, 1.3)', () => {
  const signup = definition(
    { kind: 'select', name: 'personType', label: 'Customer type', options },
    {
      kind: 'text',
      name: 'companyName',
      label: 'Company name',
      visibleWhen: { field: 'personType', op: 'equals', value: 'company' },
    },
    {
      kind: 'group',
      name: 'company',
      label: 'Company',
      visibleWhen: { field: 'personType', op: 'equals', value: 'company' },
      fields: [{ kind: 'text', name: 'cnpj', label: 'CNPJ' }],
    },
  );

  it('leaves out hidden fields and hidden groups, and brings them back when shown', () => {
    const form = compile(signup)
      .set('personType', 'company')
      .set('companyName', 'ACME')
      .set('company.cnpj', '11.222.333/0001-81');
    expect(toPayload(form)).toEqual({
      personType: 'company',
      companyName: 'ACME',
      company: { cnpj: '11.222.333/0001-81' },
    });
    form.set('personType', 'person');
    expect(toPayload(form)).toEqual({ personType: 'person' });
    form.set('personType', 'company');
    expect(toPayload(form)['companyName']).toBe('ACME');
  });

  it('a visible group whose fields are all hidden is {}', () => {
    const form = compile(
      definition(
        { kind: 'checkbox', name: 'more', label: 'More' },
        {
          kind: 'group',
          name: 'extra',
          label: 'Extra',
          fields: [
            {
              kind: 'text',
              name: 'note',
              label: 'Note',
              visibleWhen: { field: 'more', op: 'equals', value: true },
            },
          ],
        },
      ),
    );
    expect(toPayload(form)).toEqual({ more: false, extra: {} });
  });

  it('unknown model keys never appear, and the model is not changed', () => {
    const form = compile(definition({ kind: 'text', name: 'nick', label: 'Nick' }));
    form.model.set({ nick: '  Ana  ', debug: 'x' });
    expect(toPayload(form)).toEqual({ nick: 'Ana' });
    expect(form.model()).toEqual({ nick: '  Ana  ', debug: 'x' });
  });

  it('is exported with its type from the compiler index', () => {
    expect(compiler.toPayload).toBe(toPayload);
  });
});
