import { expectIssues, expectValid, issuesOf } from './testing/expect-issues';
import { definitionWith, field, legalGuardian, stateTaxId, text } from './testing/fixtures';

describe('definition shape', () => {
  describe('root', () => {
    it('rejects an empty field list', () => {
      expectIssues(definitionWith(), ['invalid_shape@fields']);
    });

    it('rejects an empty id and title', () => {
      expectIssues({ ...definitionWith(text('a')), id: ' ', title: '' }, [
        'invalid_shape@id',
        'invalid_shape@title',
      ]);
    });

    it('rejects unknown root properties', () => {
      expectIssues({ ...definitionWith(text('a')), templates: {} }, ['unknown_property@templates']);
    });
  });

  describe('field kinds', () => {
    it.each(['text', 'number', 'select', 'checkbox', 'date'])('accepts a %s field', (kind) => {
      expectValid(definitionWith(field(kind, 'a', { hint: 'Help', sensitive: true })));
    });

    it('accepts a group with nested fields', () => {
      expectValid(definitionWith(field('group', 'address', { fields: [text('street')] })));
    });

    it('accepts groups nested in groups', () => {
      expectValid(
        definitionWith(
          field('group', 'a', { fields: [field('group', 'b', { fields: [text('c')] })] }),
        ),
      );
    });

    it('rejects an unknown kind with one issue at kind', () => {
      const [issue] = expectIssues(definitionWith(field('color', 'a')), [
        'invalid_shape@fields[0].kind',
      ]);
      expect(issue.message).toContain('"color"');
    });

    it('rejects a field without a label', () => {
      expectIssues(definitionWith({ kind: 'text', name: 'a' }), ['invalid_shape@fields[0].label']);
    });

    it('rejects a field without a kind', () => {
      expectIssues(definitionWith({ name: 'a', label: 'A' }), ['invalid_shape@fields[0].kind']);
    });

    it('rejects a blank label and hint', () => {
      expectIssues(definitionWith(text('a', { label: '  ', hint: '' })), [
        'invalid_shape@fields[0].label',
        'invalid_shape@fields[0].hint',
      ]);
    });

    it('rejects a group without fields', () => {
      expectIssues(definitionWith(field('group', 'g', { fields: [] })), [
        'invalid_shape@fields[0].fields',
      ]);
    });

    it('rejects required, rules and sensitive on a group', () => {
      expectIssues(
        definitionWith(field('group', 'g', { required: true, rules: [], sensitive: true })),
        [
          'unknown_property@fields[0].required',
          'unknown_property@fields[0].rules',
          'unknown_property@fields[0].sensitive',
        ],
      );
    });

    it('reports issues inside nested groups with their full path', () => {
      expectIssues(definitionWith(field('group', 'g', { fields: [{ kind: 'text', name: 'x' }] })), [
        'invalid_shape@fields[0].fields[0].label',
      ]);
    });
  });

  describe('select options', () => {
    it('accepts string and number option values', () => {
      expectValid(
        definitionWith(
          field('select', 's', {
            options: [
              { value: 'a', label: 'A' },
              { value: 2, label: 'Two' },
            ],
          }),
        ),
      );
    });

    it('rejects an empty option list', () => {
      expectIssues(definitionWith(field('select', 's', { options: [] })), [
        'invalid_shape@fields[0].options',
      ]);
    });

    it('rejects an option without a label', () => {
      expectIssues(definitionWith(field('select', 's', { options: [{ value: 'a' }] })), [
        'invalid_shape@fields[0].options[0].label',
      ]);
    });

    it('rejects a boolean option value', () => {
      expectIssues(
        definitionWith(field('select', 's', { options: [{ value: true, label: 'Yes' }] })),
        ['invalid_shape@fields[0].options[0].value'],
      );
    });
  });

  describe('field names', () => {
    it.each(['fullName', 'cpf_2', 'a'])('accepts %s', (name) => {
      expectValid(definitionWith(text(name)));
    });

    it.each(['full-name', '2cpf', '', '_x', 'a.b'])('rejects %j', (name) => {
      expectIssues(definitionWith(text(name, { label: 'Label' })), [
        'invalid_shape@fields[0].name',
      ]);
    });
  });

  describe('conditions', () => {
    it('accepts the state tax ID composite example', () => {
      expectValid(stateTaxId);
    });

    it('rejects a composite with one item at the composite list', () => {
      const [issue] = expectIssues(
        definitionWith(
          field('number', 'revenue'),
          text('taxId', {
            requiredWhen: { any: [{ field: 'revenue', op: 'greaterThan', value: 100000 }] },
          }),
        ),
        ['invalid_shape@fields[1].requiredWhen.any'],
      );
      expect(issue.message).toContain('at least two');
    });

    it('rejects an object mixing a comparison and a rule result', () => {
      expectIssues(
        definitionWith(
          text('a'),
          text('b', { visibleWhen: { field: 'a', op: 'equals', is: 'visible' } }),
        ),
        ['unknown_property@fields[1].visibleWhen.op'],
      );
    });

    it('rejects a comparison without op', () => {
      expectIssues(
        definitionWith(text('a'), text('b', { visibleWhen: { field: 'a', value: 'x' } })),
        ['invalid_shape@fields[1].visibleWhen.op'],
      );
    });

    it('rejects an unknown is value', () => {
      expectIssues(
        definitionWith(text('a'), text('b', { visibleWhen: { field: 'a', is: 'enabled' } })),
        ['invalid_shape@fields[1].visibleWhen.is'],
      );
    });

    it('rejects all and any in one object', () => {
      const both = {
        all: [
          { field: 'a', is: 'visible' },
          { field: 'a', is: 'visible' },
        ],
        any: [],
      };
      expectIssues(definitionWith(text('a'), text('b', { visibleWhen: both })), [
        'unknown_property@fields[1].visibleWhen.any',
      ]);
    });

    it('reports issues inside composites with their full path', () => {
      const nested = {
        all: [
          { field: 'a', is: 'visible' },
          {
            any: [
              { field: 'a', is: 'visible' },
              { field: 'a', op: 'equals', value: 'x', extra: 1 },
            ],
          },
        ],
      };
      expectIssues(definitionWith(text('a'), text('b', { visibleWhen: nested })), [
        'unknown_property@fields[1].visibleWhen.all[1].any[1].extra',
      ]);
    });
  });

  describe('value rules', () => {
    it('accepts the legal guardian example', () => {
      expectValid(legalGuardian);
    });

    it('accepts a named validator with a message and a condition', () => {
      expectValid(
        definitionWith(
          field('checkbox', 'foreigner'),
          text('cpf', {
            rules: [
              {
                validator: 'cpf',
                message: 'Invalid CPF',
                when: { field: 'foreigner', op: 'equals', value: false },
              },
            ],
          }),
        ),
      );
    });

    it('rejects integer with a value', () => {
      expectIssues(definitionWith(field('number', 'n', { rules: [{ op: 'integer', value: 1 }] })), [
        'unknown_property@fields[0].rules[0].value',
      ]);
    });

    it('rejects a rule with both value and valueFrom', () => {
      expectIssues(
        definitionWith(
          field('date', 'start'),
          field('date', 'end', {
            rules: [{ op: 'greaterThan', value: '2026-01-01', valueFrom: 'start' }],
          }),
        ),
        ['invalid_shape@fields[1].rules[0].value'],
      );
    });

    it('rejects a comparison rule with neither value nor valueFrom', () => {
      expectIssues(definitionWith(field('number', 'n', { rules: [{ op: 'greaterThan' }] })), [
        'invalid_shape@fields[0].rules[0].value',
      ]);
    });

    it('rejects an empty message', () => {
      expectIssues(
        definitionWith(field('number', 'n', { rules: [{ op: 'integer', message: '' }] })),
        ['invalid_shape@fields[0].rules[0].message'],
      );
    });

    it('rejects in without a list at value', () => {
      expectIssues(definitionWith(text('t', { rules: [{ op: 'in' }] })), [
        'invalid_shape@fields[0].rules[0].value',
      ]);
    });

    it('rejects an unknown operator naming the operator', () => {
      const [issue] = expectIssues(
        definitionWith(text('t', { rules: [{ op: 'startsWith', value: 'a' }] })),
        ['invalid_shape@fields[0].rules[0].op'],
      );
      expect(issue.message).toContain('"startsWith"');
    });

    it('rejects an unknown format', () => {
      expectIssues(definitionWith(text('t', { rules: [{ op: 'format', value: 'iban' }] })), [
        'invalid_shape@fields[0].rules[0].value',
      ]);
    });

    it('rejects an op next to a validator', () => {
      expectIssues(definitionWith(text('t', { rules: [{ op: 'integer', validator: 'cpf' }] })), [
        'unknown_property@fields[0].rules[0].validator',
      ]);
    });

    it('rejects a validator name that is not an identifier', () => {
      expectIssues(definitionWith(text('t', { rules: [{ validator: 'my validator()' }] })), [
        'invalid_shape@fields[0].rules[0].validator',
      ]);
    });
  });

  describe('unknown properties and regular expressions', () => {
    it.each(['placeholderHtml', 'lookup', 'copyFrom', 'source', 'templates'])(
      'rejects %s on a field at its own path',
      (property) => {
        const [issue] = expectIssues(definitionWith(text('a', { [property]: {} })), [
          `unknown_property@fields[0].${property}`,
        ]);
        expect(issue.message).toContain('not allowed');
      },
    );

    it('reports each unknown property separately', () => {
      expectIssues(definitionWith(text('a', { one: 1, two: 2 })), [
        'unknown_property@fields[0].one',
        'unknown_property@fields[0].two',
      ]);
    });

    it('rejects a pattern rule as a regular expression', () => {
      const [issue] = expectIssues(
        definitionWith(text('a', { rules: [{ op: 'pattern', value: '^(a+)+$' }] })),
        ['regex_not_allowed@fields[0].rules[0].op'],
      );
      expect(issue.message).toContain('Regular expressions are not allowed');
    });

    it('rejects a regex property on a field', () => {
      expectIssues(definitionWith(text('a', { regex: '[0-9]+' })), [
        'regex_not_allowed@fields[0].regex',
      ]);
    });

    it('rejects a pattern operator in a condition', () => {
      expectIssues(
        definitionWith(
          text('a'),
          text('b', { visibleWhen: { field: 'a', op: 'regex', value: '.*' } }),
        ),
        ['regex_not_allowed@fields[1].visibleWhen.op'],
      );
    });

    it('never returns a definition carrying an unknown property', () => {
      expect(issuesOf(definitionWith(text('a', { onclick: 'alert(1)' })))).toHaveLength(1);
    });
  });
});
