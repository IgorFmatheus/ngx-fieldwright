# Design

## Context

- `createForm(definition, options)` returns `{ model, form }`. Every field has Signal Forms state: `value`, `errors()` (with final `message`), `hidden()`, `required()`, `touched()`, `invalid()`.
- Angular Material 22.3 integrates with Signal Forms. Checked in the package:
  - `matInput`, `mat-select`, `mat-checkbox` and the datepicker input inject `FORM_FIELD`;
  - their error state comes from the bound field: invalid, and touched or the form submitted.
- Signal Forms offers:
  - `[formField]` to bind a control;
  - `submit(form, action)`, which marks every field as touched;
  - `focusBoundControl()` on a field state, to move focus to its control.

## Goals / Non-Goals

**Goals:**

- A form that renders any valid definition, accessible, with almost no glue between Material and Signal Forms.
- A demo good enough to show publicly.

**Non-Goals:**

- A public kind registry (RF-07).
- Our own theme.
- Editor history.

## Decisions

### 1. Components

`renderer/` contains:

- **`FwForm`** (`fw-form`):
  - input `form: CompiledForm`, output `submitted`;
  - renders a `<form novalidate>` with the fields and an `<ng-content>` for the buttons.
- **`FwFieldList`:** iterates a list of field definitions with the matching field trees.
  - It skips hidden ones with `@if (!state.hidden())`.
  - It dispatches on `kind` through an internal map from kind to component, so RF-07 only needs to make the map public.
- **One component per kind:** `FwTextField`, `FwNumberField`, `FwDateField`, `FwSelectField`, `FwCheckboxField`, `FwGroup`. Each receives `field` (the definition) and `tree` (its `FieldTree`).

Each list reads its children by name from its parent's field tree (`tree[field.name]`), so no dotted-path lookup is needed in the renderer.

### 2. Material wiring

- **Text, number, date and select** sit in `mat-form-field`:
  - `<mat-label>` holds the label, `<mat-hint>` the hint, and `<mat-error>` one entry per error message;
  - `mat-form-field` adds the hint and error ids to the control's `aria-describedby`, and shows the required marker from the control's `required`, which comes from the bound field;
  - number uses `type="number"`, with Signal Forms' native parsing (empty becomes `null`).
- **Checkbox** is not a form-field control. `FwCheckboxField` shows the hint and errors itself:
  - errors appear under the same condition as the other fields: touched or submitted;
  - the ids go into `mat-checkbox`'s `aria-describedby`;
  - `aria-required` follows `required()`.
- **Group:** `<fieldset>` with `<legend>{{ label }}</legend>` and its hint as a paragraph linked by `aria-describedby`.
- **Messages** are interpolated text (`{{ }}`), never `innerHTML`.

### 3. Dates

Material's `DateAdapter` produces `Date`; the model holds `YYYY-MM-DD`.

- `FwDateInput` is a small custom control implementing `FormValueControl<string>`; `FwDateField` binds it with `[formField]`.
- It is bound with `[formField]`. It keeps a `Date | null` view of the value, converting with UTC-free local dates:
  - `new Date(y, m - 1, d)` in;
  - `getFullYear()`, `getMonth()` and `getDate()` out.
- Its inner `matInput` only reads `FORM_FIELD` from its own element, so the control passes the field's `required` to it and drives its error state with an `ErrorStateMatcher` (invalid and touched) plus an effect calling `updateErrorState()`. Checked first (task 1.2).
- It always uses the native date adapter (provided on the control), so an application's other adapter cannot break the conversion; the display locale comes from `MAT_DATE_LOCALE`.

### 4. Submission and focus

On `submit`, `FwForm` calls `submit(form, { action })`, which marks every field as touched.

- **Valid:** `submitted` emits `form().value()`.
- **Invalid:** it walks the definition in order, skipping hidden fields, and calls `focusBoundControl()` on the first field whose state is invalid.

Enter in a text box submits through the native form.

### 5. `CompiledForm.definition`

`createForm` returns the definition it compiled, so a single object carries everything the renderer needs. This is additive.

### 6. Demo

- **`EditorStore`** (SignalStore). State: `text`. Computed:
  - `parsed`, from `JSON.parse` and then `parseDefinition`;
  - `issues`;
  - `lastValid`.
- **The compiled form is rebuilt** when `lastValid` changes. `today` comes from the clock in the demo (the engine never reads it).
- **Layout:** editor and issues on the left; preview, model and submitted value on the right. The page stacks the two panes on narrow screens.
- **Examples** live in `projects/demo/src/app/examples.ts`: "All kinds", "Customer signup" and "State tax ID".
- **Theme:** `mat.theme()` with the azure palette in `styles.scss`, with a system-font fallback (the prebuilt themes name Roboto alone), plus a little layout CSS.
- **Each compiled form lives in its own environment injector**, destroyed when the next one is built, so a form's effects do not outlive it.

## Risks / Trade-offs

- **[Date control wiring]** → Material leaves `aria-invalid` off an empty required box; the error is still shown and linked. Covered by tests.
- **[`type="number"` and decimal commas]** → Browser parsing follows the browser's locale. This is acceptable for the demo; a localized number control can come with RF-07.
- **[Material in a library]** → Recorded in ADR 0006; the cost falls on applications that do not use Material.
- **[axe and Material]** → Material targets AA. Any violation is fixed in our templates, or documented with the upstream issue.
