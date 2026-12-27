import { createIssue, type DefinitionIssue, type DefinitionResult } from './issues';
import { checkLimits, resolveLimits, type DefinitionLimits } from './limits';
import {
  CURRENT_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  definitionSchema,
} from './schema/definition.schema';
import { checkSemantics } from './semantics/checks';
import { mapZodIssues } from './zod-issues';

export interface ParseDefinitionOptions {
  /** Overrides for the default resource limits. */
  readonly limits?: Partial<DefinitionLimits>;
  /** Names of the validators the application registered; unregistered names are rejected. */
  readonly validators?: readonly string[];
}

/**
 * Converters from each older schema version to the next one, keyed by the version they read.
 * Empty while version 1 is the only version.
 */
const MIGRATIONS: Readonly<
  Record<number, (definition: Record<string, unknown>) => Record<string, unknown>>
> = {};

const fail = (issues: readonly DefinitionIssue[]): DefinitionResult => ({ ok: false, issues });

const supportedText = `supported versions: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}`;

function checkVersion(value: unknown): DefinitionIssue | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!('schemaVersion' in value)) {
    return createIssue(
      'unsupported_version',
      ['schemaVersion'],
      `Missing "schemaVersion"; ${supportedText}`,
    );
  }
  const version = (value as { schemaVersion: unknown }).schemaVersion;
  const known =
    typeof version === 'number' &&
    (SUPPORTED_SCHEMA_VERSIONS.includes(version) || version in MIGRATIONS);
  return known
    ? null
    : createIssue(
        'unsupported_version',
        ['schemaVersion'],
        `Unsupported schemaVersion ${JSON.stringify(version)}; ${supportedText}`,
      );
}

function migrate(value: unknown): unknown {
  let current = value as Record<string, unknown>;
  for (
    let version = current['schemaVersion'] as number;
    version < CURRENT_SCHEMA_VERSION;
    version += 1
  ) {
    current = MIGRATIONS[version](current);
  }
  return current;
}

/**
 * Validates an untrusted definition (JSON text or a parsed value) before anything is built
 * from it. Returns the typed definition, or every issue found, never both (RF-02).
 */
export function parseDefinition(
  input: unknown,
  options: ParseDefinitionOptions = {},
): DefinitionResult {
  const limits = resolveLimits(options.limits);

  let value = input;
  if (typeof input === 'string') {
    if (input.length > limits.maxJsonLength) {
      return fail([
        createIssue(
          'limit_exceeded',
          [],
          `The JSON text is longer than the limit of ${limits.maxJsonLength} characters`,
        ),
      ]);
    }
    try {
      value = JSON.parse(input);
    } catch (error) {
      const reason = error instanceof Error ? `: ${error.message}` : '';
      return fail([createIssue('invalid_json', [], `The definition is not valid JSON${reason}`)]);
    }
  }

  const limitIssue = checkLimits(value, limits);
  if (limitIssue) return fail([limitIssue]);

  const versionIssue = checkVersion(value);
  if (versionIssue) return fail([versionIssue]);

  const migrated = value !== null && typeof value === 'object' ? migrate(value) : value;
  const parsed = definitionSchema.safeParse(migrated);
  if (!parsed.success) return fail(mapZodIssues(parsed.error.issues, migrated));

  const issues = checkSemantics(parsed.data, { limits, validators: options.validators });
  return issues.length > 0 ? fail(issues) : { ok: true, definition: parsed.data };
}
