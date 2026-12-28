# Tasks

## 1. Result

- [x] 1.1 `writeValue` for each kind. Verify: unit tests for empty text, number, select and date → `null`; " Ana " → "Ana"; " " → `null`; 0 kept; "2026-01-15" kept; an unknown option → `null`; an unchecked checkbox → `false`; an invalid date → `null`.
- [x] 1.2 `toPayload(compiled)` walking the definition with the field states. Verify: form tests for a hidden field left out, a hidden group left out, a visible group with every field hidden → `{}`, an unknown model key left out, a field shown again included, and the model unchanged after building the result.
- [x] 1.3 Export `toPayload` and `Payload`. Verify: a test imports them from the compiler's public index.

## 2. Submission

- [x] 2.1 `<fw-form>` emits the payload. Verify: component tests where a valid submit emits trimmed text and `null` for empty fields, and a hidden "ACME" is not emitted; the existing submission tests still pass.
- [x] 2.2 Update the demo and its tests for the new submitted value. Verify: the demo test and the keyboard e2e test check the payload (`null` for empty fields).

## 3. Docs and integration

- [x] 3.1 Document the result in `docs/definition-contract.md`, remove the README security caveat, and update the architecture's rendering section. Verify: the docs test passes.
- [x] 3.2 Run `pnpm check` and `pnpm e2e`. Verify: both succeed.
- [x] 3.3 Run `openspec validate add-clean-payload --strict`. Verify: it passes.

## Workflow follow-up

- Archive creates `result-payload` and updates `form-rendering`.
