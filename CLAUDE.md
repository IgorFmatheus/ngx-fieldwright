# ngx-fieldwright

Angular 22 library that turns a JSON definition into an accessible, validated and typed form, built on Signal Forms. Reimplementation from scratch of a 2021/2022 engine; contains **no original code**.

## Where things are

- `projects/engine/`: the `ngx-fieldwright` library (published to npm). Planned folders: `src/lib/definition/` (Zod schema, reference checks, versions), `src/lib/compiler/` (`buildModel`, `buildSchema`, `toPayload`), `src/lib/renderer/` (field components, kind registry).
- `projects/demo/`: JSON editor with live preview. Imports the library from source through the `ngx-fieldwright` path in `tsconfig.json`.
- `e2e/`: Playwright end-to-end, axe accessibility and INP tests.
- `legacy/`: an illustrative reconstruction of the 2021 engine (Angular 12, NGXS) for the comparison; Node 16 and npm, outside the pnpm workspace (ADR 0007). Never label it as the original tool.
- `docs/`: requirements, rules, contract, architecture, quality, ADRs. `docs/spec.pt-BR.md` is the original specification.
- `openspec/`: specs and changes.

## Commands

Package manager: pnpm (version pinned in `package.json` `packageManager`). Node version is pinned in `.nvmrc` (fnm switches automatically). Build scripts of dependencies are allowed or denied in `pnpm-workspace.yaml` (`allowBuilds`).

- `pnpm start`: serve the demo on http://localhost:4200
- `pnpm test`: Vitest for library and demo (`pnpm test:watch` for the library in watch mode)
- `pnpm e2e`: Playwright (starts the demo itself)
- `pnpm lint`, `pnpm format`, `pnpm check` (format, lint, test, build)

## Rules

- **Spec first.** Each functional requirement (RF-01..RF-11 in `docs/requirements.md`) is one OpenSpec change with at least one automated test. Read the relevant doc before implementing.
- **The definition is untrusted input.** No code, HTML or regular expressions from JSON. Never use `innerHTML` or `bypassSecurityTrust*` (lint enforces it). Validators and data sources are referenced by registered name, never by code or URL.
- **Core has no components.** `definition/` and `compiler/` must not import Angular UI; test them with Vitest only.
- **Types.** Strict mode; no `any` in the public API. Types for the definition are derived from the Zod schema.
- **Signals first.** Form state lives in the Signal Forms model; editor state in a SignalStore; RxJS only for flows over time (draft autosave, cancellation, retry).
- **Hidden fields keep their value** in Signal Forms; results go through `toPayload()`.
- **Accessibility.** WCAG 2.2 AA; errors are shown by the field component, linked with `aria-describedby`, focus moves to the first error on submit.
- **Decisions.** A choice with alternatives and a cost gets an ADR in `docs/adr/` (copy `template.md`).
- **2022 comparisons** label old code as an illustrative reconstruction and never identify the former employer, its customers or its rules.
- **Docs** are written in English.
