import { createIssue, type DefinitionIssue, type DefinitionPath } from './issues';

/** Resource limits for an untrusted definition. */
export interface DefinitionLimits {
  /** Maximum length of the JSON text, in characters. */
  readonly maxJsonLength: number;
  /** Maximum nesting of objects and arrays. */
  readonly maxDepth: number;
  /** Maximum number of fields in total, counting groups and nested fields. */
  readonly maxFields: number;
  /** Maximum number of options in one select. */
  readonly maxOptionsPerField: number;
  /** Maximum nesting of composite conditions (`all` / `any`). */
  readonly maxConditionDepth: number;
}

export const DEFAULT_DEFINITION_LIMITS: DefinitionLimits = Object.freeze({
  maxJsonLength: 1_000_000,
  maxDepth: 32,
  maxFields: 500,
  maxOptionsPerField: 1_000,
  maxConditionDepth: 5,
});

export function resolveLimits(overrides: Partial<DefinitionLimits> = {}): DefinitionLimits {
  return { ...DEFAULT_DEFINITION_LIMITS, ...overrides };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

interface Frame {
  readonly value: unknown;
  readonly path: DefinitionPath;
  readonly depth: number;
  /** True when this value is a field: an item of the root's or a group's `fields`. */
  readonly isField: boolean;
}

/**
 * Walks the parsed value with an explicit stack (no recursion, so hostile nesting cannot
 * overflow the call stack) and returns the first limit exceeded, or null.
 */
export function checkLimits(root: unknown, limits: DefinitionLimits): DefinitionIssue | null {
  const stack: Frame[] = [{ value: root, path: [], depth: 1, isField: false }];
  let fields = 0;

  while (stack.length > 0) {
    const { value, path, depth, isField } = stack.pop() as Frame;
    if (value === null || typeof value !== 'object') continue;

    if (depth > limits.maxDepth) {
      return createIssue(
        'limit_exceeded',
        path,
        `The definition nests deeper than the limit of ${limits.maxDepth} levels`,
      );
    }

    if (isField) {
      fields += 1;
      if (fields > limits.maxFields) {
        return createIssue(
          'limit_exceeded',
          [],
          `The definition has more than the limit of ${limits.maxFields} fields`,
        );
      }
    }

    if (Array.isArray(value)) {
      for (let index = value.length - 1; index >= 0; index -= 1) {
        stack.push({
          value: value[index],
          path: [...path, index],
          depth: depth + 1,
          isField: false,
        });
      }
      continue;
    }

    const record = value as Record<string, unknown>;
    const holdsFields = path.length === 0 || isField;
    const options = record['options'];
    if (isField && Array.isArray(options) && options.length > limits.maxOptionsPerField) {
      return createIssue(
        'limit_exceeded',
        [...path, 'options'],
        `The field has more than the limit of ${limits.maxOptionsPerField} options`,
      );
    }

    const keys = Object.keys(record);
    for (let k = keys.length - 1; k >= 0; k -= 1) {
      const key = keys[k];
      const child = record[key];
      const childPath = [...path, key];
      if (holdsFields && key === 'fields' && Array.isArray(child)) {
        if (depth + 1 > limits.maxDepth) {
          return createIssue(
            'limit_exceeded',
            childPath,
            `The definition nests deeper than the limit of ${limits.maxDepth} levels`,
          );
        }
        for (let index = child.length - 1; index >= 0; index -= 1) {
          stack.push({
            value: child[index],
            path: [...childPath, index],
            depth: depth + 2,
            isField: isRecord(child[index]),
          });
        }
      } else {
        stack.push({ value: child, path: childPath, depth: depth + 1, isField: false });
      }
    }
  }
  return null;
}
