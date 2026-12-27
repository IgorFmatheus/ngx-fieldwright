# ADR 0003: Represent conditions as data, separate from their effect

- **Status:** Proposed
- **Date:** 2026-12-27

## Context

Definitions are untrusted input and may come from an admin panel or a third party. In the original tool, misconfigured rules were hard to trace back to their origin.

## Decision

Conditions are **JSON data** (`field`, `op`, `value`, `all`, `any`, `is`), never string expressions. The condition only answers true or false; the effect (`requiredWhen`, `visibleWhen`, `when`) is declared separately, so one evaluator serves every effect. References and cycles are checked before rendering.

## Alternatives considered

- **String expressions in the JSON:** Very flexible, but they require a parser or `eval`, open an injection surface and are hard to check statically.

## Consequences

- Less flexible: a case the operators do not cover needs a new operator or a registered custom validator.
- There is no negation operator until a real case requires it.
