# Proposal

## Why

The JSON definition is untrusted input (it may come from an admin panel or a third party), and in the original tool misconfigured rules were hard to trace back to their origin. **RF-02** requires the engine to validate the definition before anything is rendered: an invalid definition must produce the path and the reason of every problem, and no field may appear. Every later requirement (compilation, rules, rendering) builds on a definition that is already known to be valid, so this is the first change of delivery stage 2.

## What Changes

- Add a **Zod schema for the definition contract, `schemaVersion: 1`**, as the single source of the public TypeScript types (ADR 0004). Every object is strict: unknown properties are rejected.
- The schema covers the **core of version 1**:
  - the field kinds `text`, `number`, `select`, `checkbox`, `date`, and `group` (nested fields);
  - the required, visibility and composite rules: `required`, `requiredMessage`, `requiredWhen`, `visibleWhen`, `all`, `any` and `is` (ADR 0003);
  - the value-rule catalogue from `docs/validation-rules.md`: comparison, list, length, format, precision, relative date (`today`), acceptance and named custom validators, with `message`, `when`, `valueFrom` and `read`;
  - `hint` and `sensitive`.
- Add **semantic checks** that run after the shape is valid:
  - duplicate names;
  - references to missing fields;
  - cycles between visibility and required conditions, reported as a path such as `a:visible → b:visible → a:visible`;
  - values whose type does not fit the referenced field;
  - rules not allowed for the field kind, such as `multipleOf` on a date;
  - composites with fewer than two items or deeper than the limit;
  - unknown custom validator names, when the application supplies its registry.
- **Reject regular expressions.** No property accepts a pattern, and a `pattern` or `regex` key gets a dedicated message.
- Enforce **resource limits** before the schema runs: JSON size, nesting depth, number of fields and options per field. Defaults are documented, and the application can override them.
- Check **`schemaVersion`**. An unsupported version is rejected with a clear reason, and the code has a place where future migrations will plug in.
- Expose one **entry point**, `parseDefinition(input, options?)`. It returns either a typed definition or the complete list of issues, each with a machine path, a readable path (`fields[1].visibleWhen.field`), a code and a message. An invalid definition never yields a definition object, so nothing can be rendered from it.

### Out of scope

- **Lookups** (`lookup`, RF-06), **remote option sources** (RF-07), **custom field kinds** (RF-08), and **templates and `copyFrom`** (RF-11). Their properties stay unknown, and therefore rejected, until their own change extends the schema.
- **Evaluating** rules and conditions, compiling to Signal Forms, and `toPayload()`: RF-03 to RF-05 and RF-10.
- **Showing** the issues in the UI, and the demo's "nothing renders" screen: RF-01 and the editor in delivery stage 3. This change guarantees the core never returns a definition for invalid input.
- **Migrations** between schema versions: only version 1 exists.
- **Default values** for fields (`buildModel`), which belong to the compiler.

## Capabilities

### New Capabilities

- `form-definition`: the versioned JSON definition contract, meaning its accepted shape, references, limits and version, and how an invalid definition is reported.

### Modified Capabilities

None. This is the first capability in the project.

## Impact

- **Code:** new `projects/engine/src/lib/definition/` (schema, semantic checks, limits, `parseDefinition`), exported from `public-api.ts`. The generated `NgxFieldwright` placeholder component is removed.
- **Dependencies:** `zod` becomes a runtime dependency of the published library (ADR 0004: one more dependency in the bundle).
- **Tests:** Vitest specs in `definition/`, with an accepted and a rejected case for every contract rule (docs/quality.md).
- **Docs:** `docs/definition-contract.md` gains the limits table and the issue format.
- **Decisions:** relies on ADR 0003 and ADR 0004, both still **Proposed**. Approving them is expected before this change is archived.
