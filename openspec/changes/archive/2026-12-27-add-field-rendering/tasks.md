# Tasks

## 1. Setup and spike

- [x] 1.1 Add `@angular/material` and `@angular/cdk` 22 (workspace dependencies, library peer dependencies), a prebuilt theme in the demo, and `CompiledForm.definition`. Verify: `pnpm build` succeeds, and a compiler test checks that `createForm` returns the definition.
- [x] 1.2 Spike `FwDateField` with `[formField]` and an inner `matInput` + datepicker. Verify: a component test where picking 15 January 2026 stores "2026-01-15", clearing stores "", and the box shows the error state after blur when required.

## 2. Field components

- [x] 2.1 `FwTextField`, `FwNumberField` and `FwSelectField` in `mat-form-field` with label, hint and errors. Verify: component tests for typing updating the model, the model updating the control, the select storing "company" when "Company" is picked, the hint in `aria-describedby`, and a number box cleared to `null`.
- [x] 2.2 `FwCheckboxField` with its own hint, errors and `aria-required`. Verify: component tests for toggling, a required checkbox showing "Terms is required" after blur, and the error id in `aria-describedby`.
- [x] 2.3 `FwGroup` and `FwFieldList`, nested, skipping hidden fields. Verify: component tests for a fieldset with legend "Address" holding `address.cep`, a hidden group absent from the DOM, and "ACME" shown again after hide and show.

## 3. State display

- [x] 3.1 Required marker and announcement following `required()`. Verify: a test switching `contractType` and checking the marker and `aria-required` on `contractEnd`.
- [x] 3.2 Error timing and content. Verify: tests for no message while typing before blur, the `minLength` message after blur, two messages in definition order, and `<b>bold</b>` shown as text.

## 4. Form and submission

- [x] 4.1 `FwForm` with projected buttons and `submitted`. Verify: tests for one emission on a valid submit, none on an invalid one, a hidden invalid field not blocking, and Enter in a text box submitting.
- [x] 4.2 Focus on the first error. Verify: a test with the second and fourth fields invalid, where focus lands on the second and both show messages.
- [x] 4.3 Export `FwForm` from the public API and add "Rendering a form" to `docs/architecture.md`. Verify: the demo imports it from `ngx-fieldwright`.

## 5. Demo

- [x] 5.1 `EditorStore` and the editor with its issues list. Verify: store tests for valid text, a missing label reported at its path, and non-JSON text reported as one issue.
- [x] 5.2 Live preview, model and submitted value, keeping the last valid form when the text breaks. Verify: component tests for a changed label shown in the preview, the out-of-date marker, and the submitted value shown.
- [x] 5.3 Examples ("All kinds", "Customer signup", "State tax ID"). Verify: a test that every example parses without issues and loading one fills the editor.

## 6. End to end and integration

- [x] 6.1 Keyboard-only Playwright test on "All kinds". Verify: it fills in the five kinds and the group with the keyboard, submits, and checks the submitted value.
- [x] 6.2 axe on the demo before and after a failed submit. Verify: no WCAG 2.2 AA violation.
- [x] 6.3 Run `pnpm check` and `pnpm e2e`. Verify: both succeed.
- [x] 6.4 Run `openspec validate add-field-rendering --strict`. Verify: it passes.

## Workflow follow-up

- Accept ADR 0006 when the change is archived.
- Archive creates the `form-rendering` and `demo-playground` specs.
