# Tasks

## 1. Empty values

- [x] 1.1 Treat whitespace-only text as empty in `isEmptyValue`, and add `isMissing` for required, where an unchecked checkbox is missing. Verify: unit tests for `"   "` empty, `" a "` not empty, `false` not empty for value rules but missing for required, `0` not missing, and an invalid date string missing.
- [x] 1.2 Update the RF-03 tests that assumed whitespace is a value. Verify: a form test where a whitespace-only text field with `minLength` and `format` reports no value-rule error.

## 2. Visibility

- [x] 2.1 Register `hidden()` for every field with `visibleWhen`, groups included. Verify: form tests for `companyName` visible with "company" and hidden with "person" or empty; a hidden group hiding its nested field; and a value kept across hide and show ("ACME").
- [x] 2.2 Confirm that hidden fields report no error. Verify: form tests for a hidden empty required field and a hidden text field breaking `maxLength` (both report no error), and errors coming back when the field is shown again.

## 3. Required

- [x] 3.1 Register `required()` for `required: true` and `requiredWhen`, with the default or custom message and the visibility folded into `when`. Verify: form tests for "Name is required", the legal guardian's `requiredMessage`, no error once filled, `contractEnd` required only for "fixedTerm", a field with both `required: true` and a false `requiredWhen` still required, and `required()` false while the field is hidden.
- [x] 3.2 Add the validator for whitespace-only text and invalid dates. Verify: form tests where `"   "` reports exactly one `required` error, `0` in a required number reports none, and a required checkbox reports "Terms is required" until checked.

## 4. Conditions on states

- [x] 4.1 Replace `staticFieldStates` with states read through `ctx.stateOf`, and add the hidden guard to comparisons. Verify: form tests for `is: required` following `contractEnd` (fixed-term required, open-ended optional), a hidden required field not counting as required, a hidden "ACME" value not satisfying `notes`' `visibleWhen`, and a value rule whose `when` reads a hidden field not applying.
- [x] 4.2 Build the state tax ID test table from `docs/validation-rules.md`. Verify: a table-driven test with the five rows, asserting `taxId` required or optional for each.
- [x] 4.3 Check that a long dependency chain terminates. Verify: a form test with a chain of 20 fields, each visible when the previous one is visible and filled, toggling the first and reading the last.

## 5. Submission

- [x] 5.1 Check that hidden invalid fields do not block submission. Verify: a test where the only invalid field is hidden, `form().valid()` is true, and `submit(form, action)` calls the action; and with the field shown, `valid()` is false and the action is not called.

## 6. Docs and integration

- [x] 6.1 Update the edge cases in `docs/validation-rules.md` (whitespace is empty, a required checkbox must be checked, the difference from `accepted`). Verify: the docs tests still pass.
- [x] 6.2 Run `pnpm check` and `pnpm e2e`. Verify: both succeed.
- [x] 6.3 Run `openspec validate add-required-and-visibility --strict`. Verify: it passes.

## Workflow follow-up

- Archive after review; it creates the `field-states` spec and updates two `value-rules` requirements.
- RF-09 (`toPayload()`) removes hidden values from the result.
