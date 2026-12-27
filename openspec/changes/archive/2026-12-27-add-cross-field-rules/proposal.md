# Proposal

## Why

**RF-05** requires rules that compare two fields: "End date before start date" must produce an error on the end date field. RF-02 already accepts and checks `valueFrom` in the definition (same kind, not itself, no reading), but RF-03 skips such rules and reports nothing. This change applies them.

## What Changes

- **Cross-field comparison:** a rule with `valueFrom` compares its field's value with the current value of the named field, using the same operators as a fixed `value`: `greaterThan`, `greaterOrEqual`, `lessThan`, `lessOrEqual`, `equals` and `notEquals`.
- **The error is on the field that declares the rule.** It follows both fields: changing the start date can add or clear the error on the end date.
- **No limit, no error:** when the named field is empty or hidden, the rule reports nothing. This is the same rule conditions follow (RF-04).
- **Messages name the other field.** `{value}` is the other field's label, so the message does not change while the user types:
  - comparisons use the existing templates: "End date must be after Start date", "Maximum must be at least Minimum";
  - equality gets two new defaults that read naturally with a label: "{label} must match {value}" ("Confirm email must match Email") and "{label} must differ from {value}".
- **`when` still applies** to a rule with `valueFrom`.
- **BREAKING (spec only):** the value-rules requirement "Cross-field rules are not applied yet" is **REMOVED**.

### Out of scope

- **`between` with field limits**, lists from another field, and comparing a field with a fixed offset ("at least 7 days after"): not in the version 1 contract.
- **Showing** the message and when it appears (touched, submit): RF-01.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `value-rules`: adds cross-field comparison and its messages; removes the placeholder requirement.

## Impact

- **Code:** `projects/engine/src/lib/compiler/` (`build-schema.ts`, `messages.ts`), with tests.
- **Docs:** `docs/validation-rules.md` gains the cross-field messages in its "Default messages" table; the docs test checks it against the catalogue.
- **Public API:** `DEFAULT_MESSAGES` gains `matches` and `differs`. No other change.
