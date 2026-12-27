# demo-playground Specification

## Purpose

The demo application: a JSON editor with the definition's issues, a live preview of the form, the model and the submitted value, and example definitions to start from.

## Requirements

### Requirement: Editor and issues

The demo SHALL offer a text editor holding a definition as JSON. On every change it SHALL parse the text and list either "valid" or every issue with its path and message. Text that is not JSON SHALL be reported as one issue.

#### Scenario: A broken definition

- **WHEN** the user deletes a field's `label`
- **THEN** the issues list shows the issue at that field's `label`

#### Scenario: Not JSON

- **WHEN** the text is `{ "fields": [`
- **THEN** the issues list shows that the text is not valid JSON

### Requirement: Live preview

The demo SHALL render the form of the last valid definition next to the editor, and rebuild it when the definition becomes valid again. It SHALL show the current model and, after a successful submit, the submitted value.

#### Scenario: Editing a label

- **WHEN** the user changes a field's label in the editor
- **THEN** the preview shows the new label

#### Scenario: An invalid edit keeps the last form

- **WHEN** the definition becomes invalid
- **THEN** the preview keeps the last valid form and marks it as out of date

#### Scenario: Submitted value

- **WHEN** the user fills in the preview and submits it
- **THEN** the demo shows the submitted value

### Requirement: Examples

The demo SHALL offer example definitions to load into the editor, including one with all five kinds and one group, and the state tax ID example.

#### Scenario: Loading an example

- **WHEN** the user picks the state tax ID example
- **THEN** the editor holds its JSON and the preview shows its form
