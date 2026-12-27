import { submit } from '@angular/forms/signals';

import { legalGuardian, stateTaxId } from '../definition/testing/fixtures';
import { compile, withRules } from './testing/compile';
import { isEmptyValue, isMissing } from './values';

const definition = (...fields: unknown[]) => ({ schemaVersion: 1, id: 'test', fields });
const options = [
  { value: 'person', label: 'Individual' },
  { value: 'company', label: 'Company' },
];
const companyOnly = { field: 'personType', op: 'equals', value: 'company' };

/** personType plus `companyName`, visible only for companies, with the given extras. */
const signup = (companyName: Record<string, unknown> = {}, ...more: unknown[]) =>
  definition(
    { kind: 'select', name: 'personType', label: 'Customer type', options },
    {
      kind: 'text',
      name: 'companyName',
      label: 'Company name',
      visibleWhen: companyOnly,
      ...companyName,
    },
    ...more,
  );

describe('empty values (1.1, 1.2)', () => {
  it('whitespace-only text is empty, and a checkbox is missing only when unchecked', () => {
    expect(isEmptyValue('text', '   ')).toBe(true);
    expect(isEmptyValue('text', ' a ')).toBe(false);
    expect(isEmptyValue('checkbox', false)).toBe(false);
    expect(isMissing('checkbox', false)).toBe(true);
    expect(isMissing('checkbox', true)).toBe(false);
    expect(isMissing('number', 0)).toBe(false);
    expect(isMissing('date', '2026-02-30')).toBe(true);
    expect(isMissing('text', '   ')).toBe(true);
  });

  it('a whitespace-only text reports no value rule', () => {
    const form = compile(
      withRules('text', [
        { op: 'minLength', value: 3 },
        { op: 'format', value: 'email' },
      ]),
    );
    expect(form.set('f', '   ').messages('f')).toEqual([]);
  });
});

describe('visibility (2.1, 2.2)', () => {
  it('shows a field only while its condition holds', () => {
    const form = compile(signup());
    expect(form.state('companyName').hidden()).toBe(true); // personType empty
    expect(form.set('personType', 'company').state('companyName').hidden()).toBe(false);
    expect(form.set('personType', 'person').state('companyName').hidden()).toBe(true);
  });

  it('a hidden group hides its fields', () => {
    const form = compile(
      definition(
        { kind: 'select', name: 'personType', label: 'Customer type', options },
        {
          kind: 'group',
          name: 'company',
          label: 'Company',
          visibleWhen: companyOnly,
          fields: [{ kind: 'text', name: 'cnpj', label: 'CNPJ', required: true }],
        },
      ),
    );
    expect(form.state('company').hidden()).toBe(true);
    expect(form.state('company.cnpj').hidden()).toBe(true);
    expect(form.messages('company.cnpj')).toEqual([]);
    form.set('personType', 'company');
    expect(form.state('company.cnpj').hidden()).toBe(false);
    expect(form.messages('company.cnpj')).toEqual(['CNPJ is required']);
  });

  it('keeps the value of a hidden field', () => {
    const form = compile(signup()).set('personType', 'company').set('companyName', 'ACME');
    form.set('personType', 'person');
    expect(form.model()['companyName']).toBe('ACME');
    expect(form.set('personType', 'company').state('companyName').value()).toBe('ACME');
  });

  it('a hidden field reports no error, and its errors come back when shown', () => {
    const form = compile(signup({ required: true, rules: [{ op: 'maxLength', value: 3 }] }));
    form.set('personType', 'person');
    expect(form.messages('companyName')).toEqual([]);
    form.set('companyName', 'ACME Ltd');
    expect(form.messages('companyName')).toEqual([]);
    expect(form.set('personType', 'company').messages('companyName')).toEqual([
      'Company name must have at most 3 characters',
    ]);
  });
});

describe('required (3.1, 3.2)', () => {
  it('always required, with the default message', () => {
    const form = compile(definition({ kind: 'text', name: 'name', label: 'Name', required: true }));
    expect(form.messages('name')).toEqual(['Name is required']);
    expect(form.errors('name')).toEqual([expect.objectContaining({ kind: 'required' })]);
    expect(form.state('name').required()).toBe(true);
    expect(form.set('name', 'Ana').messages('name')).toEqual([]);
  });

  it('uses requiredMessage', () => {
    const form = compile(legalGuardian);
    expect(form.messages('legalGuardianAge')).toEqual(["Enter the legal guardian's age"]);
    expect(form.set('legalGuardianAge', 40).messages('legalGuardianAge')).toEqual([]);
  });

  it('requiredWhen applies only while the condition holds', () => {
    const form = compile(stateTaxId);
    form.set('contractType', 'fixedTerm');
    expect(form.state('contractEnd').required()).toBe(true);
    expect(form.messages('contractEnd')).toEqual(['Contract end date is required']);
    form.set('contractType', 'openEnded');
    expect(form.state('contractEnd').required()).toBe(false);
    expect(form.messages('contractEnd')).toEqual([]);
  });

  it('required and requiredWhen together: either is enough', () => {
    const form = compile(
      definition(
        { kind: 'checkbox', name: 'other', label: 'Other' },
        {
          kind: 'text',
          name: 't',
          label: 'T',
          required: true,
          requiredWhen: { field: 'other', op: 'equals', value: true },
        },
      ),
    );
    expect(form.state('t').required()).toBe(true);
  });

  it('a hidden field is never required', () => {
    const form = compile(signup({ required: true }));
    expect(form.state('companyName').required()).toBe(false);
    expect(form.set('personType', 'company').state('companyName').required()).toBe(true);
  });

  it('whitespace-only text reports exactly one required error', () => {
    const form = compile(definition({ kind: 'text', name: 'name', label: 'Name', required: true }));
    expect(form.set('name', '   ').errors('name')).toEqual([
      expect.objectContaining({ kind: 'required', message: 'Name is required' }),
    ]);
    expect(form.set('name', '').errors('name')).toHaveLength(1);
  });

  it('zero is a value for a required number', () => {
    const form = compile(definition({ kind: 'number', name: 'n', label: 'N', required: true }));
    expect(form.set('n', 0).messages('n')).toEqual([]);
  });

  it('a required checkbox must be checked', () => {
    const form = compile(
      definition({ kind: 'checkbox', name: 'terms', label: 'Terms', required: true }),
    );
    expect(form.messages('terms')).toEqual(['Terms is required']);
    expect(form.set('terms', true).messages('terms')).toEqual([]);
  });

  it('an invalid date in a required field counts as missing', () => {
    const form = compile(definition({ kind: 'date', name: 'd', label: 'Start', required: true }));
    expect(form.set('d', '2026-02-30').messages('d')).toEqual(['Start is required']);
  });
});

describe('conditions on states (4.1, 4.2, 4.3)', () => {
  const taxIdOnRequired = (contractEnd: Record<string, unknown>) =>
    definition(
      {
        kind: 'select',
        name: 'contractType',
        label: 'Contract',
        options: [
          { value: 'openEnded', label: 'Open-ended' },
          { value: 'fixedTerm', label: 'Fixed term' },
        ],
      },
      { kind: 'date', name: 'contractEnd', label: 'Contract end date', ...contractEnd },
      {
        kind: 'text',
        name: 'taxId',
        label: 'Tax ID',
        requiredWhen: { field: 'contractEnd', is: 'required' },
      },
    );

  it('is: required follows another field', () => {
    const form = compile(
      taxIdOnRequired({
        requiredWhen: { field: 'contractType', op: 'equals', value: 'fixedTerm' },
      }),
    );
    expect(form.set('contractType', 'fixedTerm').state('taxId').required()).toBe(true);
    expect(form.set('contractType', 'openEnded').state('taxId').required()).toBe(false);
  });

  it('a hidden required field is not required for conditions', () => {
    const form = compile(
      taxIdOnRequired({
        required: true,
        visibleWhen: { field: 'contractType', op: 'equals', value: 'fixedTerm' },
      }),
    );
    expect(form.set('contractType', 'openEnded').state('taxId').required()).toBe(false);
    expect(form.set('contractType', 'fixedTerm').state('taxId').required()).toBe(true);
  });

  it('is: visible follows another field', () => {
    const form = compile(
      signup(
        {},
        {
          kind: 'text',
          name: 'notes',
          label: 'Notes',
          visibleWhen: { field: 'companyName', is: 'visible' },
        },
      ),
    );
    expect(form.state('notes').hidden()).toBe(true);
    expect(form.set('personType', 'company').state('notes').hidden()).toBe(false);
  });

  it('a hidden value never satisfies a condition', () => {
    const form = compile(
      signup(
        {},
        {
          kind: 'text',
          name: 'notes',
          label: 'Notes',
          visibleWhen: { field: 'companyName', op: 'equals', value: 'ACME' },
        },
      ),
    );
    form.set('personType', 'company').set('companyName', 'ACME');
    expect(form.state('notes').hidden()).toBe(false);
    form.set('personType', 'person');
    expect(form.state('notes').hidden()).toBe(true);
  });

  it('a value rule whose when reads a hidden field does not apply', () => {
    const form = compile(
      signup(
        {},
        {
          kind: 'text',
          name: 'code',
          label: 'Code',
          rules: [
            {
              op: 'minLength',
              value: 5,
              when: { field: 'companyName', op: 'equals', value: 'ACME' },
            },
          ],
        },
      ),
    )
      .set('personType', 'company')
      .set('companyName', 'ACME')
      .set('code', 'ab');
    expect(form.messages('code')).toHaveLength(1);
    expect(form.set('personType', 'person').messages('code')).toEqual([]);
  });

  it.each([
    ['person', 900000, 'openEnded', false],
    ['company', 10000, 'openEnded', false],
    ['company', 200000, 'openEnded', true],
    ['company', 10000, 'fixedTerm', true],
    ['person', null, 'fixedTerm', false],
  ] as const)(
    'state tax ID: %s, revenue %s, %s → required %s',
    (personType, revenue, contractType, required) => {
      const form = compile(stateTaxId)
        .set('personType', personType)
        .set('revenue', revenue)
        .set('contractType', contractType);
      expect(form.state('taxId').required()).toBe(required);
      expect(form.messages('taxId')).toEqual(required ? ['State tax ID is required'] : []);
    },
  );

  it('a chain of 20 dependent fields resolves', () => {
    const chain = Array.from({ length: 20 }, (_, i) => ({
      kind: 'text',
      name: `f${i}`,
      label: `F${i}`,
      ...(i > 0
        ? {
            visibleWhen: {
              all: [
                { field: `f${i - 1}`, is: 'visible' },
                { field: `f${i - 1}`, op: 'equals', value: 'on' },
              ],
            },
          }
        : {}),
    }));
    const form = compile(definition(...chain));
    for (let i = 0; i < 19; i += 1) form.set(`f${i}`, 'on');
    expect(form.state('f19').hidden()).toBe(false);
    form.set('f0', 'off');
    expect(form.state('f19').hidden()).toBe(true);
  });
});

describe('submission (5.1)', () => {
  it('a hidden invalid field does not block submission', async () => {
    const form = compile(signup({ required: true })).set('personType', 'person');
    const action = vi.fn(async () => undefined);
    expect(form.form().valid()).toBe(true);
    await submit(form.form, action);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('a visible invalid field blocks it', async () => {
    const form = compile(signup({ required: true })).set('personType', 'company');
    const action = vi.fn(async () => undefined);
    expect(form.form().valid()).toBe(false);
    await submit(form.form, action);
    expect(action).not.toHaveBeenCalled();
  });
});
