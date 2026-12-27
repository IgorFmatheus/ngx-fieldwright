# value-rules Specification

## Purpose

Defines how a valid form definition becomes a form whose field values are checked against their value rules, which message each failed rule reports, and when a conditional rule applies.

## Requirements

### Requirement: Initial form value

The engine SHALL build the initial value of a form from a valid definition. The value has one entry per field, keyed by the field name. A group's entry is an object holding the entries of its own fields. Each value field starts empty: text and date start as an empty string, number and select start as null, and checkbox starts as false. Dates are held as `YYYY-MM-DD` strings.

#### Scenario: One entry per field, nested for groups

- **WHEN** the initial value is built for a definition with a text field `name` and a group `address` containing a text field `cep`
- **THEN** the value is `{ "name": "", "address": { "cep": "" } }`

#### Scenario: Empty value per kind

- **WHEN** the initial value is built for a definition with one field of each value kind
- **THEN** text and date are `""`, number and select are `null`, and checkbox is `false`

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

### Requirement: Comparison and range rules

The engine SHALL apply `greaterThan`, `greaterOrEqual`, `lessThan` and `lessOrEqual` to number and date fields, and `between` to the same kinds with both limits inclusive. Dates are compared as calendar days. The value `"today"` SHALL mean the current date supplied by the application.

#### Scenario: Number limits

- **WHEN** a number field has `{ "op": "greaterOrEqual", "value": 18 }`
- **THEN** 18 and 40 are accepted, and 17 is rejected

#### Scenario: Strict limits

- **WHEN** a number field has `{ "op": "greaterThan", "value": 0 }`
- **THEN** 0.5 is accepted, and 0 is rejected

#### Scenario: Range is inclusive

- **WHEN** a number field has `{ "op": "between", "value": [1, 10] }`
- **THEN** 1 and 10 are accepted, and 0 and 11 are rejected

#### Scenario: No future date

- **WHEN** today is 2026-12-27 and a date field has `{ "op": "lessOrEqual", "value": "today" }`
- **THEN** 2026-12-27 is accepted, and 2026-12-28 is rejected

#### Scenario: Date range with today

- **WHEN** today is 2026-12-27 and a date field has `{ "op": "between", "value": ["2026-01-01", "today"] }`
- **THEN** 2026-06-15 is accepted, and 2025-12-31 is rejected

### Requirement: Equality and list rules

The engine SHALL apply `equals` and `notEquals` to every value kind, and `in` and `notIn` to text, number and select fields. Text comparison is exact and case-sensitive. Date equality compares calendar days, with `"today"` meaning the supplied current date.

#### Scenario: Equality on a checkbox

- **WHEN** a checkbox field has `{ "op": "equals", "value": true }`
- **THEN** true is accepted, and false is rejected

#### Scenario: Inequality on text

- **WHEN** a text field has `{ "op": "notEquals", "value": "admin" }`
- **THEN** "Admin" is accepted, and "admin" is rejected

#### Scenario: Allowed list

- **WHEN** a select field has `{ "op": "in", "value": ["a", "b"] }`
- **THEN** "a" is accepted, and "c" is rejected

#### Scenario: Forbidden list

- **WHEN** a number field has `{ "op": "notIn", "value": [13, 666] }`
- **THEN** 7 is accepted, and 13 is rejected

### Requirement: Length rules

The engine SHALL apply `minLength`, `maxLength` and `exactLength` to text fields, counting characters (Unicode code points), so an accented letter or an emoji counts as one character.

#### Scenario: Minimum length

- **WHEN** a text field has `{ "op": "minLength", "value": 3 }`
- **THEN** "Ana" is accepted, and "Al" is rejected

#### Scenario: Maximum length

- **WHEN** a text field has `{ "op": "maxLength", "value": 5 }`
- **THEN** "Maria" is accepted, and "Marina" is rejected

#### Scenario: Exact length counts characters

- **WHEN** a text field has `{ "op": "exactLength", "value": 4 }`
- **THEN** "João" and "ab😀d" are accepted, and "Joã" is rejected

### Requirement: Format rules

The engine SHALL apply `format` to text fields using checks built into the engine, never a pattern from the definition. **email** needs one `@`, text before it, a dotted domain after it and no spaces; **url** is an absolute `http` or `https` address with a host; **letters** allows letters of any alphabet and spaces; **digits** allows only 0 to 9. Phone, CEP, CPF and CNPJ follow in the next two requirements.

#### Scenario: Each format has an accepted and a rejected value

- **WHEN** a text field has a `format` rule for each format
- **THEN** these values are accepted and rejected:

  | Format  | Accepted                | Rejected             |
  | ------- | ----------------------- | -------------------- |
  | email   | `ana@example.com`       | `ana@example`        |
  | phone   | `+55 11 91234-5678`     | `91234-5678`         |
  | url     | `https://example.com/a` | `ftp://example.com`  |
  | letters | `Ana Luíza`             | `Ana2`               |
  | digits  | `0123`                  | `12a`                |
  | cpf     | `529.982.247-25`        | `529.982.247-24`     |
  | cnpj    | `11.222.333/0001-81`    | `11.222.333/0001-80` |
  | cnpj    | `12.ABC.345/01DE-35`    | `12.ABC.345/01DE-34` |
  | cep     | `01310-100`             | `0131-0100`          |

### Requirement: Phone and CEP formats

The engine SHALL accept as **phone** an international number in E.164 form: `+`, a country code that does not start with 0, and 8 to 15 digits in total, ignoring spaces, parentheses, dots and hyphens. It SHALL accept as **cep** 8 digits, bare or masked as `00000-000`.

#### Scenario: International phone numbers

- **WHEN** a text field has `{ "op": "format", "value": "phone" }`
- **THEN** "+55 (11) 91234-5678" and "+1 415-555-0100" are accepted, and "(11) 91234-5678" (no country code), "+0 123 4567" and "+55 1234567890123456" are rejected

### Requirement: CPF and CNPJ check digits

The engine SHALL accept as **cpf** 11 digits, bare or masked as `000.000.000-00`, and as **cnpj** 14 characters, bare or masked as `00.000.000/0000-00`, where the first 12 may be digits or upper-case letters (the alphanumeric CNPJ) and the last 2 are digits. Both SHALL have valid check digits, and a value made of one repeated character is rejected.

#### Scenario: Repeated digits are not a valid CPF

- **WHEN** a text field has `{ "op": "format", "value": "cpf" }`
- **THEN** "111.111.111-11" is rejected

#### Scenario: Bare and masked forms

- **WHEN** a text field has `{ "op": "format", "value": "cpf" }`
- **THEN** "52998224725" and "529.982.247-25" are both accepted

### Requirement: Precision rules

The engine SHALL apply `integer`, `maxDecimals` and `multipleOf` to number fields. `maxDecimals` counts the decimal places of the number as written in its shortest decimal form. `multipleOf` SHALL give exact answers for decimal steps, so 0.3 is a multiple of 0.1.

#### Scenario: Whole number

- **WHEN** a number field has `{ "op": "integer" }`
- **THEN** 3 is accepted, and 3.5 is rejected

#### Scenario: Decimal places

- **WHEN** a number field has `{ "op": "maxDecimals", "value": 2 }`
- **THEN** 1.25 is accepted, and 1.255 is rejected

#### Scenario: Decimal step

- **WHEN** a number field has `{ "op": "multipleOf", "value": 0.1 }`
- **THEN** 0.3 is accepted, and 0.35 is rejected

### Requirement: Acceptance rule

The engine SHALL apply `accepted` to checkbox fields: the value must be true.

#### Scenario: Accepted terms

- **WHEN** a checkbox field has `{ "op": "accepted" }`
- **THEN** true is accepted, and false is rejected

### Requirement: Age reading

A rule with `"read": "age"` on a date field SHALL compare the number of whole years between the date and the current date supplied by the application. A person turns a year older on their birthday. Someone born on 29 February turns a year older on 1 March in years without that day.

#### Scenario: Eighteen today

- **WHEN** today is 2026-12-27 and a date field has `{ "read": "age", "op": "greaterOrEqual", "value": 18 }`
- **THEN** 2008-12-27 is accepted, and 2008-12-28 is rejected

#### Scenario: Born on 29 February

- **WHEN** a date field holds 2008-02-29 and has `{ "read": "age", "op": "greaterOrEqual", "value": 18 }`
- **THEN** the rule is rejected on 2026-02-28 and accepted on 2026-03-01

### Requirement: Named custom validators

The application SHALL be able to register custom validators by name, each with a check on the field value and a default message. A rule `{ "validator": "<name>" }` SHALL apply the registered check, using the rule's `message` when present, otherwise the registered message. Building a form for a definition that names an unregistered validator SHALL fail with an error naming it, before any form exists.

#### Scenario: Registered validator

- **WHEN** the application registers `evenNumber` with the message "{label} must be even", and a number field labelled "Seats" has `{ "validator": "evenNumber" }` and the value 3
- **THEN** the field reports "Seats must be even"

#### Scenario: Custom message wins

- **WHEN** the same rule has `"message": "Choose an even number of seats"`
- **THEN** the field reports "Choose an even number of seats"

#### Scenario: Unregistered validator

- **WHEN** a form is built for a definition naming `cnh` and the application registered no `cnh`
- **THEN** building fails with an error that names "cnh"

### Requirement: Messages

Each failed rule SHALL report its own message: the rule's `message` when present, otherwise the engine's default message for the operator, in English. A field SHALL report one message per failed rule, in definition order.

#### Scenario: Custom message

- **WHEN** a number field labelled "Legal guardian's age" has `{ "op": "greaterOrEqual", "value": 18, "message": "The legal guardian must be 18 or older" }` and the value 16
- **THEN** the field reports "The legal guardian must be 18 or older"

#### Scenario: Default message

- **WHEN** a number field labelled "Age" has `{ "op": "greaterOrEqual", "value": 18 }` and the value 16
- **THEN** the field reports "Age must be at least 18"

#### Scenario: Default message for a format

- **WHEN** a text field labelled "Document" has `{ "op": "format", "value": "cpf" }` and an invalid CPF
- **THEN** the field reports "Document is not a valid CPF"

#### Scenario: Several messages, in definition order

- **WHEN** a text field has `minLength` 8 followed by `format` digits, and the value is "abc"
- **THEN** the field reports two messages, the length message first

### Requirement: Readable default messages

Default messages SHALL read as plain sentences for each case: comparisons with `"today"` use their own wording (such as "{label} cannot be a future date"), checkbox equality speaks of checked and unchecked, a select value is shown by its option label, numbers use the locale's number format, text values are quoted, and the unit is singular when the number is 1.

#### Scenario: Today wording

- **WHEN** a date field labelled "Birth date" has `{ "op": "lessOrEqual", "value": "today" }` and a future value
- **THEN** the field reports "Birth date cannot be a future date"

#### Scenario: Select shows the option label

- **WHEN** a select field labelled "Plan" with the option `{ "value": "p1", "label": "Basic" }` has `{ "op": "notEquals", "value": "p1" }` and the value "p1"
- **THEN** the field reports "Plan cannot be Basic"

#### Scenario: Checkbox equality

- **WHEN** a checkbox labelled "Newsletter" has `{ "op": "equals", "value": false }` and is checked
- **THEN** the field reports "Newsletter must be unchecked"

#### Scenario: Number format and singular unit

- **WHEN** the locale is `en-US`, a number field labelled "Revenue" has `{ "op": "lessOrEqual", "value": 100000 }` and the value 200000, and a text field labelled "Initial" has `{ "op": "maxLength", "value": 1 }` and the value "AB"
- **THEN** the fields report "Revenue must be at most 100,000" and "Initial must have at most 1 character"

#### Scenario: Text values are quoted

- **WHEN** a text field labelled "Username" has `{ "op": "notEquals", "value": "admin" }` and the value "admin"
- **THEN** the field reports "Username cannot be "admin""

### Requirement: Message variables

Messages SHALL replace `{label}` with the field label and `{value}` with the rule's value: a list joined with commas, a `between` value as "{min} and {max}", a format by its display name (such as "CPF"), a date in the locale's date format, and `"today"` as "today". The result is plain text; replaced values are never interpreted as markup or expanded again.

#### Scenario: Date in the locale's format

- **WHEN** the locale is `en-US`, a date field labelled "Start" has `{ "op": "greaterOrEqual", "value": "2026-01-15" }`, and its value is earlier
- **THEN** the field reports "Start must be on or after 1/15/2026"

#### Scenario: Variables in a custom message

- **WHEN** a text field labelled "Nickname" has `{ "op": "maxLength", "value": 10, "message": "{label}: up to {value} characters" }` and a longer value
- **THEN** the field reports "Nickname: up to 10 characters"

#### Scenario: Markup stays text

- **WHEN** a field label is `<b>Name</b>` and a default message uses `{label}`
- **THEN** the message contains the characters `<b>Name</b>` unchanged, as text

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

### Requirement: Today is supplied by the application

The engine SHALL take the current date from the application, as a `YYYY-MM-DD` value or a signal holding one; when the signal changes, the rules that depend on today are checked again. It SHALL NOT read the system clock on its own, so the same definition and values always give the same result.

#### Scenario: Deterministic today

- **WHEN** a form is built with today set to 2030-01-01 and a date field has `{ "op": "lessOrEqual", "value": "today" }`
- **THEN** 2029-12-31 is accepted regardless of the system clock

#### Scenario: Today changes while the form is open

- **WHEN** today is a signal holding 2026-12-27, a date field with `{ "op": "lessOrEqual", "value": "today" }` holds 2026-12-28, and the signal changes to 2026-12-28 without the field changing
- **THEN** the field reports an error before the change and none after it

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
