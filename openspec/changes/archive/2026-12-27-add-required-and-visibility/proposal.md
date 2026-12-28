# Proposal

## Why

RF-03 checks values, but a form also has to know which fields are shown and which must be filled in. **RF-04** requires the required, visibility and composite rules of `docs/validation-rules.md` to work: the state tax ID example and its test table must pass, and a hidden field must not block submission. RF-03 also left two placeholders that this change removes: conditions with `is` used a stand-in that treated every field as visible, and a hidden field could still satisfy a condition.

## What Changes

- **Required:**
  - `required: true` and `requiredWhen` make a field required, always or while a condition holds;
  - an empty required field reports "{label} is required", or its `requiredMessage`;
  - "empty" for required means:
    - an empty or whitespace-only text;
    - a null number or select;
    - an empty date;
    - an unchecked checkbox. A required checkbox must be checked.
  - Built on Signal Forms' own `required()`. The error has Angular's standard kind `required`, and each field's `required()` state is available to the renderer for `aria-required`.
- **Visibility:**
  - `visibleWhen` shows a field, or a whole group with its fields, only while its condition holds;
  - built on Signal Forms' `hidden()`. A hidden field keeps its value, as Signal Forms does, and is never validated;
  - removing hidden values from the result is `toPayload()`, RF-09.
- **Visibility wins:**
  - a hidden field is never required and reports no error;
  - a form whose only invalid fields are hidden is valid and can be submitted.
- **Conditions read real states:**
  - `is: visible` and `is: required` follow the rules above, replacing the RF-03 stand-in;
  - a hidden field never satisfies a comparison, whatever its value. This also holds inside the `when` of a value rule.
- **Whitespace-only text counts as empty everywhere** (**MODIFIED** `value-rules`): it reports no value rule and never satisfies a condition. This keeps one definition of "empty" for required, value rules and conditions.
- **The test table** of the state tax ID example in `docs/validation-rules.md` becomes an automated test.

### Out of scope

- **`toPayload()`**, the result with hidden fields removed: RF-09.
- **Cross-field rules (`valueFrom`)**: RF-05.
- **Showing** the required marker, the message and the focus on submit: RF-01, which reads the states this change exposes.
- **Disabled and read-only fields:** not in the version 1 contract.

## Capabilities

### New Capabilities

- `field-states`: when a field is visible and when it is required, what a required field reports, and how hidden fields affect validation, conditions and submission.

### Modified Capabilities

- `value-rules`:
  - "Value rules are checked against the current value": a whitespace-only text is empty, and a hidden field reports no value rule.
  - "Conditional rules": a hidden field never satisfies a condition, and `is` reads the real states.

## Impact

- **Code:**
  - `projects/engine/src/lib/compiler/`: `build-schema.ts` registers `required()` and `hidden()` per field;
  - `conditions.ts` replaces `staticFieldStates` with states read from the form;
  - `values.ts` updates the empty check.
- **Public API:** no new exports. The errors of `errors()` now include Angular's `required` kind besides `fw.rule`, and `field().required()` and `field().hidden()` reflect the definition.
- **Tests:** Vitest, with forms built through `createForm`. No UI.
- **Docs:** `docs/validation-rules.md`, where the edge cases section states the whitespace rule and the required checkbox.
