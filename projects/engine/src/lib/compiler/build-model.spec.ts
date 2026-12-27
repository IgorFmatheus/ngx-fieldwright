import { customerSignup } from '../definition/testing/fixtures';
import { buildModel } from './build-model';
import { compile, definitionOf } from './testing/compile';

describe('buildModel', () => {
  it('starts every value field empty for its kind', () => {
    const definition = definitionOf({
      schemaVersion: 1,
      id: 'kinds',
      fields: [
        { kind: 'text', name: 'text', label: 'Text' },
        { kind: 'number', name: 'number', label: 'Number' },
        { kind: 'select', name: 'select', label: 'Select', options: [{ value: 'a', label: 'A' }] },
        { kind: 'checkbox', name: 'checkbox', label: 'Checkbox' },
        { kind: 'date', name: 'date', label: 'Date' },
      ],
    });
    expect(buildModel(definition)).toEqual({
      text: '',
      number: null,
      select: null,
      checkbox: false,
      date: '',
    });
  });

  it('nests groups, two levels deep', () => {
    const definition = definitionOf({
      schemaVersion: 1,
      id: 'groups',
      fields: [
        { kind: 'text', name: 'name', label: 'Name' },
        {
          kind: 'group',
          name: 'address',
          label: 'Address',
          fields: [
            { kind: 'text', name: 'cep', label: 'CEP' },
            {
              kind: 'group',
              name: 'geo',
              label: 'Geo',
              fields: [{ kind: 'number', name: 'lat', label: 'Latitude' }],
            },
          ],
        },
      ],
    });
    expect(buildModel(definition)).toEqual({
      name: '',
      address: { cep: '', geo: { lat: null } },
    });
  });

  it('builds a form for the documented example (smoke test)', () => {
    const form = compile(customerSignup);
    expect(form.model()).toEqual({ personType: null, companyName: '' });
    expect(
      form.set('personType', 'company').set('companyName', 'x'.repeat(121)).messages('companyName'),
    ).toEqual(['Use up to 120 characters']);
  });
});
