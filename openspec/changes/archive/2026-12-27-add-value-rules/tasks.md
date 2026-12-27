# Tasks

## 1. Groundwork

- [x] 1.1 Move the reference resolver from `definition/semantics/field-index.ts` to `definition/references.ts`, keeping RF-02 behaviour. Verify: the existing definition tests still pass (`pnpm test`).
- [x] 1.2 Add `@angular/forms` to the library `peerDependencies`, and create `compiler/index.ts` exported from `public-api.ts`. Verify: `pnpm build:lib` succeeds.
- [x] 1.3 Add a compiler test helper that builds a `form()` inside an injection context from a definition, values and options, and reads a field's error messages. Verify: a smoke test builds a form for `customerSignup`.

## 2. Initial model

- [x] 2.1 Implement `buildModel` with the empty value per kind and nested groups. Verify: tests for one field of each kind (`''`, `null`, `null`, `false`, `''`) and for a group nested two levels.

## 3. Pure rule evaluation

- [x] 3.1 Implement comparison, `between` and equality for numbers and calendar-day dates, with `today`. Verify: tests for an accepted and a rejected value per operator and kind, including the limits (18 accepted, 17 rejected; between 1 and 10 inclusive; 0 rejected by `greaterThan 0`; today accepted and tomorrow rejected by `lessOrEqual today`; a range ending in `today`).
- [x] 3.2 Implement equality for text, select and checkbox, and `in`/`notIn`. Verify: tests for case-sensitive text (`"Admin"` accepted and `"admin"` rejected by `notEquals admin`), checkbox `equals true`, select `in`, and number `notIn`.
- [x] 3.3 Implement the length rules, counting code points. Verify: tests for minLength ("Ana" accepted, "Al" rejected), maxLength ("Maria" accepted, "Marina" rejected) and exactLength ("João" and "ab😀d" accepted, "Joã" rejected).
- [x] 3.4 Implement the formats email, phone, url, letters, digits and cep. Verify: a test per format for the spec's accepted and rejected values, plus edge cases (email with a space, phone in E.164 with `+55` and `+1`, without the country code rejected, more than 15 digits rejected, and country code starting with 0 rejected, `http` and `https` with and without a path, letters with accents).
- [x] 3.5 Implement the CPF and CNPJ check digits, including the alphanumeric CNPJ. Verify: tests for valid and invalid check digits, masked and bare forms, repeated digits rejected, and `12.ABC.345/01DE-35` accepted with `-34` rejected.
- [x] 3.6 Implement `integer`, `maxDecimals` and exact `multipleOf`. Verify: tests for 3 accepted and 3.5 rejected, 1.25 accepted and 1.255 rejected, 0.3 accepted and 0.35 rejected for step 0.1, and `1e-7` with maxDecimals 6 rejected.
- [x] 3.7 Implement `accepted` and the `age` reading. Verify: tests for true accepted and false rejected; 18 years exactly today accepted and one day short rejected; and 29 February rejected on 28 February and accepted on 1 March of a non-leap year.
- [x] 3.8 Treat empty values (`''`, `null`, and dates that are not ISO) as reporting no rule, while `false` on a checkbox is a value. Verify: a test where an empty text field with minLength and an email format reports nothing, and a false checkbox with `accepted` reports.

## 4. Messages

- [x] 4.1 Add the default English catalogue from design section 8, for every operator, format, `today` comparison, checkbox equality and the age reading. Verify: a test that iterates `VALUE_OPS` and `FORMATS` and fails if a template is missing, and one test per table row asserting the exact sentence.
- [x] 4.2 Implement `{label}`/`{value}` replacement in one pass, with value formatting per kind and locale dates. Verify: tests for a custom message with both variables, a list value, a `between` value, a format display name, a date in `en-US` (`1/15/2026`) and in `pt-BR` (`15/01/2026`), `today`, a label containing `{value}`, a label `<b>Name</b>` kept as text, a select shown by its option label, a number in `en-US` ("100,000"), a quoted text value, and the singular "1 character" and "1 decimal place".
- [x] 4.3 Use the custom `message` when present, otherwise the default. Verify: tests for "The legal guardian must be 18 or older" and the default "Age must be at least 18".

## 5. Conditions

- [x] 5.1 Implement the condition evaluator: comparisons, `all`, `any`, the empty-value guard and the `is` stand-in. Verify: pure tests for comparisons that hold and that do not, `notEquals` and `notIn` on an empty value returning false, nested composites, and `is: visible` returning true and `is: required` following the static `required`.

## 6. Schema

- [x] 6.1 Implement `buildSchema`: one `validate()` per value field, rules in definition order, `RuleError` with the rule index, and nested groups. Verify: form tests for an error that appears and clears when the value changes, two messages in definition order, and an error on a field inside a group.
- [x] 6.2 Apply `when`, reading other fields reactively through resolved references (sibling first, then the dotted path). Verify: form tests for the `taxId` scenarios (condition holds, does not hold, and changes while `taxId` stays the same) and the `any` composite with revenue and contract type.
- [x] 6.3 Apply named validators from the registry, with the registered message or the rule's message, and make an unregistered name fail the build. Verify: form tests for `evenNumber` with "Seats must be even", the custom message overriding it, and an error naming `cnh` when it is not registered.
- [x] 6.4 Read `today` from the options, as a string or a `Signal<string>`, never from the clock. Verify: a form test with today 2030-01-01 accepting 2029-12-31 under `lessOrEqual today`, and a test where setting the today signal from 2026-12-27 to 2026-12-28 clears the error on a field holding 2026-12-28 without changing the field.
- [x] 6.5 Skip rules with `valueFrom`. Verify: a form test where `endDate` before `startDate` reports nothing.
- [x] 6.6 Implement `createForm(definition, options)` returning `{ model, form }`, using the injection context or the `injector` option. Verify: a test that builds `customerSignup` with `createForm`, sets a value and reads its error, and a test that it works outside an injection context when given `injector`.

## 7. Public API and docs

- [x] 7.1 Export `buildModel`, `buildSchema`, `createForm`, `CompileOptions`, `ValidatorRegistry`, `NamedValidator`, `FormValue`, `FieldValue`, `RuleError` and the default message catalogue, with no `any`. Verify: `pnpm build:lib`, a type test asserting the exported types are not `any`, and a demo file importing them type-checks.
- [x] 7.2 Update `docs/validation-rules.md` with the format definitions and the default messages, and `docs/architecture.md` with the compiler options. Verify: a docs test checks that every default message listed in the table equals the catalogue, and the existing docs example test still passes.

## 8. Integration

- [x] 8.1 Run `pnpm check` and `pnpm e2e`. Verify: both succeed with no lint warnings.
- [x] 8.2 Run `openspec validate add-value-rules --strict`. Verify: it passes.

## Workflow follow-up

- Archive the change after review; it syncs the `value-rules` spec.
- RF-04 replaces the `is` stand-in from task 5.1 and adds the hidden-field guard.
- RF-05 replaces the `valueFrom` skip from task 6.5.
