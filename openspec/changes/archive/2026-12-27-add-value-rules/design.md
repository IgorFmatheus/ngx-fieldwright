# Design

## Context

`parseDefinition` (RF-02, `openspec/specs/form-definition`) returns a typed `FormDefinition`: fields keyed by name, groups nesting fields, and value rules already checked against each field kind. It also confirms that every reference resolves and that values fit their targets. The compiler can therefore trust its input, and it treats any inconsistency as a programming error.

Signal Forms (Angular 22.3, `@angular/forms/signals`, ADR 0001) builds a form with `form(model, schemaFn)`. The schema function receives a path tree and registers logic per path:

- `validate(path, ctx => ValidationResult)` returns zero or more `{ kind, message }` errors;
- `ctx.valueOf(otherPath)` reads another field reactively;
- built-in validators such as `min` and `maxLength` exist, but they carry their own error kinds and messages.

## Goals / Non-Goals

**Goals:**

- Build the model and the schema from any valid definition, with per-field errors carrying the final message.
- Keep the operator semantics in pure functions, shared later by conditions (RF-04) and the editor's rule explanations (RF-12).
- Make the output deterministic, through an injected today and locale.

**Non-Goals:**

- Typed models per definition. The model type is `FormValue`, a recursive record, and casts stay inside the compiler (see the roadmap risk).
- Async validators. Named validators are synchronous in this change; lookups (RF-06) bring the async path.

## Decisions

### 1. Two layers: pure rule evaluation, then a thin Signal Forms adapter

- **`compiler/rules/`** holds plain functions with no Angular imports:
  - `compareValue(target, op, value, actual, today)` returns a boolean;
  - `checkFormat`, plus the CPF, CNPJ and CEP check-digit functions;
  - `ageOn(birth, today)`;
  - `formatMessage`.
- **`compiler/build-schema.ts`** walks the definition. For each value field it registers **one** `validate()` that runs that field's rules in definition order and returns the list of failed ones.

Every operator can then be tested exhaustively without Angular, and a few integration tests cover the adapter.

One `validate()` per field, rather than one per rule, makes the definition order of the messages a guarantee instead of an observed side effect of registration order.

_Alternative:_ Angular's built-in `min`, `max`, `minLength` and `maxLength`. Rejected because:

- they produce Angular's error kinds and messages;
- they do not cover dates as `YYYY-MM-DD` strings, `today` or `age`;
- they would split the catalogue between two mechanisms.

### 2. Model representation

| Kind     | Empty value | Value type                 |
| -------- | ----------- | -------------------------- |
| text     | `''`        | `string`                   |
| number   | `null`      | `number \| null`           |
| select   | `null`      | `string \| number \| null` |
| checkbox | `false`     | `boolean`                  |
| date     | `''`        | `string` (`YYYY-MM-DD`)    |
| group    | `{…}`       | nested `FormValue`         |

- **Dates are ISO strings** because a native `<input type="date">` produces exactly that, and calendar-day comparison on strings avoids time zones. _Alternative:_ `Date` objects, rejected because of the time-zone shifts at midnight.
- **Number and select use `null`** for "nothing chosen". `0` and `''` are real values.
- **A value outside its kind counts as empty**, such as a date string that is not ISO, which a partially typed input can produce. Parse errors belong to the field component (RF-01).

### 3. Error shape

```ts
interface RuleError extends ValidationError {
  kind: 'fw.rule';
  message: string; // final text, variables already replaced
  rule: { index: number; op?: ValueOp; validator?: string }; // index in the field's rules
}
```

- **One `kind` for every value rule,** with the identity in `rule`. The renderer shows `message` and needs nothing else.
- **RF-12 can trace an error back to its rule** through `rule.index`.
- **RF-04 adds `fw.required`** as a separate kind.
- **`isRuleError(error)`** is exported as a type guard, so an application can pick the engine's errors out of `errors()` without a cast.

### 4. Options

```ts
interface CompileOptions {
  today: string | Signal<string>; // YYYY-MM-DD; required, no clock fallback
  locale?: string; // default 'en-US'; used for date and number formatting
  validators?: ValidatorRegistry;
}
type ValidatorRegistry = Readonly<Record<string, NamedValidator>>;
interface NamedValidator {
  message: string; // default message, accepts {label}
  check(value: FieldValue): boolean; // true = valid; never called on an empty value
}
```

- **`today` is required.** The spec forbids reading the clock, so forgetting it fails to compile, not silently.
- **A `Signal` form of `today`** lets a long-lived form follow midnight. The validator reads the signal, so rules with `today` or `age` re-run when the date changes, with no change to the field. This follows the project's signals-first rule; a plain function was rejected because it would be re-read only when the field itself re-runs.
- **Registry names are the same names** the application passes to `parseDefinition({ validators })`. A helper, `Object.keys(registry)`, keeps the two in sync.
- **`buildSchema` throws** an `Error` naming every unregistered validator, before returning a schema.
- **The validator signature stays `check(value) → boolean`.** A context with other fields' values was rejected because it would open cross-field rules outside RF-05; a message returned by the check was rejected because messages should come from the registration or the definition.

### 4a. Assembly: pieces and a shortcut

```ts
function buildModel(definition: FormDefinition): FormValue;
function buildSchema(definition: FormDefinition, options: CompileOptions): SchemaFn<FormValue>;
function createForm(
  definition: FormDefinition,
  options: CompileOptions & { injector?: Injector },
): { model: WritableSignal<FormValue>; form: FieldTree<FormValue> };
```

- **`createForm`** covers the common case: it creates the model signal and calls Angular's `form()` with the compiled schema. Like `form()`, it needs an injection context, or the `injector` option.
- **`buildModel` and `buildSchema`** stay public, so an application can compose the compiled schema with its own Signal Forms logic (`form(model, schema(p => { apply(p, compiled); … }))`).
- _Alternative:_ only the pieces, rejected because every application would repeat the same two lines; only the shortcut, rejected because it would block composition.

### 5. Conditions (`when`) and the RF-04 stand-in

- **`compiler/conditions.ts` evaluates a condition** with:
  - `values`, a function from a resolved field path to its current value, through `ctx.valueOf` so the rule re-runs when the other field changes;
  - `states`, an interface `{ isVisible(path), isRequired(path) }`.
- **Comparisons reuse `compareValue`,** after a common guard: an empty value is `false`.
- **In this change `states` is a stand-in:** `isVisible` always returns true, and `isRequired` returns the field's static `required === true`. RF-04 replaces it with the real signals and adds the hidden-field guard.
- **References resolve once, at build time,** with the RF-02 resolver (`semantics/field-index.ts`). It moves to `definition/references.ts` and is exported internally, so both layers share it.

### 6. Exact decimal arithmetic

`maxDecimals` reads the decimal places from `Number.prototype.toString()`, expanding exponent notation such as `1e-7`. `multipleOf` scales value and step by 10^k, where k is the larger number of decimal places, rounds both to integers, and checks the remainder. No decimal library is needed: values come from a number input, within `Number.MAX_SAFE_INTEGER` after scaling. Values outside that range fall back to a relative tolerance of 1e-9.

### 7. Formats

Each format is a small function in `compiler/rules/formats.ts`. The regular expressions are written in the engine, not taken from the definition, and are linear-time: no nested quantifiers.

- **CPF and CNPJ** use the mod-11 check digits.
- **CNPJ** maps each character to `charCode − 48`, so digits keep their value and `A` becomes 17. This covers the numeric and the alphanumeric CNPJ with one algorithm.
- **Email** is a pragmatic check, not RFC 5322.
- **Phone** is E.164: after removing spaces, parentheses, dots and hyphens, `+` followed by 8 to 15 digits, the first not 0. It checks the shape, not whether the number exists or the country code is assigned.

### 8. Messages

`compiler/messages.ts` holds the default English catalogue. It is exported read-only, for the docs and for RF-12. A rule's own `message` always replaces the default.

#### Default messages

The template is chosen by operator and by what is compared: a number, a date, the age reading, or another kind.

| Operator         | Number                               | Date                                 | Age reading (`read: "age"`)               |
| ---------------- | ------------------------------------ | ------------------------------------ | ----------------------------------------- |
| `greaterThan`    | {label} must be greater than {value} | {label} must be after {value}        | {label}: the age must be over {value}     |
| `greaterOrEqual` | {label} must be at least {value}     | {label} must be on or after {value}  | {label}: the age must be at least {value} |
| `lessThan`       | {label} must be less than {value}    | {label} must be before {value}       | {label}: the age must be under {value}    |
| `lessOrEqual`    | {label} must be at most {value}      | {label} must be on or before {value} | {label}: the age must be at most {value}  |
| `between`        | {label} must be between {value}      | {label} must be between {value}      | {label}: the age must be between {value}  |

Comparisons with `today` read better as their own sentences:

| Operator with `"today"` | Message                         |
| ----------------------- | ------------------------------- |
| `greaterThan`           | {label} must be a future date   |
| `greaterOrEqual`        | {label} cannot be a past date   |
| `lessThan`              | {label} must be a past date     |
| `lessOrEqual`           | {label} cannot be a future date |

| Operator    | Text, number, select, date      | Checkbox                                                            |
| ----------- | ------------------------------- | ------------------------------------------------------------------- |
| `equals`    | {label} must be {value}         | `true`: {label} must be checked; `false`: {label} must be unchecked |
| `notEquals` | {label} cannot be {value}       | `true`: {label} must be unchecked; `false`: {label} must be checked |
| `in`        | {label} must be one of: {value} | —                                                                   |
| `notIn`     | {label} cannot be: {value}      | —                                                                   |

| Operator      | Message                                             |
| ------------- | --------------------------------------------------- |
| `minLength`   | {label} must have at least {value} characters       |
| `maxLength`   | {label} must have at most {value} characters        |
| `exactLength` | {label} must have exactly {value} characters        |
| `integer`     | {label} must be a whole number                      |
| `maxDecimals` | {label} can have at most {value} decimal places     |
| `multipleOf`  | {label} must be a multiple of {value}               |
| `accepted`    | You must accept {label}                             |
| `validator`   | The message given when the validator was registered |

| Format    | Message                                                              |
| --------- | -------------------------------------------------------------------- |
| `email`   | {label} is not a valid email address                                 |
| `phone`   | {label} must be a phone number starting with + and the country code  |
| `url`     | {label} is not a valid web address starting with http:// or https:// |
| `letters` | {label} can only contain letters and spaces                          |
| `digits`  | {label} can only contain digits                                      |
| `cpf`     | {label} is not a valid CPF                                           |
| `cnpj`    | {label} is not a valid CNPJ                                          |
| `cep`     | {label} is not a valid CEP                                           |

The age reading also accepts `equals` and `notEquals` (allowed by RF-02), with "{label}: the age must be {value}" and "{label}: the age cannot be {value}".

RF-04 adds "{label} is required" for the required rule, replaced by `requiredMessage`.

#### How `{value}` is written

- **Numbers** use `Intl.NumberFormat(locale)`, so 100000 reads "100,000" in `en-US`.
- **Dates** use `Intl.DateTimeFormat(locale)` as numeric day, month and year (`1/15/2026` in `en-US`, `15/01/2026` in `pt-BR`), read as a calendar day with no time-zone shift. `"today"` reads "today".
- **Select values** show the option's **label**, not the stored value, because the stored value may be a code the user never sees.
- **Lists** are joined with ", ", each item written as above.
- **`between`** reads "{min} and {max}".
- **Singular:** when the number is 1, "characters" and "decimal places" become "character" and "decimal place". This is the only plural rule: the catalogue is English only.
- **Text values** are quoted with straight double quotes: {label} cannot be "admin".

#### Replacement

Replacement is a single pass over the template: a label containing `{value}` is not expanded again, and the result is plain text, never markup.

### 9. Where the code goes

```text
compiler/
  rules/compare.ts, formats.ts, check-digits.ts, age.ts, precision.ts
  messages.ts
  conditions.ts
  build-model.ts
  build-schema.ts
  index.ts
```

`compiler/` imports `definition/` types and the resolver, plus `@angular/core` and `@angular/forms/signals`, and no components. `@angular/forms` is added to the library's `peerDependencies`.

## Risks / Trade-offs

- **[Signal Forms is new and still moving]** → Only `form`, `schema`, `validate`, `ValidationError` and `FieldContext.valueOf` are used, all `@publicApi 22.0`. The adapter is one file.
- **[The `is` stand-in gives wrong answers for conditions on visibility]** → It is documented in the spec as temporary, tested as such, and replaced by RF-04, which is next on the roadmap.
- **[E.164 needs the country code]** → A Brazilian user typing "(11) 91234-5678" without `+55` is rejected; the default message says the number must start with `+` and the country code. A field component may prefill `+55` (RF-01). A national-only format can be added later as a new `format` value.
- **[Untyped model (`FormValue`)]** → The compiler owns the casts and the tests cover them. The public API exposes `FormValue` and no `any`.
- **[Lists of default messages grow with the catalogue]** → A test asserts that every operator, every format and the age reading have a default template, so a new operator cannot ship without one.
