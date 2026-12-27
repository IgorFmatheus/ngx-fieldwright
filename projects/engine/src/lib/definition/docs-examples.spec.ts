import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { DEFAULT_MESSAGES } from '../compiler/messages';
import { DEFAULT_DEFINITION_LIMITS } from './limits';
import { expectValid } from './testing/expect-issues';

/** Tests run from the workspace root. */
const readDoc = (path: string): string => readFileSync(resolve(process.cwd(), path), 'utf8');

/** JSON code blocks that are complete definitions (they declare `schemaVersion`). */
function definitionExamples(markdown: string): unknown[] {
  return [...markdown.matchAll(/```json\n([\s\S]*?)```/g)]
    .map((match) => JSON.parse(match[1]) as unknown)
    .filter((value) => value !== null && typeof value === 'object' && 'schemaVersion' in value);
}

describe('documentation examples', () => {
  it.each(['docs/definition-contract.md', 'README.md'])(
    'every definition in %s is valid',
    (path) => {
      const examples = definitionExamples(readDoc(path));
      expect(examples.length).toBeGreaterThan(0);
      for (const example of examples) expectValid(example);
    },
  );

  it('documents the default limits', () => {
    // Table rows as [first cell, second cell], ignoring the padding Prettier adds.
    const rows = new Map(
      readDoc('docs/definition-contract.md')
        .split(/\r?\n/)
        .filter((line) => line.startsWith('|'))
        .map((line) => line.split('|').map((cell) => cell.trim()))
        .map((cells) => [cells[1], cells[2]] as const),
    );
    const format = (n: number) => n.toLocaleString('en-US');
    expect(rows.get('JSON text length')).toBe(
      `${format(DEFAULT_DEFINITION_LIMITS.maxJsonLength)} characters`,
    );
    expect(rows.get('Nesting of objects and lists')).toBe(
      `${DEFAULT_DEFINITION_LIMITS.maxDepth} levels`,
    );
    expect(rows.get('Fields, counting groups and nested fields')).toBe(
      `${DEFAULT_DEFINITION_LIMITS.maxFields}`,
    );
    expect(rows.get('Options in one select')).toBe(
      format(DEFAULT_DEFINITION_LIMITS.maxOptionsPerField),
    );
    expect(rows.get('Nesting of composite conditions (`all` / `any`)')).toBe(
      `${DEFAULT_DEFINITION_LIMITS.maxConditionDepth} levels`,
    );
  });
});

describe('default messages documentation', () => {
  /** Every template string in the catalogue, flattened. */
  const templates = (value: unknown): string[] =>
    typeof value === 'string'
      ? [value]
      : Object.values(value as Record<string, unknown>).flatMap(templates);

  it('lists exactly the messages of the catalogue', () => {
    const doc = readDoc('docs/validation-rules.md');
    const section = doc.slice(
      doc.indexOf('### Default messages'),
      doc.indexOf('## Where the message appears'),
    );
    const documented = new Set(
      section
        .split(/\r?\n/)
        .filter(
          (line) => line.startsWith('|') && !line.startsWith('| Rule') && !line.startsWith('| -'),
        )
        .map((line) => line.split('|')[3].trim())
        .filter((message) => message !== 'The message given when the validator was registered'),
    );
    expect(documented).toEqual(new Set(templates(DEFAULT_MESSAGES)));
  });
});
