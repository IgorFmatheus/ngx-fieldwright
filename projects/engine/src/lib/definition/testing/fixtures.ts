/**
 * Definitions used across the definition tests. The first three mirror the examples in
 * docs/definition-contract.md and docs/validation-rules.md.
 */

/** `docs/definition-contract.md` and the README. */
export const customerSignup = {
  schemaVersion: 1,
  id: 'customer-signup',
  title: 'Customer signup',
  fields: [
    {
      kind: 'select',
      name: 'personType',
      label: 'Customer type',
      required: true,
      options: [
        { value: 'person', label: 'Individual' },
        { value: 'company', label: 'Company' },
      ],
    },
    {
      kind: 'text',
      name: 'companyName',
      label: 'Company name',
      required: true,
      rules: [{ op: 'maxLength', value: 120, message: 'Use up to 120 characters' }],
      visibleWhen: { field: 'personType', op: 'equals', value: 'company' },
    },
  ],
};

/** The state tax ID composite rule from `docs/validation-rules.md`, with the fields it reads. */
export const stateTaxId = {
  schemaVersion: 1,
  id: 'state-tax-id',
  fields: [
    {
      kind: 'select',
      name: 'personType',
      label: 'Customer type',
      options: [
        { value: 'person', label: 'Individual' },
        { value: 'company', label: 'Company' },
      ],
    },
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
      kind: 'date',
      name: 'contractEnd',
      label: 'Contract end date',
      requiredWhen: { field: 'contractType', op: 'equals', value: 'fixedTerm' },
    },
    {
      kind: 'text',
      name: 'taxId',
      label: 'State tax ID',
      requiredWhen: {
        all: [
          { field: 'personType', op: 'equals', value: 'company' },
          {
            any: [
              { field: 'revenue', op: 'greaterThan', value: 100000 },
              { field: 'contractEnd', is: 'required' },
            ],
          },
        ],
      },
    },
  ],
};

/** The legal guardian example from `docs/validation-rules.md`. */
export const legalGuardian = {
  schemaVersion: 1,
  id: 'legal-guardian',
  fields: [
    {
      kind: 'number',
      name: 'legalGuardianAge',
      label: "Legal guardian's age",
      required: true,
      requiredMessage: "Enter the legal guardian's age",
      rules: [
        {
          op: 'greaterOrEqual',
          value: 18,
          message: 'The legal guardian must be 18 or older',
        },
        { op: 'lessOrEqual', value: 120 },
      ],
    },
  ],
};

/** A definition with the given fields. */
export const definitionWith = (...fields: unknown[]) => ({ schemaVersion: 1, id: 'test', fields });

/** A text field with extra properties. */
export const text = (name: string, extra: Record<string, unknown> = {}) => ({
  kind: 'text',
  name,
  label: name,
  ...extra,
});

/** A field of any kind with extra properties. */
export const field = (kind: string, name: string, extra: Record<string, unknown> = {}) => ({
  kind,
  name,
  label: name,
  ...(kind === 'select' && !('options' in extra)
    ? {
        options: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ],
      }
    : {}),
  ...(kind === 'group' && !('fields' in extra) ? { fields: [text('inner')] } : {}),
  ...extra,
});

/** A definition with `count` text fields named f1..fN. */
export const manyFields = (count: number) =>
  definitionWith(...Array.from({ length: count }, (_, i) => text(`f${i + 1}`)));
