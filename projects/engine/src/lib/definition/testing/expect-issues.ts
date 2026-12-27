import type { DefinitionIssue, DefinitionIssueCode, DefinitionResult } from '../issues';
import { parseDefinition, type ParseDefinitionOptions } from '../parse-definition';

/** Parses and returns the issues, failing the test if the definition was accepted. */
export function issuesOf(
  input: unknown,
  options?: ParseDefinitionOptions,
): readonly DefinitionIssue[] {
  const result: DefinitionResult = parseDefinition(input, options);
  if (result.ok) throw new Error('Expected the definition to be rejected, but it was accepted');
  return result.issues;
}

/** Parses and fails the test with the issues if the definition was rejected. */
export function expectValid(input: unknown, options?: ParseDefinitionOptions): void {
  const result = parseDefinition(input, options);
  if (!result.ok) {
    throw new Error(
      `Expected a valid definition, got:\n${result.issues
        .map((issue) => `  ${issue.code} at ${issue.pathText || '(root)'}: ${issue.message}`)
        .join('\n')}`,
    );
  }
}

/** Compact `code@path` form of the issues, for readable assertions. */
export const summary = (issues: readonly DefinitionIssue[]): string[] =>
  issues.map((issue) => `${issue.code}@${issue.pathText}`);

/** Asserts the definition is rejected with exactly these `code@path` issues, in any order. */
export function expectIssues(
  input: unknown,
  expected: readonly `${DefinitionIssueCode}@${string}`[],
  options?: ParseDefinitionOptions,
): readonly DefinitionIssue[] {
  const issues = issuesOf(input, options);
  expect(summary(issues).sort()).toEqual([...expected].sort());
  return issues;
}
