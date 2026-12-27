import { FORMATS, VALUE_OPS } from '../definition/operators';
import type { OperatorRule } from '../definition/schema/rule.schema';
import {
  DEFAULT_MESSAGES,
  defaultTemplate,
  FORMAT_NAMES,
  interpolate,
  ValueFormatter,
  type MessageField,
} from './messages';
import { compile, withRules } from './testing/compile';

const number: MessageField = { kind: 'number', label: 'Age' };
const date: MessageField = { kind: 'date', label: 'Start' };
const text: MessageField = { kind: 'text', label: 'Username' };
const checkbox: MessageField = { kind: 'checkbox', label: 'Newsletter' };
const select: MessageField = {
  kind: 'select',
  label: 'Plan',
  options: [
    { value: 'p1', label: 'Basic' },
    { value: 'p2', label: 'Pro' },
  ],
};

/** The final default message for a rule on a field. */
function message(field: MessageField, rule: OperatorRule, locale = 'en-US'): string {
  return interpolate(
    defaultTemplate(field, rule),
    field.label,
    new ValueFormatter(locale).ruleValue(field, rule),
  );
}

describe('default message catalogue (4.1)', () => {
  it('has a template for every operator, format and comparison variant', () => {
    const plain = [
      'equals',
      'notEquals',
      'in',
      'notIn',
      'minLength',
      'maxLength',
      'exactLength',
      'integer',
      'maxDecimals',
      'multipleOf',
      'accepted',
    ];
    const comparisons = ['greaterThan', 'greaterOrEqual', 'lessThan', 'lessOrEqual', 'between'];
    for (const op of VALUE_OPS) {
      const covered = op === 'format' || plain.includes(op) || comparisons.includes(op);
      expect(covered, op).toBe(true);
      if (plain.includes(op))
        expect(DEFAULT_MESSAGES[op as keyof typeof DEFAULT_MESSAGES], op).toBeTypeOf('string');
    }
    for (const op of comparisons) {
      for (const table of [DEFAULT_MESSAGES.number, DEFAULT_MESSAGES.date, DEFAULT_MESSAGES.age]) {
        expect(table[op as keyof typeof table], op).toBeTypeOf('string');
      }
    }
    for (const format of FORMATS) {
      expect(DEFAULT_MESSAGES.format[format], format).toBeTypeOf('string');
      expect(FORMAT_NAMES[format], format).toBeTypeOf('string');
    }
  });

  it.each([
    [number, { op: 'greaterThan', value: 0 }, 'Age must be greater than 0'],
    [number, { op: 'greaterOrEqual', value: 18 }, 'Age must be at least 18'],
    [number, { op: 'lessThan', value: 10 }, 'Age must be less than 10'],
    [number, { op: 'lessOrEqual', value: 120 }, 'Age must be at most 120'],
    [number, { op: 'between', value: [1, 10] }, 'Age must be between 1 and 10'],
    [date, { op: 'greaterThan', value: '2026-01-15' }, 'Start must be after 1/15/2026'],
    [date, { op: 'greaterOrEqual', value: '2026-01-15' }, 'Start must be on or after 1/15/2026'],
    [date, { op: 'lessThan', value: '2026-01-15' }, 'Start must be before 1/15/2026'],
    [date, { op: 'lessOrEqual', value: '2026-01-15' }, 'Start must be on or before 1/15/2026'],
    [
      date,
      { op: 'between', value: ['2026-01-01', 'today'] },
      'Start must be between 1/1/2026 and today',
    ],
    [date, { read: 'age', op: 'greaterThan', value: 17 }, 'Start: the age must be over 17'],
    [date, { read: 'age', op: 'greaterOrEqual', value: 18 }, 'Start: the age must be at least 18'],
    [date, { read: 'age', op: 'lessThan', value: 65 }, 'Start: the age must be under 65'],
    [date, { read: 'age', op: 'lessOrEqual', value: 65 }, 'Start: the age must be at most 65'],
    [
      date,
      { read: 'age', op: 'between', value: [18, 65] },
      'Start: the age must be between 18 and 65',
    ],
    [date, { op: 'greaterThan', value: 'today' }, 'Start must be a future date'],
    [date, { op: 'greaterOrEqual', value: 'today' }, 'Start cannot be a past date'],
    [date, { op: 'lessThan', value: 'today' }, 'Start must be a past date'],
    [date, { op: 'lessOrEqual', value: 'today' }, 'Start cannot be a future date'],
    [checkbox, { op: 'equals', value: true }, 'Newsletter must be checked'],
    [checkbox, { op: 'equals', value: false }, 'Newsletter must be unchecked'],
    [checkbox, { op: 'notEquals', value: true }, 'Newsletter must be unchecked'],
    [checkbox, { op: 'notEquals', value: false }, 'Newsletter must be checked'],
    [text, { op: 'equals', value: 'yes' }, 'Username must be "yes"'],
    [text, { op: 'notEquals', value: 'admin' }, 'Username cannot be "admin"'],
    [select, { op: 'notEquals', value: 'p1' }, 'Plan cannot be Basic'],
    [select, { op: 'in', value: ['p1', 'p2'] }, 'Plan must be one of: Basic, Pro'],
    [text, { op: 'notIn', value: ['root', 'admin'] }, 'Username cannot be: "root", "admin"'],
    [text, { op: 'minLength', value: 3 }, 'Username must have at least 3 characters'],
    [text, { op: 'maxLength', value: 1 }, 'Username must have at most 1 character'],
    [text, { op: 'exactLength', value: 11 }, 'Username must have exactly 11 characters'],
    [number, { op: 'integer' }, 'Age must be a whole number'],
    [number, { op: 'maxDecimals', value: 2 }, 'Age can have at most 2 decimal places'],
    [number, { op: 'maxDecimals', value: 1 }, 'Age can have at most 1 decimal place'],
    [number, { op: 'multipleOf', value: 0.5 }, 'Age must be a multiple of 0.5'],
    [checkbox, { op: 'accepted' }, 'You must accept Newsletter'],
    [text, { op: 'format', value: 'email' }, 'Username is not a valid email address'],
    [
      text,
      { op: 'format', value: 'phone' },
      'Username must be a phone number starting with + and the country code',
    ],
    [
      text,
      { op: 'format', value: 'url' },
      'Username is not a valid web address starting with http:// or https://',
    ],
    [text, { op: 'format', value: 'letters' }, 'Username can only contain letters and spaces'],
    [text, { op: 'format', value: 'digits' }, 'Username can only contain digits'],
    [text, { op: 'format', value: 'cpf' }, 'Username is not a valid CPF'],
    [text, { op: 'format', value: 'cnpj' }, 'Username is not a valid CNPJ'],
    [text, { op: 'format', value: 'cep' }, 'Username is not a valid CEP'],
  ] as [MessageField, OperatorRule, string][])('%#: %s', (field, rule, expected) => {
    expect(message(field, rule)).toBe(expected);
  });
});

describe('message variables (4.2)', () => {
  it('formats dates and numbers for the locale', () => {
    expect(message(date, { op: 'greaterOrEqual', value: '2026-01-15' }, 'pt-BR')).toBe(
      'Start must be on or after 15/01/2026',
    );
    expect(
      message({ kind: 'number', label: 'Revenue' }, { op: 'lessOrEqual', value: 100000 }),
    ).toBe('Revenue must be at most 100,000');
    expect(
      message({ kind: 'number', label: 'Revenue' }, { op: 'lessOrEqual', value: 100000 }, 'pt-BR'),
    ).toBe('Revenue must be at most 100.000');
  });

  it('writes formats by their display name in a custom message', () => {
    const formatter = new ValueFormatter('en-US');
    expect(
      interpolate(
        '{label} must be a {value}',
        'Doc',
        formatter.ruleValue(text, { op: 'format', value: 'cpf' }),
      ),
    ).toBe('Doc must be a CPF');
  });

  it('replaces both variables in a custom message', () => {
    expect(interpolate('{label}: up to {value} characters', 'Nickname', '10')).toBe(
      'Nickname: up to 10 characters',
    );
  });

  it('does not expand a variable that comes from the label', () => {
    expect(interpolate('{label} must be at least {value}', 'Price {value}', '5')).toBe(
      'Price {value} must be at least 5',
    );
  });

  it('keeps markup in a label as text', () => {
    expect(message({ kind: 'text', label: '<b>Name</b>' }, { op: 'minLength', value: 2 })).toBe(
      '<b>Name</b> must have at least 2 characters',
    );
  });
});

describe('messages on a form (4.3)', () => {
  it('uses the custom message', () => {
    const form = compile(
      withRules('number', [
        { op: 'greaterOrEqual', value: 18, message: 'The legal guardian must be 18 or older' },
      ]),
    );
    expect(form.set('f', 16).messages('f')).toEqual(['The legal guardian must be 18 or older']);
  });

  it('uses the default message otherwise', () => {
    const form = compile(
      withRules('number', [{ op: 'greaterOrEqual', value: 18 }], { label: 'Age' }),
    );
    expect(form.set('f', 16).messages('f')).toEqual(['Age must be at least 18']);
  });

  it('replaces variables in a custom message', () => {
    const form = compile(
      withRules(
        'text',
        [{ op: 'maxLength', value: 10, message: '{label}: up to {value} characters' }],
        {
          label: 'Nickname',
        },
      ),
    );
    expect(form.set('f', 'abcdefghijk').messages('f')).toEqual(['Nickname: up to 10 characters']);
  });

  it('formats dates with the locale option', () => {
    const form = compile(
      withRules('date', [{ op: 'greaterOrEqual', value: '2026-01-15' }], { label: 'Start' }),
      {
        locale: 'pt-BR',
      },
    );
    expect(form.set('f', '2026-01-01').messages('f')).toEqual([
      'Start must be on or after 15/01/2026',
    ]);
  });
});
