import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { customerSignup } from '../definition/testing/fixtures';
import { buildSchema, isRuleError } from './build-schema';
import { createForm } from './create-form';
import type { ValidatorRegistry } from './build-schema';
import { compile, definitionOf, withRules } from './testing/compile';

const definition = (...fields: unknown[]) => ({ schemaVersion: 1, id: 'test', fields });

describe('buildSchema', () => {
  describe('value rules on a form (6.1)', () => {
    it('reports a broken rule and clears it when the value becomes valid', () => {
      const form = compile(
        withRules('number', [{ op: 'lessOrEqual', value: 120 }], { label: 'Age' }),
      );
      expect(form.set('f', 130).messages('f')).toEqual(['Age must be at most 120']);
      expect(form.set('f', 100).messages('f')).toEqual([]);
    });

    it('an empty field reports no value rule', () => {
      const form = compile(
        withRules('text', [
          { op: 'minLength', value: 3 },
          { op: 'format', value: 'email' },
        ]),
      );
      expect(form.messages('f')).toEqual([]);
      expect(form.set('f', 'ab').messages('f')).toHaveLength(2);
    });

    it('a checkbox is never empty: false is a value', () => {
      const form = compile(withRules('checkbox', [{ op: 'accepted' }], { label: 'the terms' }));
      expect(form.messages('f')).toEqual(['You must accept the terms']);
      expect(form.set('f', true).messages('f')).toEqual([]);
    });

    it('reports one message per failed rule, in definition order', () => {
      const form = compile(
        withRules(
          'text',
          [
            { op: 'minLength', value: 8 },
            { op: 'format', value: 'digits' },
          ],
          { label: 'Code' },
        ),
      );
      expect(form.set('f', 'abc').messages('f')).toEqual([
        'Code must have at least 8 characters',
        'Code can only contain digits',
      ]);
    });

    it('errors carry the kind and the rule identity', () => {
      const form = compile(
        withRules('text', [
          { op: 'minLength', value: 8 },
          { op: 'format', value: 'digits' },
        ]),
      );
      expect(form.set('f', '123').errors('f')).toEqual([
        expect.objectContaining({ kind: 'fw.rule', rule: { index: 0, op: 'minLength' } }),
      ]);
    });

    it('isRuleError recognises engine errors and narrows them', () => {
      const form = compile(withRules('text', [{ op: 'minLength', value: 8 }]));
      const [error] = form.set('f', '123').errors('f') as readonly { kind: string }[];
      expect(isRuleError(error)).toBe(true);
      expect(isRuleError({ kind: 'required' })).toBe(false);
      if (isRuleError(error)) expect(error.rule.op).toBe('minLength');
    });

    it('checks fields inside groups', () => {
      const form = compile(
        definition({
          kind: 'group',
          name: 'address',
          label: 'Address',
          fields: [
            { kind: 'text', name: 'cep', label: 'CEP', rules: [{ op: 'format', value: 'cep' }] },
          ],
        }),
      );
      expect(form.set('address.cep', '123').messages('address.cep')).toEqual([
        'CEP is not a valid CEP',
      ]);
      expect(form.set('address.cep', '01310-100').messages('address.cep')).toEqual([]);
    });
  });

  describe('conditional rules (6.2)', () => {
    const taxIdForm = () =>
      compile(
        definition(
          {
            kind: 'select',
            name: 'personType',
            label: 'Customer type',
            options: [
              { value: 'person', label: 'Individual' },
              { value: 'company', label: 'Company' },
            ],
          },
          {
            kind: 'text',
            name: 'taxId',
            label: 'Tax ID',
            rules: [
              {
                op: 'minLength',
                value: 9,
                when: { field: 'personType', op: 'equals', value: 'company' },
              },
            ],
          },
        ),
      );

    it('applies the rule while the condition holds', () => {
      const form = taxIdForm().set('personType', 'company').set('taxId', '123');
      expect(form.messages('taxId')).toEqual(['Tax ID must have at least 9 characters']);
    });

    it('skips the rule when the condition does not hold', () => {
      expect(taxIdForm().set('personType', 'person').set('taxId', '123').messages('taxId')).toEqual(
        [],
      );
    });

    it('reacts when the other field changes', () => {
      const form = taxIdForm().set('personType', 'person').set('taxId', '123');
      expect(form.messages('taxId')).toEqual([]);
      expect(form.set('personType', 'company').messages('taxId')).toHaveLength(1);
    });

    it('an empty field never satisfies the condition', () => {
      const form = compile(
        definition(
          {
            kind: 'select',
            name: 'personType',
            label: 'Type',
            options: [{ value: 'company', label: 'Company' }],
          },
          {
            kind: 'text',
            name: 'taxId',
            label: 'Tax ID',
            rules: [
              {
                op: 'minLength',
                value: 9,
                when: { field: 'personType', op: 'notEquals', value: 'company' },
              },
            ],
          },
        ),
      );
      expect(form.set('taxId', '123').messages('taxId')).toEqual([]);
    });

    it('evaluates composite conditions', () => {
      const form = compile(
        definition(
          { kind: 'number', name: 'revenue', label: 'Revenue' },
          {
            kind: 'select',
            name: 'contractType',
            label: 'Contract',
            options: [
              { value: 'openEnded', label: 'Open-ended' },
              { value: 'fixedTerm', label: 'Fixed term' },
            ],
          },
          {
            kind: 'text',
            name: 'note',
            label: 'Note',
            rules: [
              {
                op: 'minLength',
                value: 5,
                when: {
                  any: [
                    { field: 'revenue', op: 'greaterThan', value: 100000 },
                    { field: 'contractType', op: 'equals', value: 'fixedTerm' },
                  ],
                },
              },
            ],
          },
        ),
      ).set('note', 'abc');
      expect(form.set('revenue', 10000).set('contractType', 'openEnded').messages('note')).toEqual(
        [],
      );
      expect(form.set('revenue', 200000).messages('note')).toHaveLength(1);
      expect(
        form.set('revenue', 10000).set('contractType', 'fixedTerm').messages('note'),
      ).toHaveLength(1);
    });

    it('resolves a plain name to the sibling first, and a dotted path from the root', () => {
      const group = (name: string, rule: unknown) => ({
        kind: 'group',
        name,
        label: name,
        fields: [
          { kind: 'text', name: 'kind', label: 'Kind' },
          { kind: 'text', name: 'doc', label: 'Doc', rules: [rule] },
        ],
      });
      const form = compile(
        definition(
          group('holder', {
            op: 'minLength',
            value: 5,
            when: { field: 'kind', op: 'equals', value: 'x' },
          }),
          group('other', {
            op: 'minLength',
            value: 5,
            when: { field: 'holder.kind', op: 'equals', value: 'x' },
          }),
        ),
      )
        .set('holder.kind', 'x')
        .set('other.kind', 'y')
        .set('holder.doc', 'ab')
        .set('other.doc', 'ab');
      expect(form.messages('holder.doc')).toHaveLength(1);
      expect(form.messages('other.doc')).toHaveLength(1);
      expect(form.set('holder.kind', 'y').messages('other.doc')).toEqual([]);
    });
  });

  describe('named validators (6.3)', () => {
    const registry: ValidatorRegistry = {
      evenNumber: {
        message: '{label} must be even',
        check: (value) => typeof value === 'number' && value % 2 === 0,
      },
    };

    it('applies a registered validator with its message', () => {
      const form = compile(withRules('number', [{ validator: 'evenNumber' }], { label: 'Seats' }), {
        validators: registry,
      });
      expect(form.set('f', 3).messages('f')).toEqual(['Seats must be even']);
      expect(form.set('f', 4).messages('f')).toEqual([]);
      expect(form.set('f', 3).errors('f')).toEqual([
        expect.objectContaining({ rule: { index: 0, validator: 'evenNumber' } }),
      ]);
    });

    it('prefers the rule message', () => {
      const form = compile(
        withRules('number', [
          { validator: 'evenNumber', message: 'Choose an even number of seats' },
        ]),
        { validators: registry },
      );
      expect(form.set('f', 3).messages('f')).toEqual(['Choose an even number of seats']);
    });

    it('never calls the check with an empty value', () => {
      const check = vi.fn(() => false);
      const form = compile(withRules('text', [{ validator: 'any' }]), {
        validators: { any: { message: 'x', check } },
      });
      expect(form.messages('f')).toEqual([]);
      expect(check).not.toHaveBeenCalled();
    });

    it('fails the build when a validator is not registered, naming it', () => {
      const parsed = definitionOf(withRules('text', [{ validator: 'cnh' }]));
      expect(() => buildSchema(parsed, { today: '2026-12-27', validators: registry })).toThrow(
        /"cnh"/,
      );
      expect(() => buildSchema(parsed, { today: '2026-12-27' })).toThrow(/"cnh"/);
    });
  });

  describe('today (6.4)', () => {
    it('uses the supplied date, not the clock', () => {
      const form = compile(withRules('date', [{ op: 'lessOrEqual', value: 'today' }]), {
        today: '2030-01-01',
      });
      expect(form.set('f', '2029-12-31').messages('f')).toEqual([]);
      expect(form.set('f', '2030-01-02').messages('f')).toHaveLength(1);
    });

    it('re-checks when the today signal changes, with no change to the field', () => {
      const form = compile(withRules('date', [{ op: 'lessOrEqual', value: 'today' }]));
      form.set('f', '2026-12-28');
      expect(form.messages('f')).toHaveLength(1);
      form.today.set('2026-12-28');
      expect(form.messages('f')).toEqual([]);
    });

    it('re-checks age rules when today changes', () => {
      const form = compile(withRules('date', [{ read: 'age', op: 'greaterOrEqual', value: 18 }]));
      form.set('f', '2008-12-28');
      expect(form.messages('f')).toHaveLength(1);
      form.today.set('2026-12-28');
      expect(form.messages('f')).toEqual([]);
    });
  });

  describe('cross-field rules (6.5)', () => {
    it('skips valueFrom until RF-05', () => {
      const form = compile(
        definition(
          { kind: 'date', name: 'startDate', label: 'Start' },
          {
            kind: 'date',
            name: 'endDate',
            label: 'End',
            rules: [{ op: 'greaterThan', valueFrom: 'startDate' }],
          },
        ),
      );
      expect(
        form.set('startDate', '2026-06-01').set('endDate', '2026-01-01').messages('endDate'),
      ).toEqual([]);
    });
  });

  describe('createForm (6.6)', () => {
    it('returns the model and the form', () => {
      const { model, form } = TestBed.runInInjectionContext(() =>
        createForm(definitionOf(customerSignup), { today: '2026-12-27' }),
      );
      expect(model()).toEqual({ personType: null, companyName: '' });
      form['personType']().value.set('company');
      form['companyName']().value.set('x'.repeat(121));
      expect(
        form['companyName']()
          .errors()
          .map((e) => e.message),
      ).toEqual(['Use up to 120 characters']);
      expect(model()['companyName']).toHaveLength(121);
    });

    it('works outside an injection context with the injector option', () => {
      const { form } = createForm(definitionOf(customerSignup), {
        today: '2026-12-27',
        injector: TestBed.inject(Injector),
      });
      form['companyName']().value.set('ok');
      expect(form['companyName']().errors()).toEqual([]);
    });
  });
});
