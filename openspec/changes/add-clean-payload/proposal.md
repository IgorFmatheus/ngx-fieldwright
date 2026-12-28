# Proposal

## Why

In Signal Forms, `hidden()` skips a field's validation but keeps its value. A value typed in and then hidden would therefore be submitted. Today `<fw-form>` emits the raw model, hidden values included, and the README warns about it. **RF-09** requires a clean result: `toPayload()` contains no hidden and no unknown fields. This is the last requirement of the core (roadmap stage 2).

## What Changes

- **`toPayload(compiled)`** returns the result of a compiled form, built from the definition, not from the model:
  - **Hidden fields and hidden groups are left out.** A visible group whose fields are all hidden is kept as `{}`.
  - **Unknown fields are left out:** model keys that the definition does not declare never appear.
  - **Every visible value field appears.** An empty value is `null`, whatever the kind: empty or whitespace-only text, empty number, no selection, an empty or invalid date.
  - **Text is trimmed.**
  - **A select value that is not one of its options becomes `null`.**
  - A checkbox is `true` or `false`, and dates stay `YYYY-MM-DD`.
- **`Payload`** is the result's type: nested objects of `string | number | boolean | null`.
- **`<fw-form>`'s `(submitted)` emits the payload** instead of the raw model (**MODIFIED** `form-rendering`). The raw model stays available in `compiled.model()`.
- **Docs:** the README security caveat is removed, and the contract documents the result.

### Out of scope

- **Reusing another group's data** (`copyFrom`): RF-10. That feature also extends the payload.
- **`sensitive` fields:** they stay in the payload, which is what the server needs. What they change (drafts, logs) is RF-08.
- **Server-side validation helpers.**

## Capabilities

### New Capabilities

- `result-payload`: what the clean result contains and how each value is written.

### Modified Capabilities

- `form-rendering`: submission emits the payload.

## Impact

- **Code:** `projects/engine/src/lib/compiler/to-payload.ts` with tests; `renderer/form.ts`; demo tests.
- **Public API:** `toPayload` and `Payload`. **BREAKING (pre-1.0):** `(submitted)` now emits `Payload`, not `FormValue`.
- **Docs:** `docs/definition-contract.md`, `README.md`, `docs/architecture.md`.
