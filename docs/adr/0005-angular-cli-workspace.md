# ADR 0005: Use an Angular CLI workspace

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

The repository holds one library, one demo app, end-to-end tests and documentation.

## Decision

Use a plain **Angular CLI workspace**.

## Alternatives considered

- **Nx:** Better for many projects and caching, but adds tooling this repository does not need yet.

## Consequences

- Migration to Nx may be needed if the design system moves into the same repository.
