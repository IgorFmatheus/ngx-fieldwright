# Spec Delta

## MODIFIED Requirements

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
