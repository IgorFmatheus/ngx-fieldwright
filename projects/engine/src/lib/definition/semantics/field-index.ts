import { createIssue, type DefinitionIssue, type DefinitionPath } from '../issues';
import type { FormDefinition } from '../schema/definition.schema';
import type { FieldDefinition } from '../schema/field.schema';

/** A set of sibling fields: the root's fields or one group's fields. */
export interface Scope {
  readonly parent: Scope | null;
  /** The group that owns this scope; null for the root. */
  readonly owner: IndexedField | null;
  readonly fields: ReadonlyMap<string, IndexedField>;
}

/** A field with where it sits in the definition. */
export interface IndexedField {
  readonly field: FieldDefinition;
  /** Dotted path from the root, such as `contractor.cpf`. */
  readonly path: string;
  /** Location of the field object in the JSON. */
  readonly location: DefinitionPath;
  /** The scope the field belongs to (its siblings). */
  readonly scope: Scope;
  /** For a group: the scope of its own fields. */
  readonly children: Scope | null;
}

export interface FieldIndex {
  readonly root: Scope;
  /** Every field, in definition order (parents before children). */
  readonly all: readonly IndexedField[];
}

interface MutableScope extends Scope {
  readonly fields: Map<string, IndexedField>;
}

/** Builds the field index and reports duplicate names within each scope. */
export function buildFieldIndex(definition: FormDefinition): {
  index: FieldIndex;
  issues: DefinitionIssue[];
} {
  const issues: DefinitionIssue[] = [];
  const all: IndexedField[] = [];
  const root: MutableScope = { parent: null, owner: null, fields: new Map() };

  const visit = (
    fields: readonly FieldDefinition[],
    scope: MutableScope,
    location: DefinitionPath,
    prefix: string,
  ): void => {
    fields.forEach((field, index) => {
      const fieldLocation = [...location, index];
      const path = prefix === '' ? field.name : `${prefix}.${field.name}`;
      const children: MutableScope | null =
        field.kind === 'group' ? { parent: scope, owner: null, fields: new Map() } : null;
      const entry: IndexedField = { field, path, location: fieldLocation, scope, children };
      if (children) (children as { owner: IndexedField | null }).owner = entry;

      if (scope.fields.has(field.name)) {
        issues.push(
          createIssue(
            'duplicate_name',
            [...fieldLocation, 'name'],
            `The name "${field.name}" is already used by another field in the same ${
              scope.owner ? `group "${scope.owner.path}"` : 'form'
            }`,
          ),
        );
      } else {
        scope.fields.set(field.name, entry);
      }
      all.push(entry);

      if (field.kind === 'group' && children) {
        visit(field.fields, children, [...fieldLocation, 'fields'], path);
      }
    });
  };

  visit(definition.fields, root, ['fields'], '');
  return { index: { root, all }, issues };
}

/**
 * Resolves a field reference as seen from `from` (the scope of the referring field).
 * A dotted reference is a path from the root; a plain name is looked up among the
 * siblings first, then in each enclosing scope.
 */
export function resolveReference(
  index: FieldIndex,
  reference: string,
  from: Scope,
): IndexedField | null {
  if (reference.includes('.')) {
    let scope: Scope | null = index.root;
    let found: IndexedField | null = null;
    for (const segment of reference.split('.')) {
      if (!scope) return null;
      found = scope.fields.get(segment) ?? null;
      if (!found) return null;
      scope = found.children;
    }
    return found;
  }
  for (let scope: Scope | null = from; scope; scope = scope.parent) {
    const found = scope.fields.get(reference);
    if (found) return found;
  }
  return null;
}
