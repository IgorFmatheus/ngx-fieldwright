import { buildFieldIndex } from '../definition/references';
import type { Condition } from '../definition/schema/condition.schema';
import { stateTaxId } from '../definition/testing/fixtures';
import { compileCondition, evaluateCondition, staticFieldStates } from './conditions';
import { definitionOf } from './testing/compile';

const definition = definitionOf({
  ...stateTaxId,
  fields: [
    ...stateTaxId.fields,
    { kind: 'checkbox', name: 'agree', label: 'Agree', required: true },
    {
      kind: 'group',
      name: 'g',
      label: 'Group',
      fields: [{ kind: 'text', name: 'inner', label: 'Inner' }],
    },
  ],
});
const { index } = buildFieldIndex(definition);
const states = staticFieldStates(index);

/** Evaluates a condition from the root scope against these values. */
function evaluate(condition: Condition, values: Record<string, unknown>): boolean {
  return evaluateCondition(compileCondition(condition, index, index.root), {
    valueOf: (path) => values[path],
    states,
    today: '2026-12-27',
  });
}

describe('condition evaluation (5.1)', () => {
  const company = { field: 'personType', op: 'equals', value: 'company' } as const;

  it('a comparison holds or not', () => {
    expect(evaluate(company, { personType: 'company' })).toBe(true);
    expect(evaluate(company, { personType: 'person' })).toBe(false);
  });

  it('an empty field never satisfies a comparison, even notEquals and notIn', () => {
    expect(
      evaluate({ field: 'personType', op: 'notEquals', value: 'company' }, { personType: null }),
    ).toBe(false);
    expect(evaluate({ field: 'revenue', op: 'notIn', value: [1, 2] }, { revenue: null })).toBe(
      false,
    );
    expect(
      evaluate({ field: 'contractEnd', op: 'lessOrEqual', value: 'today' }, { contractEnd: '' }),
    ).toBe(false);
  });

  it('composites combine with AND and OR, nested', () => {
    const condition: Condition = {
      all: [
        company,
        {
          any: [
            { field: 'revenue', op: 'greaterThan', value: 100000 },
            { field: 'contractType', op: 'equals', value: 'fixedTerm' },
          ],
        },
      ],
    };
    // The test table from docs/validation-rules.md, with the contract rule as a value comparison.
    expect(
      evaluate(condition, { personType: 'person', revenue: 900000, contractType: 'openEnded' }),
    ).toBe(false);
    expect(
      evaluate(condition, { personType: 'company', revenue: 10000, contractType: 'openEnded' }),
    ).toBe(false);
    expect(
      evaluate(condition, { personType: 'company', revenue: 200000, contractType: 'openEnded' }),
    ).toBe(true);
    expect(
      evaluate(condition, { personType: 'company', revenue: 10000, contractType: 'fixedTerm' }),
    ).toBe(true);
    expect(
      evaluate(condition, { personType: 'person', revenue: null, contractType: 'fixedTerm' }),
    ).toBe(false);
  });

  it('uses today and readings like value rules', () => {
    expect(
      evaluate(
        { field: 'contractEnd', op: 'lessOrEqual', value: 'today' },
        { contractEnd: '2026-12-27' },
      ),
    ).toBe(true);
    expect(
      evaluate(
        { field: 'contractEnd', op: 'lessOrEqual', value: 'today' },
        { contractEnd: '2026-12-28' },
      ),
    ).toBe(false);
  });

  it('stand-in states: every field is visible, required follows the static required', () => {
    expect(evaluate({ field: 'g', is: 'visible' }, {})).toBe(true);
    expect(evaluate({ field: 'agree', is: 'required' }, {})).toBe(true);
    expect(evaluate({ field: 'revenue', is: 'required' }, {})).toBe(false);
    // requiredWhen is not evaluated yet: contractEnd only has requiredWhen.
    expect(evaluate({ field: 'contractEnd', is: 'required' }, {})).toBe(false);
  });

  it('resolves dotted references from the root', () => {
    expect(evaluate({ field: 'g.inner', op: 'equals', value: 'x' }, { 'g.inner': 'x' })).toBe(true);
  });
});
