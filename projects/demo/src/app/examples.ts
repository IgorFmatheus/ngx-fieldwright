/** Example definitions the demo can load into the editor. */
export interface Example {
  readonly id: string;
  readonly title: string;
  readonly definition: unknown;
}

const allKinds = {
  schemaVersion: 1,
  id: 'all-kinds',
  title: 'All kinds',
  fields: [
    {
      kind: 'text',
      name: 'name',
      label: 'Full name',
      hint: 'As on your ID',
      required: true,
      rules: [{ op: 'minLength', value: 3 }],
    },
    {
      kind: 'number',
      name: 'age',
      label: 'Age',
      rules: [{ op: 'integer' }, { op: 'between', value: [0, 120] }],
    },
    {
      kind: 'select',
      name: 'plan',
      label: 'Plan',
      required: true,
      options: [
        { value: 'basic', label: 'Basic' },
        { value: 'pro', label: 'Pro' },
      ],
    },
    { kind: 'date', name: 'start', label: 'Start date', required: true },
    {
      kind: 'date',
      name: 'end',
      label: 'End date',
      rules: [{ op: 'greaterThan', valueFrom: 'start' }],
    },
    {
      kind: 'group',
      name: 'address',
      label: 'Address',
      fields: [
        {
          kind: 'text',
          name: 'cep',
          label: 'CEP',
          hint: '8 digits, with or without the dash',
          rules: [{ op: 'format', value: 'cep' }],
        },
        { kind: 'text', name: 'city', label: 'City' },
      ],
    },
    {
      kind: 'checkbox',
      name: 'terms',
      label: 'I accept the terms',
      rules: [{ op: 'accepted', message: 'Accept the terms to continue' }],
    },
  ],
};

const customerSignup = {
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
      name: 'cpf',
      label: 'CPF',
      required: true,
      rules: [{ op: 'format', value: 'cpf' }],
      visibleWhen: { field: 'personType', op: 'equals', value: 'person' },
    },
    {
      kind: 'group',
      name: 'company',
      label: 'Company',
      visibleWhen: { field: 'personType', op: 'equals', value: 'company' },
      fields: [
        {
          kind: 'text',
          name: 'companyName',
          label: 'Company name',
          required: true,
          rules: [{ op: 'maxLength', value: 120, message: 'Use up to 120 characters' }],
        },
        {
          kind: 'text',
          name: 'cnpj',
          label: 'CNPJ',
          required: true,
          rules: [{ op: 'format', value: 'cnpj' }],
        },
      ],
    },
    {
      kind: 'text',
      name: 'email',
      label: 'Email',
      required: true,
      rules: [{ op: 'format', value: 'email' }],
    },
    {
      kind: 'text',
      name: 'confirmEmail',
      label: 'Confirm email',
      required: true,
      rules: [{ op: 'equals', valueFrom: 'email' }],
    },
  ],
};

const stateTaxId = {
  schemaVersion: 1,
  id: 'state-tax-id',
  title: 'State tax ID',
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
      visibleWhen: { field: 'contractType', op: 'equals', value: 'fixedTerm' },
    },
    {
      kind: 'text',
      name: 'taxId',
      label: 'State tax ID',
      hint: 'Required for companies with revenue over 100,000 or a fixed-term contract',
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

export const EXAMPLES: readonly Example[] = [
  { id: 'all-kinds', title: 'All kinds', definition: allKinds },
  { id: 'customer-signup', title: 'Customer signup', definition: customerSignup },
  { id: 'state-tax-id', title: 'State tax ID', definition: stateTaxId },
];
