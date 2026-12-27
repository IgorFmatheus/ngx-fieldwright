# Spec Delta

## MODIFIED Requirements

### Requirement: Value rules are checked against the current value

The engine SHALL check each field's value rules whenever the field's value changes, and report an error for every rule the current value breaks. A field whose value is empty (an empty or whitespace-only string, or null) SHALL report no value-rule error. A checkbox is never empty for value rules: `false` is a value. A hidden field SHALL report no value-rule error.

#### Scenario: A broken rule reports an error

- **WHEN** a number field has the rule `{ "op": "lessOrEqual", "value": 120 }` and its value is 130
- **THEN** the field reports one error for that rule

#### Scenario: The error clears when the value becomes valid

- **WHEN** the same field's value changes from 130 to 100
- **THEN** the field reports no error

#### Scenario: An empty field reports no value rule

- **WHEN** a text field with `{ "op": "minLength", "value": 3 }` and `{ "op": "format", "value": "email" }` is empty
- **THEN** the field reports no error

#### Scenario: A whitespace-only field reports no value rule

- **WHEN** the same field holds " "
- **THEN** the field reports no value-rule error

#### Scenario: Fields inside groups are checked

- **WHEN** a text field inside a group breaks one of its rules
- **THEN** the error is reported on that nested field

### Requirement: Conditional rules

A rule with `when` SHALL apply only while its condition holds; otherwise it reports nothing. A condition compares another field's value with the value-rule operators, `is` reads another field's visible or required state, and `all` and `any` combine conditions. A field whose value is empty, or that is hidden, SHALL never satisfy a comparison, including `notEquals` and `notIn`. References resolve as in the definition contract.

#### Scenario: The condition holds

- **WHEN** a text field `taxId` has `{ "op": "minLength", "value": 9, "when": { "field": "personType", "op": "equals", "value": "company" } }`, `personType` is "company", and `taxId` is "123"
- **THEN** `taxId` reports the length error

#### Scenario: The condition does not hold

- **WHEN** `personType` is "person" and `taxId` is "123"
- **THEN** `taxId` reports no error

#### Scenario: The rule reacts to the other field

- **WHEN** `personType` changes from "person" to "company" while `taxId` stays "123"
- **THEN** `taxId` starts reporting the length error

#### Scenario: Composite condition

- **WHEN** a rule's `when` is `{ "any": [{ "field": "revenue", "op": "greaterThan", "value": 100000 }, { "field": "contractType", "op": "equals", "value": "fixedTerm" }] }`
- **THEN** the rule applies when revenue is 200000 or the contract is fixed-term, and not when revenue is 10000 and the contract is open-ended

#### Scenario: An empty field never satisfies a condition

- **WHEN** a rule's `when` is `{ "field": "personType", "op": "notEquals", "value": "company" }` and `personType` is empty
- **THEN** the rule does not apply

#### Scenario: A hidden field never satisfies a condition

- **WHEN** a rule's `when` is `{ "field": "personType", "op": "equals", "value": "company" }`, `personType` holds "company" but is hidden
- **THEN** the rule does not apply
