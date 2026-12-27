import { createIssue, formatPath } from './issues';

describe('formatPath', () => {
  it('joins keys with dots and indexes with brackets', () => {
    expect(formatPath(['fields', 1, 'visibleWhen', 'field'])).toBe('fields[1].visibleWhen.field');
  });

  it('formats the root as an empty string', () => {
    expect(formatPath([])).toBe('');
  });

  it('starts with an index when the path does', () => {
    expect(formatPath([0, 'name'])).toBe('[0].name');
  });

  it('quotes keys that are not identifiers', () => {
    expect(formatPath(['fields', 0, 'placeholder-html'])).toBe('fields[0]["placeholder-html"]');
  });
});

describe('createIssue', () => {
  it('carries code, path, readable path and message', () => {
    expect(
      createIssue(
        'unknown_reference',
        ['fields', 1, 'visibleWhen', 'field'],
        'There is no field "x"',
      ),
    ).toEqual({
      code: 'unknown_reference',
      path: ['fields', 1, 'visibleWhen', 'field'],
      pathText: 'fields[1].visibleWhen.field',
      message: 'There is no field "x"',
    });
  });
});
