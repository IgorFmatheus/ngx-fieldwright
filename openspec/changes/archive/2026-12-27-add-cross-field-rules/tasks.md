# Tasks

## 1. Comparison

- [x] 1.1 Compile `valueFrom` rules: resolve the source once, and compare through the condition context with `holds`. Verify: form tests for end date before, equal to and after the start date (`greaterThan`), `maximum` against `minimum` (`greaterOrEqual`), `confirmEmail` against `email` (`equals`), and a `notEquals` pair.
- [x] 1.2 Follow both fields. Verify: a form test where changing only `startDate` clears and then brings back the error on `endDate`, and `startDate` itself never reports one.
- [x] 1.3 No limit, no error. Verify: form tests with `startDate` empty and with `startDate` hidden while holding a later date; both leave `endDate` without error.
- [x] 1.4 References and conditions. Verify: a form test with a dotted reference into a group, and one where the rule's `when` is false and the rule reports nothing.

## 2. Messages

- [x] 2.1 Use the source label as `{value}`, and add `matches` and `differs` to `DEFAULT_MESSAGES`. Verify: tests for "End date must be after Start date", "Maximum must be at least Minimum", "Confirm email must match Email", "New password must differ from Current password", and a custom "Pick a date after {value}".
- [x] 2.2 Add the two messages to the "Default messages" table in `docs/validation-rules.md` and note that `{value}` is the other field's label. Verify: the docs test passes.

## 3. Cleanup and integration

- [x] 3.1 Remove the RF-03 skip and its test ("valueFrom is skipped"). Verify: no code path returns `null` for a `valueFrom` rule.
- [x] 3.2 Run `pnpm check` and `pnpm e2e`. Verify: both succeed.
- [x] 3.3 Run `openspec validate add-cross-field-rules --strict`. Verify: it passes.

## Workflow follow-up

- Archive after review; it updates `value-rules` (two requirements added, one removed).
