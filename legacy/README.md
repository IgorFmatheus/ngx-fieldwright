# 2021 reconstruction

> [!IMPORTANT]
> This is an **illustrative reconstruction** of a 2021 dynamic forms engine, written from scratch in 2026 for the [2022 vs 2026 comparison](../docs/2022-vs-2026.md). It is not the original tool and contains none of its code, names or rules. See [ADR 0007](../docs/adr/0007-legacy-reconstruction.md).

It uses what a 2021 project would: Angular 12, NgModules, Reactive Forms, RxJS, NGXS, Angular Material 12, zone.js and Default change detection. It reads a subset of the current JSON definition: the five field kinds, groups, `visibleWhen`, `required`, `requiredWhen` and common value rules.

## Patterns it follows on purpose

These are the choices that make it a 2021 engine, and the ones its numbers depend on:

- **No schema.** The definition is typed with `any` and used as it comes; a broken reference fails at runtime ([`definition.ts`](src/app/definition.ts)).
- **One subscription per condition.** Visibility enables or disables the control; required state swaps its validators ([`dynamic-form.service.ts`](src/app/dynamic-form.service.ts)).
- **Hidden means disabled.** A disabled control drops out of `form.value`, so hidden values are never submitted.
- **Every change is copied into NGXS** ([`state/form.state.ts`](src/app/state/form.state.ts)).
- **Methods called from the template** (`isRequired`, `message`), evaluated on every change detection cycle for every field ([`dynamic-field.component.ts`](src/app/dynamic-field.component.ts)).

It differs from the current engine in one behaviour that the INP test meets: an empty field satisfies `notEquals`, so fields that depend on an empty one start visible.

## Running it

It needs **Node 16**, pinned in [`.nvmrc`](.nvmrc), and npm. It is outside the pnpm workspace.

```sh
cd legacy
npm ci
npm start                 # http://localhost:4200
npm run build             # dist/legacy, which pnpm e2e then measures
```

From the repository root, `pnpm legacy:build` builds it with fnm and Node 16.
