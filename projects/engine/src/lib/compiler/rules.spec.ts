import type { ValueKind } from '../definition/operators';
import { holds, type Comparison } from './rules/compare';
import { isCnpj, isCpf } from './rules/check-digits';
import { ageOn } from './rules/dates';
import { matchesFormat } from './rules/formats';
import { decimalPlaces, isMultipleOf } from './rules/precision';
import { isEmptyValue } from './values';

const TODAY = '2026-12-27';

/** [accepted values, rejected values] for a comparison on a field kind. */
function expectRule(
  kind: ValueKind,
  comparison: Comparison,
  accepted: readonly unknown[],
  rejected: readonly unknown[],
  today = TODAY,
): void {
  for (const value of accepted)
    expect(holds(kind, comparison, value, today), `${String(value)} accepted`).toBe(true);
  for (const value of rejected)
    expect(holds(kind, comparison, value, today), `${String(value)} rejected`).toBe(false);
}

describe('comparison and range (3.1)', () => {
  it('number limits', () => {
    expectRule('number', { op: 'greaterOrEqual', value: 18 }, [18, 40], [17]);
    expectRule('number', { op: 'greaterThan', value: 0 }, [0.5], [0]);
    expectRule('number', { op: 'lessThan', value: 10 }, [9.99], [10]);
    expectRule('number', { op: 'lessOrEqual', value: 120 }, [120, 100], [130]);
  });

  it('between is inclusive', () => {
    expectRule('number', { op: 'between', value: [1, 10] }, [1, 10, 5], [0, 11]);
  });

  it('dates compare as calendar days', () => {
    expectRule('date', { op: 'greaterThan', value: '2026-01-31' }, ['2026-02-01'], ['2026-01-31']);
    expectRule(
      'date',
      { op: 'greaterOrEqual', value: '2026-01-15' },
      ['2026-01-15'],
      ['2026-01-14'],
    );
    expectRule('date', { op: 'lessThan', value: '2026-03-01' }, ['2026-02-28'], ['2026-03-01']);
  });

  it('no future date with today', () => {
    expectRule(
      'date',
      { op: 'lessOrEqual', value: 'today' },
      ['2026-12-27', '2000-01-01'],
      ['2026-12-28'],
    );
  });

  it('a range ending today', () => {
    expectRule(
      'date',
      { op: 'between', value: ['2026-01-01', 'today'] },
      ['2026-06-15'],
      ['2025-12-31', '2026-12-28'],
    );
  });

  it('today follows the supplied date', () => {
    expectRule(
      'date',
      { op: 'lessOrEqual', value: 'today' },
      ['2029-12-31'],
      ['2030-01-02'],
      '2030-01-01',
    );
  });

  it('dates are equal on the same day, and today is the supplied date', () => {
    expectRule('date', { op: 'equals', value: 'today' }, ['2026-12-27'], ['2026-12-26']);
    expectRule('date', { op: 'notEquals', value: '2026-01-01' }, ['2026-01-02'], ['2026-01-01']);
  });
});

describe('equality and lists (3.2)', () => {
  it('equality on a checkbox', () => {
    expectRule('checkbox', { op: 'equals', value: true }, [true], [false]);
  });

  it('text is exact and case-sensitive', () => {
    expectRule('text', { op: 'notEquals', value: 'admin' }, ['Admin'], ['admin']);
    expectRule('text', { op: 'equals', value: 'yes' }, ['yes'], ['Yes']);
  });

  it('number equality', () => {
    expectRule('number', { op: 'equals', value: 7 }, [7], [7.5]);
  });

  it('allowed and forbidden lists', () => {
    expectRule('select', { op: 'in', value: ['a', 'b'] }, ['a'], ['c']);
    expectRule('number', { op: 'notIn', value: [13, 666] }, [7], [13]);
    expectRule('text', { op: 'in', value: ['x', 'y'] }, ['y'], ['z']);
  });
});

describe('length (3.3)', () => {
  it('counts characters, not UTF-16 units', () => {
    expectRule('text', { op: 'minLength', value: 3 }, ['Ana'], ['Al']);
    expectRule('text', { op: 'maxLength', value: 5 }, ['Maria'], ['Marina']);
    expectRule('text', { op: 'exactLength', value: 4 }, ['João', 'ab😀d'], ['Joã']);
  });
});

describe('formats (3.4)', () => {
  const formats: [Parameters<typeof matchesFormat>[0], string[], string[]][] = [
    [
      'email',
      ['ana@example.com', 'a.b+c@mail.example.org'],
      ['ana@example', 'ana @example.com', 'a@@b.com', '@example.com', 'ana@.com'],
    ],
    [
      'phone',
      ['+55 11 91234-5678', '+55 (11) 91234-5678', '+1 415-555-0100', '+5511912345678'],
      ['91234-5678', '(11) 91234-5678', '+0 123 4567', '+55 1234567890123456', '+1234567'],
    ],
    [
      'url',
      ['https://example.com/a', 'http://example.com', 'https://example.com'],
      ['ftp://example.com', 'example.com', 'https://', 'https://exa mple.com'],
    ],
    ['letters', ['Ana Luíza', 'Ana', 'Zoë'], ['Ana2', 'Ana-Luíza', ' ']],
    ['digits', ['0123'], ['12a', '1.5', '١٢']],
    ['cep', ['01310-100', '01310100'], ['0131-0100', '01310-10', '01310_100']],
  ];

  it.each(formats)('%s', (format, accepted, rejected) => {
    for (const value of accepted)
      expect(matchesFormat(format, value), `${value} accepted`).toBe(true);
    for (const value of rejected)
      expect(matchesFormat(format, value), `${value} rejected`).toBe(false);
  });

  it('applies through the format operator', () => {
    expectRule('text', { op: 'format', value: 'email' }, ['ana@example.com'], ['ana@example']);
  });
});

describe('CPF and CNPJ (3.5)', () => {
  it('CPF check digits, masked and bare', () => {
    expect(isCpf('529.982.247-25')).toBe(true);
    expect(isCpf('52998224725')).toBe(true);
    expect(isCpf('529.982.247-24')).toBe(false);
    expect(isCpf('529.982.247-15')).toBe(false);
    expect(isCpf('529982247-25')).toBe(false);
    expect(isCpf('111.111.111-11')).toBe(false);
  });

  it('numeric CNPJ', () => {
    expect(isCnpj('11.222.333/0001-81')).toBe(true);
    expect(isCnpj('11222333000181')).toBe(true);
    expect(isCnpj('11.222.333/0001-80')).toBe(false);
    expect(isCnpj('00.000.000/0000-00')).toBe(false);
  });

  it('alphanumeric CNPJ', () => {
    expect(isCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(isCnpj('12ABC34501DE35')).toBe(true);
    expect(isCnpj('12.ABC.345/01DE-34')).toBe(false);
    expect(isCnpj('12.abc.345/01de-35')).toBe(false);
    expect(isCnpj('12.ABC.345/01DE-3A')).toBe(false);
  });
});

describe('precision (3.6)', () => {
  it('whole numbers', () => {
    expectRule('number', { op: 'integer' }, [3, -2, 0], [3.5]);
  });

  it('decimal places', () => {
    expectRule('number', { op: 'maxDecimals', value: 2 }, [1.25, 1, 1.2], [1.255]);
    expect(decimalPlaces(1e-7)).toBe(7);
    expectRule('number', { op: 'maxDecimals', value: 6 }, [0.000001], [1e-7]);
  });

  it('exact decimal steps', () => {
    expectRule('number', { op: 'multipleOf', value: 0.1 }, [0.3, 0.7, 1], [0.35]);
    expectRule('number', { op: 'multipleOf', value: 5 }, [15, 0, -10], [12]);
    expect(isMultipleOf(1e20, 1e10)).toBe(true);
  });
});

describe('acceptance and age (3.7)', () => {
  it('accepted means checked', () => {
    expectRule('checkbox', { op: 'accepted' }, [true], [false]);
  });

  it('eighteen today', () => {
    expectRule(
      'date',
      { read: 'age', op: 'greaterOrEqual', value: 18 },
      ['2008-12-27', '1990-01-01'],
      ['2008-12-28'],
    );
  });

  it('age between', () => {
    expectRule(
      'date',
      { read: 'age', op: 'between', value: [18, 65] },
      ['2000-01-01'],
      ['1950-01-01', '2010-01-01'],
    );
  });

  it('born on 29 February turns older on 1 March in a non-leap year', () => {
    const rule: Comparison = { read: 'age', op: 'greaterOrEqual', value: 18 };
    expect(holds('date', rule, '2008-02-29', '2026-02-28')).toBe(false);
    expect(holds('date', rule, '2008-02-29', '2026-03-01')).toBe(true);
    expect(ageOn('2008-02-29', '2028-02-29')).toBe(20);
    expect(ageOn('2008-02-29', '2028-02-28')).toBe(19);
  });
});

describe('empty values (3.8)', () => {
  it.each([
    ['text', ''],
    ['text', '   '],
    ['number', null],
    ['select', null],
    ['date', ''],
    ['date', '2026-02-30'],
    ['date', '27/12/2026'],
  ] as const)('%s %j is empty', (kind, value) => {
    expect(isEmptyValue(kind, value)).toBe(true);
  });

  it.each([
    ['text', ' a '],
    ['number', 0],
    ['select', 0],
    ['select', ''],
    ['checkbox', false],
    ['date', '2026-12-27'],
  ] as const)('%s %j is a value', (kind, value) => {
    expect(isEmptyValue(kind, value)).toBe(false);
  });
});
