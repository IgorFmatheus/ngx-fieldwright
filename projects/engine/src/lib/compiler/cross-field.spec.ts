import { compile } from './testing/compile';

const definition = (...fields: unknown[]) => ({ schemaVersion: 1, id: 'test', fields });

/** startDate and endDate, with the given rule on endDate and extras on startDate. */
const dates = (rule: Record<string, unknown>, start: Record<string, unknown> = {}) =>
  definition(
    { kind: 'checkbox', name: 'showStart', label: 'Show start' },
    { kind: 'date', name: 'startDate', label: 'Start date', ...start },
    { kind: 'date', name: 'endDate', label: 'End date', rules: [rule] },
  );
const after = { op: 'greaterThan', valueFrom: 'startDate' };

describe('cross-field comparison (1.1 to 1.4)', () => {
  it('end date before, on and after the start date', () => {
    const form = compile(dates(after)).set('startDate', '2026-01-15');
    expect(form.set('endDate', '2026-01-10').messages('endDate')).toEqual([
      'End date must be after Start date',
    ]);
    expect(form.messages('startDate')).toEqual([]);
    expect(form.set('endDate', '2026-01-15').messages('endDate')).toHaveLength(1);
    expect(form.set('endDate', '2026-01-16').messages('endDate')).toEqual([]);
  });

  it('numbers', () => {
    const form = compile(
      definition(
        { kind: 'number', name: 'minimum', label: 'Minimum' },
        {
          kind: 'number',
          name: 'maximum',
          label: 'Maximum',
          rules: [{ op: 'greaterOrEqual', valueFrom: 'minimum' }],
        },
      ),
    ).set('minimum', 10);
    expect(form.set('maximum', 5).messages('maximum')).toEqual([
      'Maximum must be at least Minimum',
    ]);
    expect(form.set('maximum', 10).messages('maximum')).toEqual([]);
  });

  it('equals and notEquals', () => {
    const form = compile(
      definition(
        { kind: 'text', name: 'email', label: 'Email' },
        {
          kind: 'text',
          name: 'confirmEmail',
          label: 'Confirm email',
          rules: [{ op: 'equals', valueFrom: 'email' }],
        },
        { kind: 'text', name: 'currentPassword', label: 'Current password' },
        {
          kind: 'text',
          name: 'newPassword',
          label: 'New password',
          rules: [{ op: 'notEquals', valueFrom: 'currentPassword' }],
        },
      ),
    )
      .set('email', 'ana@example.com')
      .set('confirmEmail', 'ana@example.org')
      .set('currentPassword', 'secret1')
      .set('newPassword', 'secret1');
    expect(form.messages('confirmEmail')).toEqual(['Confirm email must match Email']);
    expect(form.messages('newPassword')).toEqual([
      'New password must differ from Current password',
    ]);
    expect(form.set('confirmEmail', 'ana@example.com').messages('confirmEmail')).toEqual([]);
    expect(form.set('newPassword', 'secret2').messages('newPassword')).toEqual([]);
  });

  it('follows both fields', () => {
    const form = compile(dates(after)).set('startDate', '2026-01-15').set('endDate', '2026-01-10');
    expect(form.messages('endDate')).toHaveLength(1);
    expect(form.set('startDate', '2026-01-01').messages('endDate')).toEqual([]);
    expect(form.set('startDate', '2026-02-01').messages('endDate')).toHaveLength(1);
    expect(form.messages('startDate')).toEqual([]);
  });

  it('no limit, no error: the other field is empty or hidden', () => {
    const form = compile(
      dates(after, { visibleWhen: { field: 'showStart', op: 'equals', value: true } }),
    )
      .set('showStart', true)
      .set('endDate', '2026-01-10');
    expect(form.messages('endDate')).toEqual([]); // startDate empty
    expect(form.set('startDate', '2026-01-15').messages('endDate')).toHaveLength(1);
    expect(form.set('showStart', false).messages('endDate')).toEqual([]); // startDate hidden
  });

  it('a dotted reference into a group', () => {
    const form = compile(
      definition(
        {
          kind: 'group',
          name: 'contract',
          label: 'Contract',
          fields: [{ kind: 'date', name: 'endDate', label: 'Contract end' }],
        },
        {
          kind: 'date',
          name: 'lastPayment',
          label: 'Last payment',
          rules: [{ op: 'lessOrEqual', valueFrom: 'contract.endDate' }],
        },
      ),
    ).set('contract.endDate', '2026-06-30');
    expect(form.set('lastPayment', '2026-07-01').messages('lastPayment')).toEqual([
      'Last payment must be on or before Contract end',
    ]);
    expect(form.set('lastPayment', '2026-06-30').messages('lastPayment')).toEqual([]);
  });

  it('when still applies', () => {
    const form = compile(
      dates({ ...after, when: { field: 'showStart', op: 'equals', value: true } }),
    )
      .set('startDate', '2026-01-15')
      .set('endDate', '2026-01-10');
    expect(form.messages('endDate')).toEqual([]);
    expect(form.set('showStart', true).messages('endDate')).toHaveLength(1);
  });
});

describe('cross-field messages (2.1)', () => {
  it('a custom message reads the other label', () => {
    const form = compile(dates({ ...after, message: 'Pick a date after {value}' }))
      .set('startDate', '2026-01-15')
      .set('endDate', '2026-01-10');
    expect(form.messages('endDate')).toEqual(['Pick a date after Start date']);
  });
});
