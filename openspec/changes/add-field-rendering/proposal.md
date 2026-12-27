# Proposal

## Why

The core (RF-02 to RF-05) validates and compiles a definition, but nothing is drawn yet. **RF-01** requires the five field kinds and groups to render, and a definition with all of them to work with the keyboard alone. This is stage 3 of the roadmap, the first public demo, so the demo also gets its JSON editor with a live preview.

## What Changes

- **`<fw-form>`**, the library's form component:
  - it receives the result of `createForm` and draws every field of the definition, in order;
  - it projects the application's own buttons, handles submission and emits `(submitted)` with the value only when the form is valid.
- **Angular Material** draws the fields: `mat-form-field` with `matInput` for text, number and date (with `mat-datepicker`), `mat-select` and `mat-checkbox`. A group is a `<fieldset>` with a `<legend>`. Material becomes a peer dependency of the library (ADR 0006).
- **Each field shows**:
  - its label, with the required marker while the field is required;
  - its hint;
  - its error messages, all of them, linked with `aria-describedby`.
- **When errors appear:** after the user leaves the field, or after a submit attempt. On submit, every field is marked as touched and focus moves to the first field with an error, in definition order.
- **Hidden fields are not rendered**; their values stay in the model (RF-04).
- **Dates** are stored as `YYYY-MM-DD` text, as the engine expects. The picker shows them in the locale's format.
- **`createForm` also returns the definition**, so `<fw-form [form]="compiled">` needs nothing else.
- **The demo** becomes a playground:
  - a JSON editor (a plain textarea) with the definition's issues listed below it;
  - the live form next to it, rebuilt on every valid change;
  - the current model and the submitted value;
  - a few example definitions to start from.
  - Editor state lives in a SignalStore.
- **End-to-end tests**:
  - a definition with the five kinds and one group is filled in and submitted with the keyboard alone;
  - axe finds no WCAG 2.2 AA violation in the demo.

### Out of scope

- **New field kinds** and a public kind registry: RF-08. The renderer picks components through an internal map that RF-08 opens up.
- **`toPayload()`**: RF-10. `(submitted)` emits the raw model for now; hidden values included.
- **Undo, redo and history** in the editor, a syntax-highlighting editor, and saving definitions.
- **`sensitive` fields** render as ordinary fields; what they change (drafts, logs) is RF-09.
- **Remote options, lookups, rule explanations:** RF-06, RF-07, RF-12.

## Capabilities

### New Capabilities

- `form-rendering`: how a compiled form is drawn, shows its state and is submitted.
- `demo-playground`: the demo's editor, preview and examples.

### Modified Capabilities

None. `createForm` returning the definition adds to its result without changing existing behaviour.

## Impact

- **New code:** `projects/engine/src/lib/renderer/`; demo `projects/demo/src/app/`.
- **Dependencies:**
  - `@angular/material` and `@angular/cdk` 22, as peer dependencies of the library and dependencies of the workspace;
  - the demo uses a Material theme.
- **Docs:** ADR 0006 (Angular Material); `docs/architecture.md` gains "Rendering a form".
- **Public API:** `FwForm` component; `CompiledForm.definition`.
