# ADR 0001: Use Signal Forms for the form model

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

The engine needs a reactive form model where rules between fields are declared once, and where only what depends on a changed field is recomputed. Angular 22 offers Signal Forms as a stable API; the alternative is typed Reactive Forms, available since Angular 14.

## Decision

Build the form model on **Signal Forms**. The model is a signal, and visibility, required and value rules are declared in a schema function (`buildSchema`).

## Alternatives considered

- **Typed Reactive Forms:** Mature and well known, but conditions between fields still mean one subscription per rule, and state is easy to duplicate.

## Consequences

- The API has only been stable since June 2026, so there are fewer examples and less community experience.
- `hidden()` skips validation but keeps the value, so the engine must provide `toPayload()` to remove hidden fields from the result.
