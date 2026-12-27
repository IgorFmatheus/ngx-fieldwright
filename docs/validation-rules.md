# Validation rules

The engine has four kinds of rule: required, visibility, value and composite. Composite rules exist so that very specific rules can be assembled in the definition, without writing new code.

| Kind       | What it does                                              | In the JSON                | Message to the user       |
| ---------- | --------------------------------------------------------- | -------------------------- | ------------------------- |
| Required   | Makes the field required, always or under a condition     | `required`, `requiredWhen` | Default or custom         |
| Visibility | Shows the field while the condition is true               | `visibleWhen`              | None                      |
| Value      | Requires the filled-in value to respect a limit or a list | `rules`                    | Default or custom         |
| Composite  | Combines two or more results with AND or OR               | `all` (AND) and `any` (OR) | That of the rule using it |

Conditions and value rules share the same operators. The difference is the effect: a condition switches something on, a value rule reports an error.

## Composite rules

A composite can combine conditions on values, the results of required or visibility rules, and other composites. Together they form a graph.

**Example:** the state tax ID is required when the customer is a company **and** one of these holds: revenue is above 100,000 **or** the contract end date is required.

```mermaid
---
title: The rule only applies to companies, for one of two reasons
---
flowchart LR
  company["Customer is a company<br/><small>condition on a value</small>"]
  revenue["Revenue > 100,000<br/><small>condition on a value</small>"]
  endDate["End date is required<br/><small>result of another rule</small>"]
  any{{"OR (any)"}}
  all{{"AND (all)"}}
  effect["State tax ID<br/>becomes required"]
  revenue --> any
  endDate --> any
  company --> all
  any --> all
  all --> effect
```

```json
{
  "kind": "text",
  "name": "taxId",
  "label": "State tax ID",
  "requiredWhen": {
    "all": [
      { "field": "personType", "op": "equals", "value": "company" },
      {
        "any": [
          { "field": "revenue", "op": "greaterThan", "value": 100000 },
          { "field": "contractEnd", "is": "required" }
        ]
      }
    ]
  }
}
```

### Implementation

The condition is kept apart from the effect. `requiredWhen` and `visibleWhen` say what happens; the expression inside them only answers true or false. The same composite logic therefore serves both effects, and a third effect would not require changing the evaluator:

```ts
const evaluate = (e: Expr, v: ValueOf): boolean => {
  if ('all' in e) return e.all.every((x) => evaluate(x, v));
  if ('any' in e) return e.any.some((x) => evaluate(x, v));
  if ('is' in e) return e.is === 'visible' ? isVisible(e.field, v) : isRequired(e.field, v);
  return isVisible(e.field, v) && compare(v(e.field), e);
};
```

See [ADR 0003](adr/0003-conditions-as-data.md).

### Edge cases

- **Visibility wins.** A hidden field is never required.
- **A hidden or empty field never satisfies a condition.** This also applies to `notEquals`, so an old, invisible value cannot trigger rules.
- **A composite needs at least two items** and respects the depth limit.
- **Cycles are rejected before rendering.** The error shows the path, such as `a:visible → b:visible → a:visible`.
- **Whitespace is empty.** A text holding only spaces counts as empty: it does not satisfy a required field, reports no value rule and never satisfies a condition.
- **A required checkbox must be checked.** `required` on a checkbox reports "{label} is required" while unchecked. `accepted` does the same with "You must accept {label}"; use it for terms and consents.
- **`required` and `requiredWhen` together** make the field required when either applies.
- **A hidden field keeps its value** and is never validated; `toPayload()` leaves it out of the result.
- **There is no negation operator.** `notEquals` and `notIn` cover the simple cases; `not` is added only if a real case shows up.

### Test cases for the example

In the example, the end date is required when the contract has a fixed term.

| Customer   | Revenue | Contract   | State tax ID |
| ---------- | ------- | ---------- | ------------ |
| Individual | 900,000 | Open-ended | Optional     |
| Company    | 10,000  | Open-ended | Optional     |
| Company    | 200,000 | Open-ended | Required     |
| Company    | 10,000  | Fixed term | Required     |
| Individual | Empty   | Fixed term | Optional     |

## Value rules and messages

Each field accepts a list of value rules, and each rule can carry its own message, so the person filling the form knows exactly what to fix.

```json
{
  "kind": "number",
  "name": "legalGuardianAge",
  "label": "Legal guardian's age",
  "required": true,
  "requiredMessage": "Enter the legal guardian's age",
  "rules": [
    {
      "op": "greaterOrEqual",
      "value": 18,
      "message": "The legal guardian must be 18 or older"
    },
    { "op": "lessOrEqual", "value": 120 }
  ]
}
```

### Version 1 catalogue

| Family        | Rules                                                                                        | Applies to                                                    | Example default message                       |
| ------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------- |
| Comparison    | `greaterThan`, `greaterOrEqual`, `lessThan`, `lessOrEqual`, `equals`, `notEquals`, `between` | Number and date; `equals` and `notEquals` apply to every kind | {label} must be at least {value}              |
| List          | `in`, `notIn`                                                                                | Text, number and select                                       | {label} cannot be: {value}                    |
| Length        | `minLength`, `maxLength`, `exactLength`                                                      | Text                                                          | {label} must have at least {value} characters |
| Format        | `format`: email, phone, URL, letters only, digits only, CPF, CNPJ, CEP                       | Text                                                          | {label} is not a valid CPF                    |
| Precision     | `integer`, `maxDecimals`, `multipleOf`                                                       | Number                                                        | {label} must be a whole number                |
| Relative date | Comparisons with `today`                                                                     | Date                                                          | {label} cannot be a future date               |
| Acceptance    | `accepted`                                                                                   | Checkbox                                                      | You must accept {label}                       |
| Custom        | `validator`, with a name registered by the application                                       | Any kind                                                      | Defined at registration                       |

**Deferred**, because they depend on fields outside version 1 or on a real use case:

- Minimum and maximum number of options, with multi-select
- At least one field of a group filled in, and sums across fields
- File size and type, with upload
- Business days and holidays

### How rules behave

- **The field kind defines which rules it accepts.** `multipleOf` on a date is rejected before rendering, and so is an `in` without a list.
- **Every message is shown.** The field shows one message per failed rule, in definition order.
- **An empty field only reports the required rule.** The other rules wait until there is a value.
- **Default and custom messages.** Without `message`, the default applies. For the required rule the default is "{label} is required", and `requiredMessage` replaces it.
- **Variables.** Messages accept `{label}` and `{value}`. The text is rendered as text, never as HTML, and dates follow the locale's format.
- **Conditional rules.** An optional `when` enables the rule only in some cases, and accepts composites.
- **Cross-field comparison.** `valueFrom` uses another field's value as the limit, such as an end date after the start date.

### Age and date of birth

Computing an age is the field's job, not the rule's. Each field kind declares which readings it offers, and the rule only compares:

| Field                       | What the rule compares                   | Example                                                  |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------- |
| Age, a number field         | The typed value                          | `{ "op": "greaterOrEqual", "value": 18 }`                |
| Date of birth, a date field | The `age` reading, computed by the field | `{ "read": "age", "op": "greaterOrEqual", "value": 18 }` |

Someone who turns 18 today passes. Today's date is provided by the application, so tests do not depend on the day they run, and the server checks again.

### Formats

The checks are written in the engine; a definition can only name them.

| Format    | Accepts                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `email`   | One `@`, text before it, a domain with at least one dot after it, no spaces                                                         |
| `phone`   | E.164: `+`, a country code not starting with 0, 8 to 15 digits; spaces, parentheses, dots and hyphens ignored                       |
| `url`     | An absolute `http` or `https` address with a host                                                                                   |
| `letters` | Letters of any alphabet, including accented ones, and spaces                                                                        |
| `digits`  | The digits 0 to 9 only                                                                                                              |
| `cpf`     | 11 digits, bare or as `000.000.000-00`, with valid check digits                                                                     |
| `cnpj`    | 14 characters, bare or as `00.000.000/0000-00`, with valid check digits; the first 12 may be upper-case letters (alphanumeric CNPJ) |
| `cep`     | 8 digits, bare or as `00000-000`                                                                                                    |

A CPF or CNPJ made of one repeated character is rejected.

### Default messages

Without `message`, a failed rule reports one of these. `{value}` is written for the reader:

- **Numbers and dates** follow the locale (`100,000` and `1/15/2026` in `en-US`), and `"today"` reads "today".
- **A select value** shows the option's label, not the stored value.
- **Text values** are quoted, **lists** are joined with commas, and **`between`** reads "{min} and {max}".
- **The unit is singular** when the number is 1: "1 character", "1 decimal place".
- **With `valueFrom`**, `{value}` is the other field's label: "End date must be after Start date". When the other field is empty or hidden, the rule reports nothing.

| Rule                             | Applies to           | Message                                                              |
| -------------------------------- | -------------------- | -------------------------------------------------------------------- |
| `greaterThan`                    | Number               | {label} must be greater than {value}                                 |
| `greaterOrEqual`                 | Number               | {label} must be at least {value}                                     |
| `lessThan`                       | Number               | {label} must be less than {value}                                    |
| `lessOrEqual`                    | Number               | {label} must be at most {value}                                      |
| `between`                        | Number and date      | {label} must be between {value}                                      |
| `greaterThan`                    | Date                 | {label} must be after {value}                                        |
| `greaterOrEqual`                 | Date                 | {label} must be on or after {value}                                  |
| `lessThan`                       | Date                 | {label} must be before {value}                                       |
| `lessOrEqual`                    | Date                 | {label} must be on or before {value}                                 |
| `greaterThan` `"today"`          | Date                 | {label} must be a future date                                        |
| `greaterOrEqual` `"today"`       | Date                 | {label} cannot be a past date                                        |
| `lessThan` `"today"`             | Date                 | {label} must be a past date                                          |
| `lessOrEqual` `"today"`          | Date                 | {label} cannot be a future date                                      |
| `greaterThan`                    | Age reading          | {label}: the age must be over {value}                                |
| `greaterOrEqual`                 | Age reading          | {label}: the age must be at least {value}                            |
| `lessThan`                       | Age reading          | {label}: the age must be under {value}                               |
| `lessOrEqual`                    | Age reading          | {label}: the age must be at most {value}                             |
| `between`                        | Age reading          | {label}: the age must be between {value}                             |
| `equals`                         | Age reading          | {label}: the age must be {value}                                     |
| `notEquals`                      | Age reading          | {label}: the age cannot be {value}                                   |
| `equals`                         | Other kinds          | {label} must be {value}                                              |
| `notEquals`                      | Other kinds          | {label} cannot be {value}                                            |
| `equals` with `valueFrom`        | Any kind             | {label} must match {value}                                           |
| `notEquals` with `valueFrom`     | Any kind             | {label} must differ from {value}                                     |
| `equals` true, `notEquals` false | Checkbox             | {label} must be checked                                              |
| `equals` false, `notEquals` true | Checkbox             | {label} must be unchecked                                            |
| `in`                             | Text, number, select | {label} must be one of: {value}                                      |
| `notIn`                          | Text, number, select | {label} cannot be: {value}                                           |
| `minLength`                      | Text                 | {label} must have at least {value} characters                        |
| `maxLength`                      | Text                 | {label} must have at most {value} characters                         |
| `exactLength`                    | Text                 | {label} must have exactly {value} characters                         |
| `integer`                        | Number               | {label} must be a whole number                                       |
| `maxDecimals`                    | Number               | {label} can have at most {value} decimal places                      |
| `multipleOf`                     | Number               | {label} must be a multiple of {value}                                |
| `accepted`                       | Checkbox             | You must accept {label}                                              |
| `format` email                   | Text                 | {label} is not a valid email address                                 |
| `format` phone                   | Text                 | {label} must be a phone number starting with + and the country code  |
| `format` url                     | Text                 | {label} is not a valid web address starting with http:// or https:// |
| `format` letters                 | Text                 | {label} can only contain letters and spaces                          |
| `format` digits                  | Text                 | {label} can only contain digits                                      |
| `format` cpf                     | Text                 | {label} is not a valid CPF                                           |
| `format` cnpj                    | Text                 | {label} is not a valid CNPJ                                          |
| `format` cep                     | Text                 | {label} is not a valid CEP                                           |
| `required`, `requiredWhen`       | Any value kind       | {label} is required                                                  |
| `validator`                      | Any kind             | The message given when the validator was registered                  |

## Where the message appears

The field's own component shows the error, right below the control. The engine uses no toast, no modal and no error summary at the top.

- **When:** after the user leaves the field or tries to submit; it disappears as soon as the value becomes valid.
- **Shared structure:** label, hint and error live in a base shared by every field kind. A new field kind provides only the control and gets the message for free.
- **Accessibility:** the control gets `aria-invalid` and points to the message with `aria-describedby`. On a submit attempt, focus moves to the first field with an error.
