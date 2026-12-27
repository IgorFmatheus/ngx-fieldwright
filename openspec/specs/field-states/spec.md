# field-states Specification

## Purpose

Defines when each field of a form is visible and when it is required, what an empty required field reports, and how hidden fields affect validation, conditions and submission.

## Requirements

### Requirement: Required fields

A value field with `required: true` SHALL be required at all times, and a field with `requiredWhen` SHALL be required while that condition holds. A required field that is empty SHALL report one error with the message "{label} is required", or its `requiredMessage` when present, with `{label}` replaced as in value-rule messages.

#### Scenario: Always required

- **WHEN** a text field labelled "Name" has `required: true` and is empty
- **THEN** the field reports "Name is required"

#### Scenario: Custom required message

- **WHEN** a number field has `required: true`, `requiredMessage: "Enter the legal guardian's age"` and no value
- **THEN** the field reports "Enter the legal guardian's age"

#### Scenario: Filled in

- **WHEN** the same field holds 40
- **THEN** the field reports no required error

#### Scenario: Required while a condition holds

- **WHEN** a date field `contractEnd` has `requiredWhen: { "field": "contractType", "op": "equals", "value": "fixedTerm" }` and is empty
- **THEN** it is required and reports the required error while `contractType` is "fixedTerm", and it is optional with no error while `contractType` is "openEnded"

#### Scenario: Both required and requiredWhen

- **WHEN** a field has `required: true` and a `requiredWhen` whose condition does not hold
- **THEN** the field is required, because either one is enough

### Requirement: What counts as empty for required

A required field SHALL count as empty when its text is empty or only whitespace, its number or select is null, its date is empty or not a valid date, or its checkbox is unchecked. A required checkbox therefore has to be checked.

#### Scenario: Whitespace-only text

- **WHEN** a required text field holds " "
- **THEN** the field reports the required error

#### Scenario: Zero is a value

- **WHEN** a required number field holds 0
- **THEN** the field reports no required error

#### Scenario: Required checkbox

- **WHEN** a checkbox labelled "Terms" has `required: true`
- **THEN** it reports "Terms is required" while unchecked, and nothing once checked

### Requirement: Visibility

A field with `visibleWhen` SHALL be visible only while its condition holds; a field without it is always visible. A group with `visibleWhen` SHALL hide itself and every field inside it while its condition does not hold. Hiding a field SHALL keep its value.

#### Scenario: Shown while the condition holds

- **WHEN** `companyName` has `visibleWhen: { "field": "personType", "op": "equals", "value": "company" }`
- **THEN** it is visible while `personType` is "company", and hidden while `personType` is "person" or empty

#### Scenario: A hidden group hides its fields

- **WHEN** a group `company` with `visibleWhen` contains a text field `cnpj`, and the group's condition does not hold
- **THEN** the group and `cnpj` are both hidden

#### Scenario: The value is kept

- **WHEN** `companyName` holds "ACME", becomes hidden and then visible again
- **THEN** it still holds "ACME"

### Requirement: Visibility wins

A hidden field SHALL NOT be required and SHALL report no error of any kind, whatever its value and rules. A form whose only invalid fields are hidden SHALL be valid, and submitting it SHALL succeed.

#### Scenario: A hidden required field

- **WHEN** a field has `required: true`, is empty and is hidden
- **THEN** it is not required and reports no error

#### Scenario: A hidden field with a broken rule

- **WHEN** a hidden text field has `{ "op": "maxLength", "value": 3 }` and holds "ACME Ltd"
- **THEN** it reports no error

#### Scenario: A hidden field does not block submission

- **WHEN** the only invalid field of a form is hidden and the form is submitted
- **THEN** the form is valid and the submission proceeds

#### Scenario: Showing the field again restores its errors

- **WHEN** the same field becomes visible again with the same value
- **THEN** it reports its errors again

### Requirement: Conditions on states

A condition `{ "field": f, "is": "visible" }` SHALL hold while `f` is visible, and `{ "field": f, "is": "required" }` SHALL hold while `f` is visible and required. A comparison on a hidden field SHALL never hold, whatever the hidden field's value.

#### Scenario: Required follows another field's requirement

- **WHEN** `taxId` has `requiredWhen: { "field": "contractEnd", "is": "required" }` and `contractEnd` is required only for fixed-term contracts
- **THEN** `taxId` is required for a fixed-term contract and optional for an open-ended one

#### Scenario: A hidden field is not required for conditions

- **WHEN** `contractEnd` has `required: true` and is hidden, and `taxId` has `requiredWhen: { "field": "contractEnd", "is": "required" }`
- **THEN** `taxId` is optional

#### Scenario: A hidden value never satisfies a condition

- **WHEN** `companyName` holds "ACME" but is hidden, and `notes` has `visibleWhen: { "field": "companyName", "op": "equals", "value": "ACME" }`
- **THEN** `notes` is hidden

### Requirement: The state tax ID example

The composite example of `docs/validation-rules.md` SHALL behave as its test table says. The state tax ID is required when the customer is a company and either revenue is above 100,000 or the contract end date is required; the contract end date is required for a fixed-term contract.

#### Scenario: Test table

- **WHEN** the example form is filled in as each row below
- **THEN** the state tax ID is required or optional as the row says:

  | Customer   | Revenue | Contract   | State tax ID |
  | ---------- | ------- | ---------- | ------------ |
  | Individual | 900,000 | Open-ended | Optional     |
  | Company    | 10,000  | Open-ended | Optional     |
  | Company    | 200,000 | Open-ended | Required     |
  | Company    | 10,000  | Fixed term | Required     |
  | Individual | Empty   | Fixed term | Optional     |
