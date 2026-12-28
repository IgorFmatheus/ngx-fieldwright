# form-rendering Specification

## Purpose

How a compiled form is drawn: one control per field kind, groups as fieldsets, each field's label, hint, required marker and errors, the moment errors appear, and submission with focus on the first error.

## Requirements

### Requirement: Field kinds

The form component SHALL render every field of the definition in definition order, with a control for its kind: a text box for `text`, a numeric box for `number`, a date box with a calendar picker for `date`, a single-choice list for `select` showing each option's label, and a checkbox for `checkbox`. Each control SHALL be bound to the field's value in the model in both directions.

#### Scenario: All five kinds

- **WHEN** a definition has one field of each value kind
- **THEN** the form shows a text box, a numeric box, a date box, a list and a checkbox, each with its label, in definition order

#### Scenario: Typing updates the model

- **WHEN** the user types "Ana" in the text field `name`
- **THEN** the model's `name` is "Ana"

#### Scenario: The model updates the control

- **WHEN** the application sets the model's `name` to "Bia"
- **THEN** the text box shows "Bia"

#### Scenario: Select shows labels and stores values

- **WHEN** a select has the option `{ "value": "company", "label": "Company" }` and the user picks "Company"
- **THEN** the model holds "company"

### Requirement: Dates as text

A date field SHALL store its value as `YYYY-MM-DD` text and show it in the application's date locale. An empty or unparseable entry SHALL store an empty value.

#### Scenario: Picking a date

- **WHEN** the user picks 15 January 2026 in an application with the date locale `en-US`
- **THEN** the model holds "2026-01-15" and the box shows 1/15/2026

#### Scenario: Clearing a date

- **WHEN** the user clears the date box
- **THEN** the model holds an empty value

### Requirement: Groups

A group SHALL render as a fieldset whose legend is the group's label, containing its fields, nested to any depth.

#### Scenario: A nested group

- **WHEN** group `address` with label "Address" contains a text field `cep`
- **THEN** the form shows a fieldset with the legend "Address" holding the CEP box, bound to `address.cep`

### Requirement: Label, hint and required marker

Each field SHALL show its label as the control's accessible name and its `hint`, when present, as a description linked to the control. A field SHALL show a required marker and be announced as required exactly while it is required.

#### Scenario: Hint

- **WHEN** a field has the hint "As printed on the card"
- **THEN** the hint is shown and is part of the control's accessible description

#### Scenario: Required marker follows the state

- **WHEN** `contractEnd` is required only for fixed-term contracts and the user switches between the two
- **THEN** the required marker and the required announcement appear and disappear with it

### Requirement: Errors

A field SHALL show every error message it has, in order, as text, linked to its control through `aria-describedby`, and mark the control as invalid. Messages SHALL appear only once the field has been touched (the user left it) or a submit was attempted.

#### Scenario: Not before leaving the field

- **WHEN** the user types one character in a field with `minLength` 3 and has not left it
- **THEN** no message is shown

#### Scenario: After leaving the field

- **WHEN** the user then leaves the field
- **THEN** "Name must have at least 3 characters" is shown and linked to the control

#### Scenario: Several messages

- **WHEN** a touched field breaks two rules
- **THEN** both messages are shown, in definition order

#### Scenario: Messages are text

- **WHEN** a message contains `<b>bold</b>`
- **THEN** it is shown literally, not as markup

### Requirement: Hidden fields

A hidden field or group SHALL NOT be rendered. Showing it again SHALL render it with the value it kept.

#### Scenario: Company name

- **WHEN** `companyName` holds "ACME" and is hidden, then shown again
- **THEN** it is absent while hidden and shows "ACME" when shown

### Requirement: Submission

The form component SHALL render the application's projected content (its buttons) inside the form. On submit it SHALL mark every field as touched. When the form is valid it SHALL emit the form's clean result, with no hidden or unknown fields; otherwise it SHALL emit nothing and move focus to the first field with an error, in definition order. Hidden fields SHALL NOT block submission.

#### Scenario: Valid submission

- **WHEN** every visible field is valid and the user presses the projected "Save" button
- **THEN** the form emits its value once

#### Scenario: Invalid submission

- **WHEN** the second and fourth fields are invalid and the user submits
- **THEN** nothing is emitted, both show their messages, and focus is on the second field

#### Scenario: Submit with Enter

- **WHEN** the user presses Enter in a text box of a valid form
- **THEN** the form emits its value

#### Scenario: Hidden values are not submitted

- **WHEN** `companyName` holds "ACME", is hidden, and the user submits a valid form
- **THEN** the emitted value has no `companyName` key

### Requirement: Keyboard and accessibility

Every control SHALL be reachable and operable with the keyboard alone, in definition order, and the rendered form SHALL meet WCAG 2.2 AA.

#### Scenario: Keyboard only

- **WHEN** a definition with the five kinds and one group is filled in and submitted using only the keyboard
- **THEN** the form emits the expected value

#### Scenario: Automated audit

- **WHEN** axe checks the rendered form, before and after a failed submit
- **THEN** it reports no WCAG 2.2 AA violation
