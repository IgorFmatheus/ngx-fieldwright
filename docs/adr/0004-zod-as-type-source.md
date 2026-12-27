# ADR 0004: Use Zod as the source of the definition types

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

The definition must be validated at runtime (it is untrusted) and must also produce TypeScript types for the public API.

## Decision

Write the definition schema in **Zod** and derive the TypeScript types from it. The schema rejects unknown properties.

## Alternatives considered

- **Hand-written interfaces:** No runtime dependency, but runtime validation would be a second, separate source of truth that can drift from the types.

## Consequences

- One more dependency in the bundle.
