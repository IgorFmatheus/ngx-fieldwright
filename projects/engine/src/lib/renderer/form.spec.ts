import { customerSignup, stateTaxId } from '../definition/testing/fixtures';
import { render } from './testing/render';

const definition = (...fields: unknown[]) => ({ schemaVersion: 1, id: 'test', fields });

const allKinds = definition(
  { kind: 'text', name: 'name', label: 'Name', hint: 'As printed on the card' },
  { kind: 'number', name: 'age', label: 'Age' },
  {
    kind: 'select',
    name: 'personType',
    label: 'Customer type',
    options: [
      { value: 'person', label: 'Individual' },
      { value: 'company', label: 'Company' },
    ],
  },
  { kind: 'checkbox', name: 'terms', label: 'Terms' },
  { kind: 'date', name: 'start', label: 'Start' },
  {
    kind: 'group',
    name: 'address',
    label: 'Address',
    fields: [{ kind: 'text', name: 'cep', label: 'CEP' }],
  },
);

describe('field kinds (2.1, 2.2, 2.3)', () => {
  it('renders the five kinds and the group in definition order', async () => {
    const form = await render(allKinds);
    const labels = [...form.root.querySelectorAll('mat-label, mat-checkbox label, legend')].map(
      (e) => e.textContent?.trim(),
    );
    expect(labels).toEqual(['Name', 'Age', 'Customer type', 'Terms', 'Start', 'Address', 'CEP']);
    expect(form.control('Age').type).toBe('number');
    expect(form.root.querySelector('fieldset legend')?.textContent).toBe('Address');
  });

  it('typing updates the model, and the model updates the control', async () => {
    const form = await render(allKinds);
    await form.type('Name', 'Ana');
    expect(form.compiled.model()['name']).toBe('Ana');
    await form.set('name', 'Bia');
    expect(form.control('Name').value).toBe('Bia');
    await form.type('CEP', '01310-100');
    expect(form.compiled.model()['address']).toEqual({ cep: '01310-100' });
  });

  it('a number cleared is null', async () => {
    const form = await render(allKinds);
    await form.type('Age', '42');
    expect(form.compiled.model()['age']).toBe(42);
    await form.type('Age', '');
    expect(form.compiled.model()['age']).toBeNull();
  });

  it('the select shows labels and stores values', async () => {
    const form = await render(allKinds);
    form.control<HTMLElement>('Customer type').click();
    await form.stable();
    const option = [...document.querySelectorAll('mat-option')].find(
      (o) => o.textContent?.trim() === 'Company',
    ) as HTMLElement;
    option.click();
    await form.stable();
    expect(form.compiled.model()['personType']).toBe('company');
    expect(form.control<HTMLElement>('Customer type').textContent).toContain('Company');
  });

  it('the checkbox toggles the model', async () => {
    const form = await render(allKinds);
    form.control('Terms').click();
    await form.stable();
    expect(form.compiled.model()['terms']).toBe(true);
  });

  it('the hint is part of the accessible description', async () => {
    const form = await render(allKinds);
    const hint = form.root.querySelector('mat-hint');
    expect(hint?.textContent).toBe('As printed on the card');
    expect(form.control('Name').getAttribute('aria-describedby')).toContain(hint?.id);
  });

  it('hidden fields are not rendered and come back with their value', async () => {
    const form = await render(customerSignup);
    expect(form.root.textContent).not.toContain('Company name');
    await form.set('personType', 'company');
    await form.type('Company name', 'ACME');
    await form.set('personType', 'person');
    expect(form.root.textContent).not.toContain('Company name');
    await form.set('personType', 'company');
    expect(form.control('Company name').value).toBe('ACME');
  });

  it('a hidden group is not rendered', async () => {
    const form = await render(
      definition(
        { kind: 'checkbox', name: 'more', label: 'More' },
        {
          kind: 'group',
          name: 'extra',
          label: 'Extra',
          visibleWhen: { field: 'more', op: 'equals', value: true },
          fields: [{ kind: 'text', name: 'note', label: 'Note' }],
        },
      ),
    );
    expect(form.root.querySelector('fieldset')).toBeNull();
    form.control('More').click();
    await form.stable();
    expect(form.root.querySelector('fieldset legend')?.textContent).toBe('Extra');
  });
});

describe('state display (3.1, 3.2)', () => {
  it('the required marker follows required()', async () => {
    const form = await render(stateTaxId);
    await form.set('contractType', 'fixedTerm');
    expect(form.control('Contract end date').getAttribute('aria-required')).toBe('true');
    await form.set('contractType', 'openEnded');
    expect(form.control('Contract end date').getAttribute('aria-required')).not.toBe('true');
  });

  it('no message before leaving the field; the message after, linked to the control', async () => {
    const form = await render(
      definition({
        kind: 'text',
        name: 'name',
        label: 'Name',
        rules: [{ op: 'minLength', value: 3 }],
      }),
    );
    await form.type('Name', 'A');
    expect(form.errors()).toEqual([]);
    await form.blur('Name');
    expect(form.errors()).toEqual(['Name must have at least 3 characters']);
    const error = form.root.querySelector('mat-error');
    expect(form.control('Name').getAttribute('aria-describedby')).toContain(error?.id);
  });

  it('several messages in definition order, shown as text', async () => {
    const form = await render(
      definition({
        kind: 'text',
        name: 'code',
        label: 'Code',
        rules: [
          { op: 'minLength', value: 5, message: '<b>bold</b>' },
          { op: 'format', value: 'digits' },
        ],
      }),
    );
    await form.type('Code', 'ab');
    await form.blur('Code');
    expect(form.errors()).toEqual(['<b>bold</b>', 'Code can only contain digits']);
    expect(form.root.querySelector('mat-error b')).toBeNull();
  });

  it('a required checkbox shows its error after blur, linked to it', async () => {
    const form = await render(
      definition({ kind: 'checkbox', name: 'terms', label: 'Terms', required: true }),
    );
    expect(form.errors()).toEqual([]);
    await form.blur('Terms');
    expect(form.errors()).toEqual(['Terms is required']);
    const errors = form.root.querySelector('.fw-errors');
    expect(form.control('Terms').getAttribute('aria-describedby')).toContain(errors?.id);
  });
});

describe('submission (4.1, 4.2)', () => {
  const four = definition(
    { kind: 'text', name: 'a', label: 'A' },
    { kind: 'text', name: 'b', label: 'B', required: true },
    { kind: 'text', name: 'c', label: 'C' },
    { kind: 'number', name: 'd', label: 'D', required: true },
  );

  it('an invalid submit emits nothing, shows the messages and focuses the first error', async () => {
    const form = await render(four);
    await form.submit();
    expect(form.emitted).toEqual([]);
    expect(form.errors()).toEqual(['B is required', 'D is required']);
    expect(document.activeElement).toBe(form.control('B'));
  });

  it('a valid submit emits the value once', async () => {
    const form = await render(four);
    await form.type('B', 'x');
    await form.type('D', '1');
    await form.submit();
    expect(form.emitted).toEqual([{ a: null, b: 'x', c: null, d: 1 }]);
  });

  it('a hidden invalid field does not block it', async () => {
    const form = await render(
      definition(
        { kind: 'checkbox', name: 'more', label: 'More' },
        {
          kind: 'text',
          name: 'note',
          label: 'Note',
          required: true,
          visibleWhen: { field: 'more', op: 'equals', value: true },
        },
      ),
    );
    await form.submit();
    expect(form.emitted).toHaveLength(1);
  });

  it('focus reaches a date field and a field inside a group', async () => {
    const form = await render(
      definition(
        { kind: 'date', name: 'start', label: 'Start', required: true },
        {
          kind: 'group',
          name: 'g',
          label: 'G',
          fields: [{ kind: 'text', name: 'inner', label: 'Inner', required: true }],
        },
      ),
    );
    await form.submit();
    expect(document.activeElement).toBe(form.control('Start'));
    await form.type('Start', '1/15/2026');
    await form.submit();
    expect(document.activeElement).toBe(form.control('Inner'));
  });

  it('emits the clean result: trimmed, null when empty, no hidden values', async () => {
    const form = await render(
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
          name: 'companyName',
          label: 'Company name',
          visibleWhen: { field: 'personType', op: 'equals', value: 'company' },
        },
        { kind: 'text', name: 'nick', label: 'Nick' },
        { kind: 'date', name: 'start', label: 'Start' },
      ),
    );
    await form.set('personType', 'company');
    await form.type('Company name', 'ACME');
    await form.set('personType', 'person');
    await form.type('Nick', '  Ana  ');
    await form.submit();
    expect(form.emitted).toEqual([{ personType: 'person', nick: 'Ana', start: null }]);
    expect(form.compiled.model()['companyName']).toBe('ACME');
  });
});
