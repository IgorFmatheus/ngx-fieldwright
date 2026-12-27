import { definitionSchema } from './schema/definition.schema';
import { buildFieldIndex, resolveReference } from './semantics/field-index';
import { expectIssues, expectValid } from './testing/expect-issues';
import {
  customerSignup,
  definitionWith,
  field,
  legalGuardian,
  stateTaxId,
  text,
} from './testing/fixtures';

/** A contract with contractor and holder groups that both contain `cpf`. */
const contract = (...extraRootFields: unknown[]) =>
  definitionWith(
    field('group', 'contractor', { fields: [text('cpf'), text('fullName')] }),
    field('group', 'holder', { fields: [text('cpf'), text('kinship')] }),
    ...extraRootFields,
  );

const condition = (fieldName: string, op: string, value?: unknown) =>
  value === undefined ? { field: fieldName, op } : { field: fieldName, op, value };

describe('semantic checks', () => {
  describe('reference resolution', () => {
    const { index } = buildFieldIndex(definitionSchema.parse(contract(text('notes'))));
    const holder = index.all.find((entry) => entry.path === 'holder');

    it('resolves a plain name to the sibling first', () => {
      expect(resolveReference(index, 'cpf', holder!.children!)?.path).toBe('holder.cpf');
    });

    it('resolves a plain name in an enclosing scope', () => {
      expect(resolveReference(index, 'notes', holder!.children!)?.path).toBe('notes');
    });

    it('resolves a dotted path from the root', () => {
      expect(resolveReference(index, 'contractor.cpf', index.root)?.path).toBe('contractor.cpf');
    });

    it('does not find a nested field by its plain name from the root', () => {
      expect(resolveReference(index, 'cpf', index.root)).toBeNull();
    });

    it('does not resolve a path through a non-group field', () => {
      expect(resolveReference(index, 'notes.cpf', index.root)).toBeNull();
    });

    it('accepts conditions using these references', () => {
      expectValid(
        definitionWith(
          field('group', 'contractor', { fields: [text('cpf')] }),
          field('group', 'holder', {
            fields: [
              text('cpf'),
              text('kinship', { visibleWhen: condition('cpf', 'equals', 'x') }),
            ],
          }),
          text('notes', { visibleWhen: condition('contractor.cpf', 'equals', 'x') }),
        ),
      );
    });

    it('rejects a missing reference naming it', () => {
      const [issue] = expectIssues(
        definitionWith(
          field('select', 'personType'),
          text('companyName', { visibleWhen: condition('personTyp', 'equals', 'a') }),
        ),
        ['unknown_reference@fields[1].visibleWhen.field'],
      );
      expect(issue.message).toContain('"personTyp"');
    });
  });

  describe('names', () => {
    it('rejects a duplicate name at the second field', () => {
      expectIssues(definitionWith(text('email'), text('email')), ['duplicate_name@fields[1].name']);
    });

    it('accepts the same name in different groups', () => {
      expectValid(contract());
    });

    it('rejects a duplicate name inside a group', () => {
      expectIssues(definitionWith(field('group', 'g', { fields: [text('a'), text('a')] })), [
        'duplicate_name@fields[0].fields[1].name',
      ]);
    });
  });

  describe('select options', () => {
    it('rejects a duplicate option value at the second option', () => {
      const options = [
        { value: 'company', label: 'Company' },
        { value: 'person', label: 'Individual' },
        { value: 'company', label: 'Company again' },
      ];
      expectIssues(definitionWith(field('select', 'personType', { options })), [
        'duplicate_option@fields[0].options[2].value',
      ]);
    });

    it('treats 1 and "1" as different values', () => {
      expectValid(
        definitionWith(
          field('select', 's', {
            options: [
              { value: 1, label: 'One' },
              { value: '1', label: 'One' },
            ],
          }),
        ),
      );
    });
  });

  describe('rules allowed per kind', () => {
    const cases: [string, string, unknown, string][] = [
      // [op, accepted kind, value, rejected kind]
      ['greaterThan', 'number', 1, 'text'],
      ['between', 'date', ['2026-01-01', '2026-12-31'], 'select'],
      ['equals', 'checkbox', true, 'group'],
      ['in', 'select', ['a'], 'date'],
      ['minLength', 'text', 3, 'number'],
      ['format', 'text', 'email', 'number'],
      ['maxDecimals', 'number', 2, 'text'],
      ['multipleOf', 'number', 5, 'date'],
      ['accepted', 'checkbox', undefined, 'text'],
      ['integer', 'number', undefined, 'date'],
    ];

    it.each(cases)('%s is accepted on %s', (op, kind, value) => {
      const rule = value === undefined ? { op } : { op, value };
      expectValid(definitionWith(field(kind, 'f', { rules: [rule] })));
    });

    it.each(cases.filter(([, , , rejected]) => rejected !== 'group'))(
      '%s is rejected on %4$s at op',
      (op, _kind, value, rejected) => {
        const rule = value === undefined ? { op } : { op, value };
        expectIssues(definitionWith(field(rejected, 'f', { rules: [rule] })), [
          'rule_not_allowed@fields[0].rules[0].op',
        ]);
      },
    );

    it('rejects multipleOf on a date and names the allowed kinds', () => {
      const [issue] = expectIssues(
        definitionWith(field('date', 'd', { rules: [{ op: 'multipleOf', value: 5 }] })),
        ['rule_not_allowed@fields[0].rules[0].op'],
      );
      expect(issue.message).toContain('number');
    });

    it('accepts a validator on every value kind', () => {
      for (const kind of ['text', 'number', 'select', 'checkbox', 'date']) {
        expectValid(definitionWith(field(kind, 'f', { rules: [{ validator: 'custom' }] })));
      }
    });
  });

  describe('rule values', () => {
    const rule = (kind: string, op: string, value: unknown, extra: Record<string, unknown> = {}) =>
      definitionWith(field(kind, 'f', { rules: [{ op, value, ...extra }] }));

    it.each([
      ['number', 'greaterThan', 10],
      ['date', 'lessOrEqual', 'today'],
      ['date', 'greaterThan', '2024-02-29'],
      ['text', 'equals', 'x'],
      ['checkbox', 'equals', false],
      ['select', 'equals', 'a'],
      ['number', 'between', [1, 10]],
      ['date', 'between', ['2026-01-01', 'today']],
      ['text', 'in', ['a', 'b']],
      ['number', 'notIn', [1, 2]],
      ['text', 'exactLength', 0],
      ['number', 'maxDecimals', 0],
      ['number', 'multipleOf', 0.5],
      ['text', 'format', 'cnpj'],
    ])('accepts %s %s %j', (kind, op, value) => {
      expectValid(rule(kind, op, value));
    });

    it.each([
      ['number', 'greaterThan', '10'],
      ['date', 'lessOrEqual', 'tomorrow'],
      ['date', 'greaterThan', '2025-02-29'],
      ['date', 'greaterThan', 20260101],
      ['text', 'equals', 1],
      ['checkbox', 'equals', 'yes'],
      ['select', 'equals', 'c'],
      ['number', 'between', [10, 1]],
      ['date', 'between', ['2026-12-31', '2026-01-01']],
      ['text', 'in', [1]],
      ['select', 'notIn', ['a', 'z']],
    ])('rejects %s %s %j at value', (kind, op, value) => {
      expectIssues(rule(kind, op, value), ['incompatible_value@fields[0].rules[0].value']);
    });

    it.each([
      ['text', 'minLength', -1],
      ['text', 'maxLength', 1.5],
      ['number', 'maxDecimals', -2],
      ['number', 'multipleOf', 0],
    ])('rejects %s %s %j as a shape issue at value', (kind, op, value) => {
      expectIssues(rule(kind, op, value), ['invalid_shape@fields[0].rules[0].value']);
    });
  });

  describe('readings and cross-field values', () => {
    it('accepts age on a date field', () => {
      expectValid(
        definitionWith(
          field('date', 'birthDate', { rules: [{ read: 'age', op: 'greaterOrEqual', value: 18 }] }),
        ),
      );
    });

    it('rejects age on a number field at read', () => {
      expectIssues(
        definitionWith(
          field('number', 'n', { rules: [{ read: 'age', op: 'greaterOrEqual', value: 18 }] }),
        ),
        ['rule_not_allowed@fields[0].rules[0].read'],
      );
    });

    it('rejects a date value when comparing an age', () => {
      expectIssues(
        definitionWith(
          field('date', 'b', {
            rules: [{ read: 'age', op: 'greaterOrEqual', value: '2000-01-01' }],
          }),
        ),
        ['incompatible_value@fields[0].rules[0].value'],
      );
    });

    it('accepts an end date after a start date', () => {
      expectValid(
        definitionWith(
          field('date', 'startDate'),
          field('date', 'endDate', { rules: [{ op: 'greaterThan', valueFrom: 'startDate' }] }),
        ),
      );
    });

    it('rejects valueFrom naming a field of another kind', () => {
      expectIssues(
        definitionWith(
          text('startDate'),
          field('date', 'endDate', { rules: [{ op: 'greaterThan', valueFrom: 'startDate' }] }),
        ),
        ['incompatible_reference@fields[1].rules[0].valueFrom'],
      );
    });

    it('rejects valueFrom naming the field itself', () => {
      expectIssues(
        definitionWith(
          field('date', 'endDate', { rules: [{ op: 'greaterThan', valueFrom: 'endDate' }] }),
        ),
        ['incompatible_reference@fields[0].rules[0].valueFrom'],
      );
    });

    it('rejects valueFrom naming a missing field', () => {
      expectIssues(
        definitionWith(
          field('date', 'endDate', { rules: [{ op: 'greaterThan', valueFrom: 'begin' }] }),
        ),
        ['unknown_reference@fields[0].rules[0].valueFrom'],
      );
    });
  });

  describe('requiredMessage', () => {
    it('is accepted with required or requiredWhen', () => {
      expectValid(legalGuardian);
      expectValid(
        definitionWith(
          field('checkbox', 'c'),
          text('t', { requiredWhen: condition('c', 'equals', true), requiredMessage: 'Fill it' }),
        ),
      );
    });

    it('is rejected without a required rule', () => {
      expectIssues(definitionWith(text('t', { requiredMessage: 'Fill it' })), [
        'required_message_without_rule@fields[0].requiredMessage',
      ]);
      expectIssues(definitionWith(text('t', { required: false, requiredMessage: 'Fill it' })), [
        'required_message_without_rule@fields[0].requiredMessage',
      ]);
    });
  });

  describe('condition targets', () => {
    it('accepts the documented examples', () => {
      expectValid(customerSignup);
      expectValid(stateTaxId);
    });

    it('rejects a value outside the select options', () => {
      const signup = structuredClone(customerSignup);
      signup.fields[1].visibleWhen = { field: 'personType', op: 'equals', value: 'companny' };
      expectIssues(signup, ['incompatible_value@fields[1].visibleWhen.value']);
    });

    it('rejects a value of the wrong type', () => {
      expectIssues(
        definitionWith(
          field('number', 'revenue'),
          text('t', { visibleWhen: condition('revenue', 'greaterThan', '100000') }),
        ),
        ['incompatible_value@fields[1].visibleWhen.value'],
      );
    });

    it('rejects an operator the referenced kind does not allow', () => {
      expectIssues(
        definitionWith(
          field('checkbox', 'c'),
          text('t', { visibleWhen: condition('c', 'greaterThan', 1) }),
        ),
        ['rule_not_allowed@fields[1].visibleWhen.op'],
      );
    });

    it('rejects comparing a group value', () => {
      expectIssues(
        definitionWith(
          field('group', 'g'),
          text('t', { visibleWhen: condition('g', 'equals', 'x') }),
        ),
        ['incompatible_reference@fields[1].visibleWhen.field'],
      );
    });

    it('rejects is: required on a group and accepts is: visible', () => {
      expectIssues(
        definitionWith(
          field('group', 'g'),
          text('t', { visibleWhen: { field: 'g', is: 'required' } }),
        ),
        ['incompatible_reference@fields[1].visibleWhen.is'],
      );
      expectValid(
        definitionWith(
          field('group', 'g'),
          text('t', { visibleWhen: { field: 'g', is: 'visible' } }),
        ),
      );
    });

    it('accepts operators without a value and rejects one given a value', () => {
      expectValid(
        definitionWith(
          field('checkbox', 'terms'),
          text('t', { visibleWhen: condition('terms', 'accepted') }),
        ),
      );
      expectIssues(
        definitionWith(
          field('checkbox', 'terms'),
          text('t', { visibleWhen: condition('terms', 'accepted', true) }),
        ),
        ['incompatible_value@fields[1].visibleWhen.value'],
      );
    });

    it('rejects a comparison missing its value', () => {
      expectIssues(
        definitionWith(text('a'), text('t', { visibleWhen: condition('a', 'equals') })),
        ['incompatible_value@fields[1].visibleWhen.value'],
      );
    });

    it('checks conditions inside composites and rule conditions', () => {
      expectIssues(
        definitionWith(
          field('number', 'n'),
          text('t', {
            visibleWhen: {
              any: [condition('n', 'greaterThan', 'x'), { field: 'nope', is: 'visible' }],
            },
            rules: [{ op: 'minLength', value: 2, when: condition('missing', 'equals', 'x') }],
          }),
        ),
        [
          'incompatible_value@fields[1].visibleWhen.any[0].value',
          'unknown_reference@fields[1].visibleWhen.any[1].field',
          'unknown_reference@fields[1].rules[0].when.field',
        ],
      );
    });
  });

  describe('composite depth', () => {
    /** A visibleWhen nesting composites `levels` deep. */
    const nested = (levels: number) => {
      let current: unknown = { field: 'a', is: 'visible' };
      for (let i = 0; i < levels; i += 1)
        current = { all: [current, { field: 'a', is: 'visible' }] };
      return definitionWith(text('a'), text('b', { visibleWhen: current }));
    };

    it('accepts 5 levels', () => {
      expectValid(nested(5));
    });

    it('rejects 6 levels at the sixth-level composite', () => {
      const sixth = `fields[1].visibleWhen${'.all[0]'.repeat(5)}`;
      expectIssues(nested(6), [`condition_too_deep@${sixth}`]);
    });

    it('lets the application change the limit', () => {
      expectValid(nested(6), { limits: { maxConditionDepth: 6 } });
    });
  });

  describe('custom validators', () => {
    const withValidator = (name: string) =>
      definitionWith(text('doc', { rules: [{ validator: name }] }));

    it('rejects an unregistered name when the registry is given', () => {
      const [issue] = expectIssues(
        withValidator('cnh'),
        ['unknown_validator@fields[0].rules[0].validator'],
        {
          validators: ['cpf'],
        },
      );
      expect(issue.message).toContain('"cnh"');
    });

    it('accepts a registered name', () => {
      expectValid(withValidator('cpf'), { validators: ['cpf'] });
    });

    it('accepts any well-formed name without a registry', () => {
      expectValid(withValidator('cnh'));
    });
  });
});
