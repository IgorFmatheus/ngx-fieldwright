# Design

## Context

- RF-02 validates `valueFrom`: the reference resolves, it is a field of the same kind, not the field itself, and not combined with `read`. Allowed operators are the four comparisons plus `equals` and `notEquals` (`VALUE_FROM_OPS`).
- RF-03's `compileRule` returns `null` for `valueFrom` rules. Each compiled rule has `passes(value, today)`.
- RF-04 gave every value-rule validator a `ConditionContext` (`valueOf`, `states`, `today`) read from the live form, and conditions already treat a hidden or empty field as "no value".

## Goals / Non-Goals

**Goals:** apply `valueFrom` with the operator logic that already exists (`holds`), reactive to both fields, with messages naming the other field.

**Non-Goals:** new operators, offsets, or errors shown on both fields.

## Decisions

### 1. Resolve the reference at compile time

`compileRule` resolves `valueFrom` with `resolveReference(index, ref, entry.scope)` once, keeping the source's dotted path, kind and label. RF-02 guarantees the reference is valid; a failed resolution throws, as an unregistered validator does.

### 2. Read the limit through the condition context

`passes` gains the context: `passes(value, context)`. A `valueFrom` rule does:

```ts
if (!context.states.isVisible(source) || isEmptyValue(kind, (other = context.valueOf(source))))
  return true;
return holds(kind, { op, value: other }, value, context.today);
```

Reading through `valueOf` makes Signal Forms re-run the validator when the source changes, so the error follows both fields with no extra wiring. `holds` already compares dates as day numbers and text exactly, so no operator code changes. _Alternative:_ a separate `validate()` per cross-field rule, rejected because it would break the "one validator per field, errors in definition order" rule from RF-03.

### 3. Messages

- `ValueFormatter.ruleValue` returns the source label for a `valueFrom` rule, for both default and custom messages.
- `defaultTemplate` picks the comparison templates as today (a missing `value` never selects the "today" templates). For `equals` and `notEquals` with `valueFrom` it uses the new `DEFAULT_MESSAGES.matches` and `DEFAULT_MESSAGES.differs`, because "Confirm email must be Email" reads wrong.
- The rule is the same on a checkbox: "Copy must match Original".

## Risks / Trade-offs

- **[The error shows only on one field]** → It is where the rule is declared, which is what RF-05 asks for. An application that wants both can declare the mirror rule on the other field.
- **[Hidden source silences the rule]** → Chosen in review, consistent with conditions. Documented in `docs/validation-rules.md`.
- **[New catalogue entries]** → `matches` and `differs` are added to the docs table; the docs test keeps them in step.
