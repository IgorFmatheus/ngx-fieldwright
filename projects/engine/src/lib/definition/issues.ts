import type { FormDefinition } from './schema/definition.schema';

/** Stable codes for definition problems. Tools and tests match on these, not on messages. */
export const DEFINITION_ISSUE_CODES = [
  'invalid_json',
  'limit_exceeded',
  'unsupported_version',
  'invalid_shape',
  'unknown_property',
  'regex_not_allowed',
  'duplicate_name',
  'duplicate_option',
  'unknown_reference',
  'incompatible_reference',
  'incompatible_value',
  'rule_not_allowed',
  'unknown_validator',
  'condition_too_deep',
  'required_message_without_rule',
  'cycle',
] as const;

export type DefinitionIssueCode = (typeof DEFINITION_ISSUE_CODES)[number];

/** A location in the definition: object keys and array indexes, from the root. */
export type DefinitionPath = readonly (string | number)[];

/** One problem found in a definition. */
export interface DefinitionIssue {
  readonly code: DefinitionIssueCode;
  /** Location as keys and indexes; empty for the root. */
  readonly path: DefinitionPath;
  /** The same location as readable text, such as `fields[1].visibleWhen.field`. */
  readonly pathText: string;
  /** Human-readable reason, in English. */
  readonly message: string;
}

/** Either a valid definition or the issues that make it invalid, never both. */
export type DefinitionResult =
  | { readonly ok: true; readonly definition: FormDefinition }
  | { readonly ok: false; readonly issues: readonly DefinitionIssue[] };

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** Formats a path as `fields[1].visibleWhen.field`; the root is an empty string. */
export function formatPath(path: DefinitionPath): string {
  let text = '';
  for (const key of path) {
    if (typeof key === 'number') {
      text += `[${key}]`;
    } else if (IDENTIFIER.test(key)) {
      text += text === '' ? key : `.${key}`;
    } else {
      text += `[${JSON.stringify(key)}]`;
    }
  }
  return text;
}

export function createIssue(
  code: DefinitionIssueCode,
  path: DefinitionPath,
  message: string,
): DefinitionIssue {
  return { code, path: [...path], pathText: formatPath(path), message };
}
