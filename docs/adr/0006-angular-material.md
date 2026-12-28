# ADR 0006: Draw fields with Angular Material

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

RF-01 needs five field kinds and groups that look finished in the first public demo and meet WCAG 2.2 AA. The fields must work with Signal Forms (ADR 0001).

## Decision

Use **Angular Material** 22 for the field controls: `mat-form-field` with `matInput`, `mat-datepicker`, `mat-select` and `mat-checkbox`. `@angular/material` and `@angular/cdk` are peer dependencies of the library. Groups are plain `<fieldset>` elements.

Material 22 binds to Signal Forms directly: its input, select, checkbox and datepicker read the `[formField]` state, including touched, errors and required, so no adapter code is needed.

## Alternatives considered

- **Semantic HTML with CSS variables, no dependency:** lighter and theme-neutral, but every control, the date picker above all, would be built and made accessible by us, and the demo would look unfinished longer.
- **CDK with our own styles:** keeps accessibility helpers with a smaller dependency, but still leaves every control to build.

## Consequences

- Applications using the library must install Material and include a Material theme.
- Material's look is the library's look. Theming follows Material's tokens, not our own.
- Material's date adapter works with `Date`; the date field converts to and from `YYYY-MM-DD`, covered by tests.
- RF-07 custom kinds should follow Material's form-field control contract to sit well next to the built-in ones.
