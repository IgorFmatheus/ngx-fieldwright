# Design

## Context

- `CompiledForm` holds `definition`, `model` and `form`. The `FieldTree` exposes every field's `hidden()` state, which already covers parents: a field in a hidden group is hidden.
- `isEmptyValue(kind, value)` already defines "empty" per kind: whitespace-only text, non-finite numbers, non-string and non-number selects, non-boolean checkboxes, and invalid dates.
- `FwForm` emits `form().value()` today.

## Goals / Non-Goals

**Goals:**

- One pure function that turns a compiled form into its result.
- A result whose shape a server can rely on.

**Non-Goals:**

- Changing the model.
- `copyFrom` (RF-10).

## Decisions

### 1. Walk the definition, not the model

`toPayload(compiled)` walks `definition.fields` with the matching `FieldTree` nodes:

- it skips a node whose `hidden()` is true;
- it recurses into groups, always producing an object (`{}` when nothing is visible);
- it writes each value field through `writeValue(field, raw)`.

Walking the definition makes unknown model keys impossible by construction.

_Alternative:_ copying the model and deleting hidden keys. Rejected, because it would let unknown keys through.

### 2. `writeValue`

- **Empty values:** `isEmptyValue(kind, raw)` gives `null`.
- **Text:** `raw.trim()`.
- **Select:** the value when it is one of `field.options`, otherwise `null`.
- **Checkbox:** `raw === true`, so a non-boolean checkbox gives `false`, never `null`.
- **Number and date:** the value as it is.

This is a pure function with unit tests, without Angular.

### 3. Placement and types

- `to-payload.ts` lives in `compiler/`. It reads signals, but has no UI.
- `Payload` is `{ readonly [name: string]: FieldValue | Payload }`, exported with `toPayload`.
- `FwForm.submitted` becomes `output<Payload>()` and emits `toPayload(this.form())` inside the submit action.

## Risks / Trade-offs

- **[Breaking `(submitted)` type]** → The library is pre-1.0 and unpublished. The demo and the tests are updated.
- **[`null` for every empty value]** → It differs from the model's `''`. This is intentional for the server, and documented in the contract.
