# form-definition Specification

## Purpose

Defines the versioned JSON form definition the engine accepts, and how the engine checks an untrusted definition and reports every problem before anything is built or rendered from it.

## Requirements

### Requirement: Definition is validated before use

The engine SHALL validate a definition, given as a JSON string or an already parsed value, before returning it. The result MUST be either a valid, typed definition or a list of issues, never both. An invalid definition MUST NOT yield any definition object.

#### Scenario: Valid definition is returned

- **WHEN** the engine validates the customer-signup example from `docs/definition-contract.md`
- **THEN** the result is valid and carries the typed definition
- **AND** the result carries no issues

#### Scenario: Invalid definition yields only issues

- **WHEN** the engine validates a definition with one field whose `kind` is `"color"`
- **THEN** the result is invalid and carries at least one issue
- **AND** the result carries no definition

#### Scenario: Malformed JSON text

- **WHEN** the engine validates the string `{"schemaVersion": 1,`
- **THEN** the result is invalid with one issue whose code says the JSON could not be parsed

### Requirement: Every issue has a path and a reason

Each issue SHALL carry the location as a list of keys and indexes, the same location as readable text (for example `fields[1].visibleWhen.field`), a stable code and a human-readable message in English. Issues about the root use an empty path.

#### Scenario: Issue points at the offending property

- **WHEN** the second field's `visibleWhen.field` names a field that does not exist
- **THEN** the issue path is `["fields", 1, "visibleWhen", "field"]`
- **AND** its readable path is `fields[1].visibleWhen.field`
- **AND** its message names the missing field

### Requirement: All problems are reported together

The engine SHALL report every shape problem it finds, not only the first. When the shape is valid, it SHALL then report every semantic problem (references, types, rules, cycles), again all of them. Semantic checks MUST NOT run on a definition whose shape is invalid.

#### Scenario: Several shape problems at once

- **WHEN** a definition has a field without `label` and another field with an unknown `kind`
- **THEN** the result carries one issue for each of the two fields

#### Scenario: Several semantic problems at once

- **WHEN** a definition has two fields named `email` and a condition referencing the missing field `age`
- **THEN** the result carries an issue for the duplicate name and an issue for the missing reference

### Requirement: Schema version is checked

A definition SHALL declare `schemaVersion`. The engine SHALL accept version `1` and MUST reject a missing, non-integer or unsupported version with an issue that names the versions it supports.

#### Scenario: Unsupported version

- **WHEN** a definition declares `"schemaVersion": 2`
- **THEN** the result is invalid with an issue at `schemaVersion` saying that only version 1 is supported

#### Scenario: Missing version

- **WHEN** a definition has no `schemaVersion`
- **THEN** the result is invalid with an issue at `schemaVersion`

### Requirement: Unknown properties are rejected

Every object in the definition SHALL accept only the properties the contract declares. Any other property MUST be rejected with an issue at that property, including properties that belong to features not yet supported (`lookup`, `templates`, `copyFrom`, `source`).

#### Scenario: Unknown property on a field

- **WHEN** a text field has the property `placeholderHtml`
- **THEN** the result is invalid with an issue at `fields[i].placeholderHtml` saying the property is not allowed

#### Scenario: Not-yet-supported feature

- **WHEN** a text field has a `lookup` object
- **THEN** the result is invalid with an issue at `fields[i].lookup`

### Requirement: Root properties

The root SHALL require `schemaVersion`, `id` (non-empty) and `fields` (a non-empty list), and MAY have a non-empty `title`.

#### Scenario: Empty field list

- **WHEN** a definition has `"fields": []`
- **THEN** the result is invalid with an issue at `fields`

### Requirement: Field kinds

Each field SHALL declare a `kind` of `text`, `number`, `select`, `checkbox`, `date` or `group`, a `name` and a non-empty `label`, and MAY declare a non-empty `hint`. Value fields MAY declare `sensitive`. A `group` SHALL contain a non-empty `fields` list and MAY declare only `visibleWhen` besides the common properties.

#### Scenario: Group with nested fields

- **WHEN** a definition has a group `address` containing a text field `street`
- **THEN** the result is valid

#### Scenario: Required on a group

- **WHEN** a group declares `"required": true`
- **THEN** the result is invalid with an issue at that group's `required`

### Requirement: Field names

A field `name` SHALL start with a letter and contain only letters, digits and underscores. Names MUST be unique among the fields of the same group, and among the root fields.

#### Scenario: Duplicate name in the same scope

- **WHEN** two root fields are named `email`
- **THEN** the result is invalid with an issue at the second field's `name`

#### Scenario: Same name in different groups

- **WHEN** groups `contractor` and `holder` each contain a field named `cpf`
- **THEN** the result is valid

#### Scenario: Invalid name characters

- **WHEN** a field is named `full-name`
- **THEN** the result is invalid with an issue at that field's `name`

### Requirement: Select options

A `select` field SHALL declare a non-empty `options` list. Each option SHALL have a `value` (string or number) and a non-empty `label`, and option values MUST be unique within the field.

#### Scenario: Duplicate option value

- **WHEN** a select has two options with the value `"company"`
- **THEN** the result is invalid with an issue at the second option's `value`

### Requirement: Field references resolve

Every field reference (in a condition, `is`, `valueFrom`) SHALL resolve to an existing field. A dotted reference such as `contractor.cpf` resolves from the root. A plain name resolves to the nearest field with that name, looking first among the referring field's siblings, then in each enclosing scope up to the root.

#### Scenario: Missing reference

- **WHEN** a `visibleWhen` references `personTyp` and no such field exists
- **THEN** the result is invalid with an issue at that `visibleWhen.field` naming `personTyp`

#### Scenario: Sibling reference inside a group

- **WHEN** a field inside group `holder` references `cpf`, and both `holder` and `contractor` contain `cpf`
- **THEN** the reference resolves to `holder.cpf`

#### Scenario: Path reference from outside a group

- **WHEN** a root field references `contractor.cpf`
- **THEN** the reference resolves to the `cpf` field inside group `contractor`

### Requirement: Condition shape

A condition SHALL be exactly one of the following:

- a comparison: `field` and `op`, plus `value` when the operator takes one;
- a rule result: `field` and `is`, where `is` is `visible` or `required`;
- a composite: `all` or `any` with at least two conditions.

`visibleWhen`, `requiredWhen` and a value rule's `when` SHALL accept any condition.

#### Scenario: Composite with one item

- **WHEN** a `requiredWhen` is `{ "any": [ { "field": "revenue", "op": "greaterThan", "value": 100000 } ] }`
- **THEN** the result is invalid with an issue at `requiredWhen.any` saying a composite needs at least two items

#### Scenario: Composite example from the docs

- **WHEN** the engine validates the state tax ID example from `docs/validation-rules.md`, together with fields `personType`, `revenue` and `contractEnd`
- **THEN** the result is valid

### Requirement: Composite depth limit

Composites SHALL nest at most 5 levels deep. A deeper composite MUST be rejected at the first composite beyond the limit.

#### Scenario: Composite too deep

- **WHEN** a `visibleWhen` nests composites 6 levels deep
- **THEN** the result is invalid with an issue at the sixth-level composite

### Requirement: Condition targets fit the referenced field

A comparison condition SHALL use an operator allowed for the referenced field's kind, with a value of the type that kind requires. A condition MUST NOT compare a group's value. `is: "required"` MUST NOT target a group. For a select, `equals`, `notEquals`, `in` and `notIn` values MUST be among its option values.

#### Scenario: Value outside the select options

- **WHEN** a condition is `{ "field": "personType", "op": "equals", "value": "companny" }` and `personType` has the options `person` and `company`
- **THEN** the result is invalid with an issue at that condition's `value`

#### Scenario: Wrong value type

- **WHEN** a condition compares the number field `revenue` with `"op": "greaterThan", "value": "100000"`
- **THEN** the result is invalid with an issue at that condition's `value`

### Requirement: Cycles between conditions are rejected

Visibility and required conditions SHALL NOT depend on themselves, directly or indirectly. A field's visibility depends on its group's visibility and on the visibility of every field its `visibleWhen` reads. Its required state depends on its own visibility and on what its `requiredWhen` reads. Every cycle MUST be reported with its path, such as `a:visible → b:visible → a:visible`.

#### Scenario: Two fields hide each other

- **WHEN** field `a` is visible when `b` equals `"x"`, and `b` is visible when `a` equals `"y"`
- **THEN** the result is invalid with an issue whose message contains `a:visible → b:visible → a:visible`

#### Scenario: Self reference

- **WHEN** field `a` is required when `{ "field": "a", "is": "required" }`
- **THEN** the result is invalid with an issue reporting the cycle `a:required → a:required`

#### Scenario: Chain without a cycle

- **WHEN** `b` is visible when `a` is filled with `"x"`, and `c` is required when `b` is visible
- **THEN** the result is valid

### Requirement: Value rules allowed per field kind

Each value rule SHALL be allowed only for the kinds of its family in `docs/validation-rules.md`:

- comparison and `between`: number, date;
- `equals`, `notEquals` and `validator`: text, number, select, checkbox, date;
- `in`, `notIn`: text, number, select;
- length and `format`: text;
- precision: number;
- `accepted`: checkbox.

Other combinations, and any rule on a group, MUST be rejected.

#### Scenario: multipleOf on a date

- **WHEN** a date field has the rule `{ "op": "multipleOf", "value": 5 }`
- **THEN** the result is invalid with an issue at that rule's `op`

#### Scenario: Legal guardian example

- **WHEN** the engine validates the `legalGuardianAge` example from `docs/validation-rules.md`
- **THEN** the result is valid

### Requirement: Rule values are well-formed

Each rule's value SHALL fit its operator and field kind:

- numbers for number fields;
- `YYYY-MM-DD` dates or `"today"` for date fields;
- non-negative integers for lengths and `maxDecimals`;
- a positive `multipleOf`;
- `between` with `[min, max]` where min ≤ max;
- a non-empty list for `in` and `notIn`;
- `format` set to one of `email`, `phone`, `url`, `letters`, `digits`, `cpf`, `cnpj` or `cep`.

`integer` and `accepted` take no value.

#### Scenario: in without a list

- **WHEN** a text field has the rule `{ "op": "in" }`
- **THEN** the result is invalid with an issue at that rule's `value`

#### Scenario: between in the wrong order

- **WHEN** a number field has the rule `{ "op": "between", "value": [10, 1] }`
- **THEN** the result is invalid with an issue at that rule's `value`

#### Scenario: Relative date

- **WHEN** a date field has the rule `{ "op": "lessOrEqual", "value": "today" }`
- **THEN** the result is valid

### Requirement: Readings and cross-field values

A rule MAY declare `read: "age"` only on a date field, and then compares numbers. A comparison rule MAY replace `value` with `valueFrom`, naming another field of the same kind (and not itself). A rule MUST NOT declare both `value` and `valueFrom`.

#### Scenario: Age from date of birth

- **WHEN** a date field has the rule `{ "read": "age", "op": "greaterOrEqual", "value": 18 }`
- **THEN** the result is valid

#### Scenario: age on a number field

- **WHEN** a number field has a rule with `"read": "age"`
- **THEN** the result is invalid with an issue at that rule's `read`

#### Scenario: End date after start date

- **WHEN** date field `endDate` has the rule `{ "op": "greaterThan", "valueFrom": "startDate" }` and `startDate` is a date field
- **THEN** the result is valid

#### Scenario: valueFrom of another kind

- **WHEN** a date field's rule has `"valueFrom"` naming a text field
- **THEN** the result is invalid with an issue at that rule's `valueFrom`

### Requirement: Custom messages

A value rule MAY declare a non-empty `message`. A field SHALL accept a non-empty `requiredMessage` only when it also declares `required` or `requiredWhen`.

#### Scenario: requiredMessage without a required rule

- **WHEN** a field declares `requiredMessage` but neither `required` nor `requiredWhen`
- **THEN** the result is invalid with an issue at that field's `requiredMessage`

### Requirement: Custom validators are referenced by name

A custom rule SHALL name a validator registered by the application (`{ "validator": "<name>" }`) and MUST NOT carry code. When the application supplies the list of registered names, an unregistered name MUST be rejected. When it does not, any well-formed name is accepted.

#### Scenario: Unregistered validator

- **WHEN** the application registered `cpf`, and a rule is `{ "validator": "cnh" }`
- **THEN** the result is invalid with an issue at that rule's `validator` naming `cnh`

### Requirement: Regular expressions are rejected

The definition SHALL NOT accept regular expressions anywhere. A `pattern` or `regex` property MUST be rejected with a message explaining that regular expressions are not allowed and pointing to `format` or a named validator.

#### Scenario: Pattern rule

- **WHEN** a text field has the rule `{ "op": "pattern", "value": "^(a+)+$" }`
- **THEN** the result is invalid with an issue saying regular expressions are not allowed

#### Scenario: regex property on a field

- **WHEN** a text field has the property `"regex": "[0-9]+"`
- **THEN** the result is invalid with an issue at that property saying regular expressions are not allowed

### Requirement: Resource limits

Before checking the shape, the engine SHALL enforce limits and stop at the first one exceeded. The defaults are:

- JSON text up to 1,000,000 characters;
- nesting up to 32 levels;
- up to 500 fields in total, counting groups and nested fields;
- up to 1,000 options per select.

The application MAY override each limit.

#### Scenario: Too many fields

- **WHEN** a definition has 501 fields
- **THEN** the result is invalid with one issue saying the 500-field limit was exceeded, and no shape issues

#### Scenario: Deep nesting

- **WHEN** the input nests objects 10,000 levels deep
- **THEN** the result is invalid with an issue about the nesting limit, and validation does not overflow the stack

#### Scenario: Overridden limit

- **WHEN** the application sets the field limit to 1,000 and the definition has 600 fields
- **THEN** the field-count limit does not reject the definition
