# Design

## Context

RF-03 (`openspec/specs/value-rules`) built the compiler:

- `buildSchema` registers one `validate()` per value field;
- conditions are compiled once (`compileCondition`) and evaluated against a `ConditionContext` holding `valueOf`, `states` and `today`;
- `states` is `staticFieldStates`, a stand-in (every field visible, required only when `required: true`).

Signal Forms 22.3 already provides the two behaviours this change needs. We checked them in the installed `@angular/forms`:

- **`hidden(path, { when })`** marks a field hidden. A field is hidden when its own logic says so **or its parent is hidden**, so a hidden group hides its fields. A hidden field **skips validation** (`shouldSkipValidation`). Its value stays in the model.
- **`required(path, { when, message })`** adds a `required` error (kind `required`) when the value is empty, and sets the field's `required()` state signal. Its empty check treats `''`, `null`, `undefined`, `false` and non-finite numbers as empty, but **not whitespace-only text**.
- **`ctx.stateOf(path)`** gives another field's `hidden()` and `required()` signals inside any logic function.

RF-02 already rejects cycles between visibility and required states, so reading one field's state from another field's logic cannot loop.

## Goals / Non-Goals

**Goals:**

- One source of truth for visibility and required: the Signal Forms field state. Conditions, the renderer and the tests all read it.
- Replace the stand-in without changing how conditions are compiled.

**Non-Goals:**

- Clearing hidden values (`toPayload()`, RF-10).
- A custom required error kind. Angular's `required` is used, as decided in review.

## Decisions

### 1. Visibility through `hidden()`

For every field with `visibleWhen`, groups included:

```ts
hidden(path, { when: (ctx) => !evaluateCondition(visibleWhen, conditionContext(ctx)) });
```

The parent-to-child rule and the skipped validation come from Signal Forms, so "visibility wins" for value rules needs no code of ours. _Alternative:_ filtering errors ourselves, rejected because it duplicates what `hidden()` already does and would not affect `valid()` or `submit()`.

### 2. Required through `required()`, with visibility folded in

For every value field with `required: true` or `requiredWhen`:

```ts
required(path, {
  message: interpolate(field.requiredMessage ?? '{label} is required', field.label, ''),
  when: (ctx) => !ctx.state.hidden() && (field.required === true || evaluate(requiredWhen)),
});
```

- **Folding `!hidden` into `when`** makes `field().required()` false for a hidden field. The renderer, and `is: required`, read the right value, not just the validation result.
- **`required: true` and `requiredWhen` together:** the field is required when either applies. The contract allows both, and "either" is the natural reading.

### 3. Whitespace-only text and invalid dates, next to the native check

The native empty check misses `"   "` and a date string that is not a valid `YYYY-MM-DD`. A second validator covers exactly those cases. It is registered with the same `when` and returns `requiredError({ message })`, so the kind and message match the native one. It only fires when the value is non-empty for Angular but blank for us, so a field never reports two required errors.

### 4. Real field states for conditions

`staticFieldStates` is removed. `conditionContext(ctx)` builds the states from the form:

```ts
const states: FieldStates = {
  isVisible: (path) => !ctx.stateOf(pathAt(root, path)).hidden(),
  isRequired: (path) => ctx.stateOf(pathAt(root, path)).required(), // already false when hidden
};
```

`evaluateCondition`'s comparison branch adds the visibility guard before the empty guard: `if (!states.isVisible(path)) return false`. Value rules with `when`, `hidden()` and `required()` all use this context, so the three effects share one evaluator (ADR 0003).

### 5. One definition of "empty"

`isEmptyValue` treats whitespace-only text as empty, so value rules and conditions follow the same rule as required. Two functions keep the checkbox difference explicit:

- `isEmptyValue(kind, value)`, for value rules and conditions: a checkbox is never empty;
- `isMissing(kind, value)`, for required: an unchecked checkbox is missing.

### 6. The state tax ID test

The `stateTaxId` fixture from the RF-02 tests already encodes the example. A table-driven test fills the form as each row says and asserts `taxId().required()` and the presence of the required error.

## Risks / Trade-offs

- **[`required()` and `hidden()` with `when` are new API]** → Both are `@publicApi 22.0` with the `{ when }` form; the deprecated function form is not used.
- **[A required checkbox overlaps `accepted`]** → Both are allowed. The difference is the message: "{label} is required" versus "You must accept {label}". `docs/validation-rules.md` explains when to use each.
- **[Whitespace rule diverges from Angular's default]** → It is covered by a test and documented. Applications that compose their own `required()` with the compiled schema keep Angular's behaviour for their fields.
- **[`ctx.stateOf` inside `hidden` logic reads other fields' hidden state]** → Cycles are rejected by RF-02. A test builds the deepest allowed chain to make sure evaluation terminates.
