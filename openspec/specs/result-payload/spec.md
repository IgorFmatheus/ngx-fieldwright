# result-payload Specification

## Purpose

The clean result of a form: built from the definition and the current field states, with no hidden or unknown fields, and with every value written in one predictable form.

## Requirements

### Requirement: Only visible, declared fields

The result SHALL contain exactly the visible fields that the definition declares, nested as their groups are. A hidden field or group SHALL NOT appear, whatever its value. A model key that the definition does not declare SHALL NOT appear. A visible group whose fields are all hidden SHALL appear as an empty object.

#### Scenario: A hidden field

- **WHEN** `companyName` holds "ACME" and is hidden because the customer type is "person"
- **THEN** the result has no `companyName` key

#### Scenario: A hidden group

- **WHEN** group `company` is hidden and its `cnpj` holds a value
- **THEN** the result has no `company` key

#### Scenario: A visible group with every field hidden

- **WHEN** group `extra` is visible and its only field is hidden
- **THEN** the result has `"extra": {}`

#### Scenario: Unknown keys

- **WHEN** the application sets the model to include a key `debug` that the definition does not declare
- **THEN** the result has no `debug` key

#### Scenario: Showing again

- **WHEN** `companyName` is hidden and then shown again with "ACME"
- **THEN** the result has `"companyName": "ACME"`

### Requirement: How values are written

Every visible value field SHALL appear. An empty value SHALL be `null` for every kind: empty or whitespace-only text, an empty number, no selection, and an empty or invalid date. Text SHALL be trimmed. A select value that is not one of its options SHALL be `null`. A checkbox SHALL be `true` or `false`. A date SHALL be `YYYY-MM-DD` text.

#### Scenario: Empty fields are null

- **WHEN** a visible text, number, select and date field are all empty
- **THEN** each one is `null` in the result

#### Scenario: Trimmed text

- **WHEN** a text field holds " Ana " and another holds " "
- **THEN** the result has "Ana" and `null`

#### Scenario: Unchecked checkbox

- **WHEN** a visible checkbox is unchecked
- **THEN** the result has `false`

#### Scenario: Values kept as typed

- **WHEN** a number holds 0, a date holds "2026-01-15" and a select holds "company"
- **THEN** the result has `0`, "2026-01-15" and "company"

#### Scenario: Unknown option

- **WHEN** the application sets a select's value to "other", which is not one of its options
- **THEN** the result has `null` for it

#### Scenario: The model is not changed

- **WHEN** the result is built while a text field holds " Ana "
- **THEN** the model still holds " Ana "
