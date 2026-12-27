# Proposal

## Why

RF-02 guarantees that a definition is valid, but nothing in the engine yet turns it into a working form. **RF-03** requires the value rules of the catalogue to be applied, each one reporting either its custom message or a default one, so the person filling in the form knows exactly what to fix. It is the first step of the compiler. Required and visibility rules (RF-04), cross-field rules (RF-05) and `toPayload()` (RF-10) all build on the model and schema this change introduces.

## What Changes

- Add the **compiler** layer (`projects/engine/src/lib/compiler/`), still with no components:
  - **`buildModel(definition)`** creates the initial form value from a validated definition. Groups become nested objects, and each value field starts empty for its kind.
  - **`buildSchema(definition, options)`** creates a Signal Forms schema that applies every field's value rules (ADR 0001).
- Implement **every operator of the version 1 catalogue as a value rule**, each for the field kinds RF-02 already allows:
  - comparison and `between`, including dates and `today`;
  - equality and lists;
  - length;
  - format: email, phone, URL, letters, digits, CPF, CNPJ and CEP;
  - precision: `integer`, `maxDecimals` and `multipleOf`;
  - acceptance;
  - the `age` reading of a date field.
- Add **named custom validators**. The application registers them with their own default message, and a rule refers to one by name.
- Add **messages**:
  - the custom `message` when present, otherwise a default message in English;
  - `{label}` and `{value}` replaced as plain text, with dates formatted for the locale;
  - one message per failed rule, in definition order;
  - an empty field reports no value rule.
- Add **conditional rules (`when`)**. A rule applies only while its condition holds, using the same operator logic as value rules (ADR 0003): comparisons and `all`/`any` composites. An empty field never satisfies a condition.
- Make **today's date an input** of the compiler, so age and `today` rules are deterministic in tests.
- **Public API:**
  - `buildModel` and `buildSchema`, plus a `createForm` shortcut that creates the model signal and the form in one call;
  - the option and validator registry types;
  - the shape of the errors the schema produces;
  - the default message catalogue, for the renderer (RF-01) and for the documentation.

### Out of scope

- **Showing the message** in the field component, after the user leaves the field or tries to submit, with `aria-describedby`: RF-01.
- **`required`, `requiredWhen`, `requiredMessage` and `visibleWhen`**: RF-04.
  - Conditions with `is` inside a `when` are evaluated against a stand-in, written now and replaced in RF-04: every field counts as visible, and a field counts as required when its `required` is `true`.
  - "A hidden field never satisfies a condition" also arrives with RF-04.
- **`valueFrom`**, cross-field comparison: RF-05. The compiler skips such rules until then, and a test records it.
- **`toPayload()`**: RF-10.
- **Localised (non-English) default messages.** Only the date format follows the locale.

## Capabilities

### New Capabilities

- `value-rules`: how the value of each field is checked against its rules, which messages are produced, and how `when` enables a rule. It covers the initial value of each field kind, the operator semantics per kind, the format checks, readings, custom validators and message wording.

### Modified Capabilities

None. `form-definition` already accepts every rule this change evaluates.

## Impact

- **New code:** `projects/engine/src/lib/compiler/`, which imports `@angular/core` and `@angular/forms/signals` but no UI. New exports go in `public-api.ts`.
- **Tests:** Vitest. Pure rule evaluation is tested without Angular. The Signal Forms schema is tested with `form()` inside an injection context.
- **Docs:** `docs/validation-rules.md` gains the default message table and the format definitions.
- **Dependencies:** no new package. `@angular/forms` (already installed in the workspace) becomes a peer dependency of the library.
