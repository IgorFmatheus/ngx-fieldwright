import { parseDefinition } from './parse-definition';
import { expectIssues, expectValid, issuesOf } from './testing/expect-issues';
import { customerSignup, definitionWith, field, text } from './testing/fixtures';

describe('parseDefinition', () => {
  describe('input', () => {
    it('accepts a parsed value and returns the typed definition', () => {
      const result = parseDefinition(customerSignup);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.definition.id).toBe('customer-signup');
        expect(result.definition.fields).toHaveLength(2);
      }
      expect('issues' in result).toBe(false);
    });

    it('accepts JSON text', () => {
      expectValid(JSON.stringify(customerSignup));
    });

    it('rejects malformed JSON text with one invalid_json issue', () => {
      const issues = issuesOf('{"schemaVersion": 1,');
      expect(issues).toHaveLength(1);
      expect(issues[0].code).toBe('invalid_json');
      expect(issues[0].path).toEqual([]);
    });

    it('rejects input that is not an object', () => {
      expectIssues([], ['invalid_shape@']);
      expectIssues(null, ['invalid_shape@']);
    });
  });

  describe('result', () => {
    it('never carries a definition when invalid', () => {
      const result = parseDefinition(definitionWith(field('color', 'favourite')));
      expect(result.ok).toBe(false);
      expect('definition' in result).toBe(false);
      if (!result.ok) expect(result.issues.length).toBeGreaterThan(0);
    });
  });

  describe('schemaVersion', () => {
    it('accepts version 1', () => {
      expectValid(definitionWith(text('a')));
    });

    it('rejects an unsupported version naming the supported one', () => {
      const [issue] = expectIssues({ ...definitionWith(text('a')), schemaVersion: 2 }, [
        'unsupported_version@schemaVersion',
      ]);
      expect(issue.message).toContain('supported versions: 1');
    });

    it('rejects a missing version', () => {
      const withoutVersion: Record<string, unknown> = { ...definitionWith(text('a')) };
      delete withoutVersion['schemaVersion'];
      expectIssues(withoutVersion, ['unsupported_version@schemaVersion']);
    });

    it('rejects a version that is not a number', () => {
      expectIssues({ ...definitionWith(text('a')), schemaVersion: '1' }, [
        'unsupported_version@schemaVersion',
      ]);
    });
  });

  describe('reporting', () => {
    it('reports several shape problems together', () => {
      expectIssues(definitionWith({ kind: 'text', name: 'a' }, field('color', 'b')), [
        'invalid_shape@fields[0].label',
        'invalid_shape@fields[1].kind',
      ]);
    });

    it('reports several semantic problems together', () => {
      expectIssues(
        definitionWith(
          text('email'),
          text('email'),
          text('notes', { visibleWhen: { field: 'age', op: 'equals', value: 'x' } }),
        ),
        ['duplicate_name@fields[1].name', 'unknown_reference@fields[2].visibleWhen.field'],
      );
    });

    it('does not run semantic checks when the shape is invalid', () => {
      // Duplicate names and a missing reference would be semantic issues; only the shape issue appears.
      expectIssues(
        definitionWith(
          text('email'),
          text('email', { visibleWhen: { field: 'missing', op: 'equals', value: 'x' } }),
          { kind: 'text', name: 'c' },
        ),
        ['invalid_shape@fields[2].label'],
      );
    });

    it('points the issue at the offending property with a readable path', () => {
      const [issue] = expectIssues(
        definitionWith(
          text('a'),
          text('b', { visibleWhen: { field: 'personTyp', op: 'equals', value: 'x' } }),
        ),
        ['unknown_reference@fields[1].visibleWhen.field'],
      );
      expect(issue.path).toEqual(['fields', 1, 'visibleWhen', 'field']);
      expect(issue.message).toContain('personTyp');
    });
  });
});
