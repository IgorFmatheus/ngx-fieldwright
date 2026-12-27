import { DEFAULT_DEFINITION_LIMITS } from './limits';
import { parseDefinition } from './parse-definition';
import { expectIssues, expectValid } from './testing/expect-issues';
import { definitionWith, field, manyFields, text } from './testing/fixtures';

const options = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ value: i, label: `Option ${i}` }));

/** A definition whose `title` holds a value nested `levels` levels deep in total. */
function nestedTo(levels: number): Record<string, unknown> {
  // Root object (1) → title array … The title is invalid, but limits are checked first.
  let value: unknown = 'leaf';
  for (let i = 0; i < levels - 1; i += 1) value = [value];
  return { ...definitionWith(text('a')), title: value };
}

describe('resource limits', () => {
  it('has the documented defaults', () => {
    expect(DEFAULT_DEFINITION_LIMITS).toEqual({
      maxJsonLength: 1_000_000,
      maxDepth: 32,
      maxFields: 500,
      maxOptionsPerField: 1_000,
      maxConditionDepth: 5,
    });
  });

  describe('JSON length', () => {
    const padded = (length: number) => {
      const json = JSON.stringify({ ...definitionWith(text('a')), title: 'x' });
      return json.replace('"x"', `"${'x'.repeat(length - json.length + 1)}"`);
    };

    it('accepts text at the limit', () => {
      expect(padded(1_000_000)).toHaveLength(1_000_000);
      expectValid(padded(1_000_000));
    });

    it('rejects text one character over the limit', () => {
      expectIssues(padded(1_000_001), ['limit_exceeded@']);
    });
  });

  describe('nesting depth', () => {
    it('accepts nesting at the limit (the title is rejected by the schema, not by the limit)', () => {
      expectIssues(nestedTo(32), ['invalid_shape@title']);
    });

    it('rejects nesting one level over the limit', () => {
      const issues = expectIssues(nestedTo(33), [`limit_exceeded@title${'[0]'.repeat(31)}`]);
      expect(issues[0].message).toContain('32 levels');
    });

    it('rejects 10,000 levels with a single issue and no stack overflow', () => {
      let deep: Record<string, unknown> = {};
      for (let i = 0; i < 10_000; i += 1) deep = { next: deep };
      const result = parseDefinition({ ...definitionWith(text('a')), title: deep });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.issues).toHaveLength(1);
        expect(result.issues[0].code).toBe('limit_exceeded');
      }
    });
  });

  describe('field count', () => {
    it('accepts 500 fields', () => {
      expectValid(manyFields(500));
    });

    it('rejects 501 fields with one issue and no shape issues', () => {
      const broken = manyFields(501);
      (broken.fields[0] as Record<string, unknown>)['label'] = ''; // would be a shape issue
      const issues = expectIssues(broken, ['limit_exceeded@']);
      expect(issues[0].message).toContain('500 fields');
    });

    it('counts groups and nested fields', () => {
      // 1 group + 499 inner fields = 500; one more root field makes 501.
      const group = field('group', 'g', {
        fields: Array.from({ length: 499 }, (_, i) => text(`f${i}`)),
      });
      expectValid(definitionWith(group));
      expectIssues(definitionWith(group, text('extra')), ['limit_exceeded@']);
    });

    it('lets the application raise the limit', () => {
      expectIssues(manyFields(600), ['limit_exceeded@']);
      expectValid(manyFields(600), { limits: { maxFields: 1_000 } });
    });
  });

  describe('options per select', () => {
    it('accepts 1,000 options', () => {
      expectValid(definitionWith(field('select', 's', { options: options(1_000) })));
    });

    it('rejects 1,001 options at the options list', () => {
      expectIssues(definitionWith(field('select', 's', { options: options(1_001) })), [
        'limit_exceeded@fields[0].options',
      ]);
    });
  });
});
