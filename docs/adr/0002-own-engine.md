# ADR 0002: Build our own engine instead of adopting a library

- **Status:** Proposed
- **Date:** 2026-12-27

## Context

Mature libraries already render forms from JSON: ngx-formly and, on Signal Forms, ng-forge. The point of this project is to reimplement a 2022 engine and document how its design evolved.

## Decision

Write **our own engine**, scoped to version 1 requirements.

## Alternatives considered

- **ngx-formly:** Established, but built on Reactive Forms.
- **ng-forge:** Complete and built on Signal Forms, but adopting it removes the reimplementation the project exists to show.

## Consequences

- Fewer features than either library.
- Every feature must be built and tested here.
