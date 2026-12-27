# Spec Delta

## ADDED Requirements

### Requirement: Cross-field comparison

A rule with `valueFrom` SHALL compare its field's value with the current value of the referenced field, using the operator's meaning for the field's kind. The error SHALL be reported on the field that declares the rule, and SHALL update when either field changes. When the referenced field is empty or hidden, the rule SHALL report nothing. A rule's `when` SHALL apply as for any other rule.

#### Scenario: End date before start date

- **WHEN** date field `endDate` has `{ "op": "greaterThan", "valueFrom": "startDate" }`, `startDate` is 2026-01-15 and `endDate` is 2026-01-10
- **THEN** `endDate` reports one error and `startDate` reports none

#### Scenario: End date after start date

- **WHEN** `startDate` is 2026-01-15 and `endDate` is 2026-01-16
- **THEN** `endDate` reports no error

#### Scenario: Changing the other field

- **WHEN** `endDate` is 2026-01-10, `startDate` is 2026-01-15, and `startDate` changes to 2026-01-01
- **THEN** the error on `endDate` disappears without `endDate` changing

#### Scenario: Numbers

- **WHEN** number field `maximum` has `{ "op": "greaterOrEqual", "valueFrom": "minimum" }`, `minimum` is 10 and `maximum` is 5
- **THEN** `maximum` reports an error, and with `maximum` 10 it reports none

#### Scenario: Matching text

- **WHEN** text field `confirmEmail` has `{ "op": "equals", "valueFrom": "email" }`, `email` is "ana@example.com" and `confirmEmail` is "ana@example.org"
- **THEN** `confirmEmail` reports an error

#### Scenario: The other field is empty

- **WHEN** `endDate` is 2026-01-10 and `startDate` is empty
- **THEN** `endDate` reports no error

#### Scenario: The other field is hidden

- **WHEN** `startDate` is hidden and holds 2026-01-15, and `endDate` is 2026-01-10
- **THEN** `endDate` reports no error

#### Scenario: Nested reference

- **WHEN** a field inside group `contract` has `{ "op": "lessOrEqual", "valueFrom": "contract.endDate" }`
- **THEN** it compares with that field's value

### Requirement: Cross-field messages

Without `message`, the default message of a rule with `valueFrom` SHALL use the referenced field's label as `{value}`. Comparisons SHALL use the same default templates as a fixed value. `equals` SHALL default to "{label} must match {value}" and `notEquals` to "{label} must differ from {value}". A rule's own `message` SHALL replace the default, with `{value}` also reading the referenced field's label.

#### Scenario: Date message

- **WHEN** `endDate` (label "End date") breaks `{ "op": "greaterThan", "valueFrom": "startDate" }` and `startDate` has the label "Start date"
- **THEN** the message is "End date must be after Start date"

#### Scenario: Number message

- **WHEN** `maximum` (label "Maximum") breaks `{ "op": "greaterOrEqual", "valueFrom": "minimum" }` (label "Minimum")
- **THEN** the message is "Maximum must be at least Minimum"

#### Scenario: Equality messages

- **WHEN** "Confirm email" breaks `{ "op": "equals", "valueFrom": "email" }` (label "Email"), and "New password" breaks `{ "op": "notEquals", "valueFrom": "currentPassword" }` (label "Current password")
- **THEN** the messages are "Confirm email must match Email" and "New password must differ from Current password"

#### Scenario: Custom message

- **WHEN** the rule has `"message": "Pick a date after {value}"` and the referenced label is "Start date"
- **THEN** the message is "Pick a date after Start date"

## REMOVED Requirements

### Requirement: Cross-field rules are not applied yet

**Reason**: Cross-field comparison is now applied (RF-05).

**Migration**: None. Definitions with `valueFrom` keep working; their rules now report errors.
