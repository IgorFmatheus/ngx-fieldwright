import type * as z from 'zod';

import { createIssue, type DefinitionIssue, type DefinitionPath } from './issues';
import { REGEX_NAMES } from './operators';
import { conditionBranch } from './schema/condition.schema';
import { ruleBranch } from './schema/rule.schema';

type ZodIssue = z.core.$ZodIssue;

const REGEX_MESSAGE =
  'Regular expressions are not allowed in a definition; use a "format" rule or a named validator';

/** Reads the raw input at a path, to explain an issue with what was actually written. */
function valueAt(root: unknown, path: DefinitionPath): unknown {
  let current = root;
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

const hasKey = (root: unknown, path: DefinitionPath): boolean => {
  if (path.length === 0) return true;
  const parent = valueAt(root, path.slice(0, -1));
  return parent !== null && typeof parent === 'object' && path[path.length - 1] in parent;
};

const quoteList = (values: readonly unknown[]): string =>
  values.map((value) => JSON.stringify(value)).join(', ');

/** Which member of a plain union the raw value is meant to be. */
function unionBranch(root: unknown, path: DefinitionPath): number {
  const raw = valueAt(root, path);
  const parentKey = path[path.length - 1];
  const grandKey = path[path.length - 2];
  // Value rules live in `rules[i]`; everything else that is a plain union is a condition.
  if (typeof parentKey === 'number' && grandKey === 'rules') return ruleBranch(raw);
  return conditionBranch(raw);
}

function describeType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'a list';
  return typeof value === 'object' ? 'an object' : `${typeof value} ${JSON.stringify(value)}`;
}

function mapOne(issue: ZodIssue, root: unknown, prefix: DefinitionPath): DefinitionIssue[] {
  const path: DefinitionPath = [...prefix, ...(issue.path as (string | number)[])];
  const last = path[path.length - 1];

  switch (issue.code) {
    case 'unrecognized_keys':
      return issue.keys.map((key) =>
        REGEX_NAMES.includes(key)
          ? createIssue('regex_not_allowed', [...path, key], REGEX_MESSAGE)
          : createIssue(
              'unknown_property',
              [...path, key],
              `The property "${key}" is not allowed here`,
            ),
      );

    case 'invalid_union': {
      if ('discriminator' in issue && issue.discriminator) {
        const raw = valueAt(root, path);
        if (last === 'op' && typeof raw === 'string' && REGEX_NAMES.includes(raw)) {
          return [createIssue('regex_not_allowed', path, REGEX_MESSAGE)];
        }
        const options = (issue as { options?: readonly unknown[] }).options ?? [];
        const what = last === 'kind' ? 'field kind' : 'operator';
        return [
          createIssue(
            'invalid_shape',
            path,
            raw === undefined
              ? `Missing "${String(last)}"; expected one of: ${quoteList(options)}`
              : `Unknown ${what} ${JSON.stringify(raw)}; expected one of: ${quoteList(options)}`,
          ),
        ];
      }
      const branches = issue.errors;
      const branch = branches[unionBranch(root, path)] ?? branches[0] ?? [];
      return branch.flatMap((inner) => mapOne(inner, root, path));
    }

    case 'invalid_value': {
      const raw = valueAt(root, path);
      if (last === 'op' && typeof raw === 'string' && REGEX_NAMES.includes(raw)) {
        return [createIssue('regex_not_allowed', path, REGEX_MESSAGE)];
      }
      if (last === 'schemaVersion') {
        return [
          createIssue(
            'unsupported_version',
            path,
            'Unsupported schemaVersion; supported versions: 1',
          ),
        ];
      }
      return [
        createIssue(
          'invalid_shape',
          path,
          raw === undefined
            ? `Missing "${String(last)}"; expected one of: ${quoteList(issue.values)}`
            : `Expected one of: ${quoteList(issue.values)}; got ${JSON.stringify(raw)}`,
        ),
      ];
    }

    case 'invalid_type': {
      if (!hasKey(root, path)) {
        return [createIssue('invalid_shape', path, `Missing required property "${String(last)}"`)];
      }
      const expected = issue.expected === 'array' ? 'a list' : issue.expected;
      return [
        createIssue(
          'invalid_shape',
          path,
          `Expected ${expected}, got ${describeType(valueAt(root, path))}`,
        ),
      ];
    }

    case 'too_small':
    case 'too_big':
    case 'invalid_format':
    case 'custom':
    case 'not_multiple_of':
      return [createIssue('invalid_shape', path, issue.message)];

    default:
      return [createIssue('invalid_shape', path, issue.message)];
  }
}

/** Turns Zod issues into definition issues, with the paths and wording of this project. */
export function mapZodIssues(issues: readonly ZodIssue[], root: unknown): DefinitionIssue[] {
  return issues.flatMap((issue) => mapOne(issue, root, []));
}
