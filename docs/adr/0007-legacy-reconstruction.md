# ADR 0007: Rebuild the 2021 patterns in a separate Angular 12 app

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The [2022 vs 2026](../2022-vs-2026.md) comparison relied on short illustrative excerpts and on measurements of the current version only, because the original tool was never measured and its code cannot be used. A reader could not run the old approach, and the document could not show a number next to today's.

## Decision

Add `legacy/`, a small Angular 12 app written from scratch with the patterns of 2021: NgModules, Reactive Forms, RxJS subscriptions per condition, NGXS, Angular Material 12, zone.js and Default change detection. It reads a subset of the same JSON definition: the five field kinds, groups, `visibleWhen`, `required`, `requiredWhen` and common value rules.

- It is labelled everywhere as an **illustrative reconstruction**, never as the original tool, and it contains no original code, names or business rules.
- It has its own `package.json`, npm lockfile and Node 16 (`legacy/.nvmrc`), outside the pnpm workspace, because Angular 12 does not build on Node 26.
- CI builds it, and the INP test in `e2e/perf.spec.ts` runs against both apps with the same definition. Only the current version has a budget; the reconstruction's number is recorded.
- It is not deployed and not published.

## Alternatives considered

- **Excerpts only:** cheaper, but nothing can be run or measured, so performance claims stay one-sided.
- **A separate repository:** keeps this one clean, but the comparison would depend on a second repository and a second CI.
- **Feature parity with the current engine:** more work, and less faithful to what a 2021 engine did; it would also reconstruct features that did not exist then, such as validating the definition.

## Consequences

- Ground rule 2 of the comparison changes: numbers can compare today's engine with the **reconstruction**, labelled as such, but never with the original tool.
- The reconstruction is code written in 2026 to look like 2021. Its numbers depend on how faithfully it follows the patterns; the choices that affect them are listed in [`legacy/README.md`](../../legacy/README.md).
- `legacy/` pins old dependencies with known vulnerabilities. It is never deployed and never handles real data.
- CI takes longer: it installs Node 16 and builds a second app.
