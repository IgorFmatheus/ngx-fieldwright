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

## Where the message appears

The field's own component shows the error, right below the control. The engine uses no toast, no modal and no error summary at the top.

- **When:** after the user leaves the field or tries to submit; it disappears as soon as the value becomes valid.
- **Shared structure:** label, hint and error live in a base shared by every field kind. A new field kind provides only the control and gets the message for free.
- **Accessibility:** the control gets `aria-invalid` and points to the message with `aria-describedby`. On a submit attempt, focus moves to the first field with an error.
