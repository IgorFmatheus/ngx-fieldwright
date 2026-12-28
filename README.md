# ngx-fieldwright

[![CI](https://github.com/IgorFmatheus/ngx-fieldwright/actions/workflows/ci.yml/badge.svg)](https://github.com/IgorFmatheus/ngx-fieldwright/actions/workflows/ci.yml)
[![standard-readme compliant](https://img.shields.io/badge/readme%20style-standard-brightgreen.svg)](https://github.com/RichardLitt/standard-readme)

> Turn a JSON definition into an accessible, validated and typed Angular form, built on Signal Forms.

ngx-fieldwright is an Angular 22 library. You give it a JSON document that describes a form: its fields, the rules each value must follow, and when fields are required or visible. The library then does three things:

1. **Validates the definition** before anything is drawn. A broken definition becomes a list of readable issues, each with its path.
2. **Compiles it into a Signal Forms model and schema**, with validation, visibility and required state that follow the user's input.
3. **Renders it with Angular Material:**
   - five field kinds and groups;
   - errors linked to their fields;
   - focus on the first error when the user submits;
   - keyboard support and WCAG 2.2 AA conformance.

The definition is treated as **untrusted input**. It never carries code, HTML or regular expressions. Validators and data sources are referred to by registered name, never by code or URL.

The repository also contains a **demo playground**, a JSON editor with a live preview, and the full design record: requirements, specs, architecture decisions and tests.

## Table of Contents

- [Security](#security)
- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [The definition](#the-definition)
- [How it works](#how-it-works)
- [Roadmap](#roadmap)
- [Documentation](#documentation)
- [Development](#development)
- [How AI is used in this project](#how-ai-is-used-in-this-project)
- [Maintainers](#maintainers)
- [Contributing](#contributing)
- [License](#license)

## Security

A form definition may come from an admin panel or from a third party, so the engine treats it as untrusted:

- **Checked at the boundary:** a definition is validated against the schema and its limits before anything is built from it.
- **No executable content:** no code, HTML or regular expression is taken from the JSON. Messages are always rendered as text. Lint rules forbid `innerHTML` and `bypassSecurityTrust*` in the code base.
- **Named extensions only:** custom validators and data sources are registered by the application and referred to by name.

Two rules for applications:

- **Your server must validate every submission again.** Client-side validation is for the user, not for trust.
- **A hidden field is not access control.** Hiding a field changes what the user sees, not what a client can send.

More in [Quality and security](docs/quality.md#security).

## Background

I first built a dynamic forms engine in 2021 with Reactive Forms, RxJS and NGXS, and it was running on Angular 12 by 2022. ngx-fieldwright is a **ground-up reimplementation** of that idea on today's Angular. It contains **no original code**: names, data and rules are new.

Generating forms from JSON is not new. Angular has an [official guide](https://angular.dev/guide/forms/signals/dynamic-forms-with-json), and [ng-forge](https://ng-forge.com/custom/feature-overview) offers a complete library on Signal Forms. This project adds:

- **A documented evolution:** [2022 vs 2026](docs/2022-vs-2026.md) explains what changed, separating what came from the framework from what came from the implementation.
- **Untrusted input by design**, as described above.
- **Recorded decisions:** every choice with alternatives and a cost has an [ADR](docs/adr/README.md).
- **Spec-first delivery:** every functional requirement is an [OpenSpec](https://github.com/Fission-AI/OpenSpec) change with automated tests, archived into living specs.

## Install

> The package is not published to npm yet (roadmap stage 6). Until then, build it from source with `pnpm build:lib` and use `dist/ngx-fieldwright`.

ngx-fieldwright needs Angular 22 with Signal Forms and Angular Material:

```sh
pnpm add ngx-fieldwright @angular/forms @angular/material @angular/cdk
```

Include a Material theme in your global styles, for example:

```scss
@use '@angular/material' as mat;

html {
  @include mat.theme(
    (
      color: (
        primary: mat.$azure-palette,
      ),
      typography: Roboto,
    )
  );
}
```

## Usage

Parse the definition, compile it, and render it with `<fw-form>`. Your own buttons go inside the component:

```ts
import { Component, signal } from '@angular/core';
import { createForm, FwForm, parseDefinition, type Payload } from 'ngx-fieldwright';

import definitionJson from './customer-signup.json';

@Component({
  selector: 'app-signup',
  imports: [FwForm],
  template: `
    @if (compiled) {
      <fw-form [form]="compiled" (submitted)="save($event)">
        <button type="submit">Save</button>
      </fw-form>
    }
  `,
})
export class Signup {
  // The engine never reads the clock: rules about "today" use the date you give it.
  private readonly today = signal(new Date().toISOString().slice(0, 10));

  protected readonly compiled = (() => {
    const result = parseDefinition(definitionJson);
    if (!result.ok) {
      console.error(result.issues); // each issue has code, pathText and message
      return null;
    }
    return createForm(result.definition, { today: this.today, locale: 'en-US' });
  })();

  protected save(value: Payload): void {
    // Only called when the form is valid. Send it to the server, which validates it again.
  }
}
```

What `<fw-form>` does for you:

- **Fields:** each one shows its label, its hint, a required marker while it is required, and every error message. Messages are linked to the control with `aria-describedby`.
- **When errors appear:** after the user leaves a field, or after a submit attempt.
- **On submit:** a valid form emits `(submitted)` with its clean result (`toPayload()`): visible, declared fields only, text trimmed, `null` for empty values. An invalid one emits nothing and moves focus to the first field with an error.
- **Hidden fields:** they are not rendered, but they keep their values in the model.
- **Dates:** they are stored as `YYYY-MM-DD` and shown in the application's date locale (`MAT_DATE_LOCALE`).

### Custom validators

A rule can refer to a validator your application registers by name:

```ts
const validators = {
  notReserved: { message: '{label} is reserved', check: (value) => value !== 'admin' },
};

parseDefinition(json, { validators: Object.keys(validators) }); // unknown names are reported
createForm(definition, { today, validators });
```

### Without the renderer

`createForm` returns `{ definition, model, form }`, and `toPayload(compiled)` gives the clean result at any time. `form` is a plain Signal Forms `FieldTree`, so you can draw the fields yourself. You can also compose the compiled schema with your own logic through `buildModel` and `buildSchema`.

## The definition

```json
{
  "schemaVersion": 1,
  "id": "customer-signup",
  "title": "Customer signup",
  "fields": [
    {
      "kind": "select",
      "name": "personType",
      "label": "Customer type",
      "required": true,
      "options": [
        { "value": "person", "label": "Individual" },
        { "value": "company", "label": "Company" }
      ]
    },
    {
      "kind": "text",
      "name": "companyName",
      "label": "Company name",
      "required": true,
      "rules": [{ "op": "maxLength", "value": 120, "message": "Use up to 120 characters" }],
      "visibleWhen": { "field": "personType", "op": "equals", "value": "company" }
    }
  ]
}
```

"Company name" only appears while the customer type is _Company_. While it is hidden it is neither validated nor required, and it does not block submission.

| Concept         | What it does                                                                                                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Field kinds** | `text`, `number`, `select`, `checkbox`, `date`, and `group` to nest fields                                                                                                                                 |
| **Required**    | `required: true`, or `requiredWhen` with a condition; an optional `requiredMessage`                                                                                                                        |
| **Visibility**  | `visibleWhen` with a condition; a hidden group hides its fields                                                                                                                                            |
| **Value rules** | Comparisons, ranges, lists, lengths, formats (email, E.164 phone, URL, letters, digits, CPF, CNPJ, CEP), precision, age from a date of birth, `accepted`, and named validators. Each has a default message |
| **Cross-field** | `valueFrom` compares a field with another field's value, such as an end date after the start date                                                                                                          |
| **Conditions**  | Compare a field's value, check whether a field `is` visible or required, and combine conditions with `all` and `any`. Conditions are data, never code                                                      |
| **Messages**    | Default English messages, or your own `message`, with `{label}` and `{value}`                                                                                                                              |

Full reference: [Definition contract](docs/definition-contract.md) and [Validation rules](docs/validation-rules.md).

## How it works

```text
JSON definition ──► parseDefinition ──► createForm ──────────────► <fw-form>
                    (Zod schema,        (buildModel + buildSchema   (Angular Material,
                     references,         on Signal Forms: rules,     one component per kind,
                     limits)             required, hidden)           focus, accessibility)
                    └──────── core: no UI, tested with Vitest ───┘  └──── Angular layer ────┘
```

- **Core with no components.** The `definition/` and `compiler/` layers do not import Angular UI and are tested in isolation. Each operator is a plain function shared by value rules and conditions ([ADR 0003](docs/adr/0003-conditions-as-data.md)).
- **Signals first.** Form state lives in the Signal Forms model ([ADR 0001](docs/adr/0001-signal-forms.md)). Visibility and required state come from Signal Forms' `hidden()` and `required()`, so the renderer, the conditions and the tests all read the same state.
- **Types from the schema.** The definition types come from the Zod schema ([ADR 0004](docs/adr/0004-zod-as-type-source.md)).
- **Material for the fields** ([ADR 0006](docs/adr/0006-angular-material.md)). Material 22 binds directly to Signal Forms' `[formField]`.

More in [Architecture](docs/architecture.md).

## Roadmap

The project is delivered in stages. Stage 3, the first public demo, is the target for the portfolio. Details are in [Roadmap](docs/roadmap.md) and [Requirements](docs/requirements.md).

| Stage | Scope                                                                                    | Status     |
| ----- | ---------------------------------------------------------------------------------------- | ---------- |
| 1     | **Foundation:** Angular 22 workspace, CI, lint, OpenSpec, `CLAUDE.md`, first ADRs        | ✅ Done    |
| 2     | **Core:** contract, validation and compilation (RF-02 to RF-05, RF-09)                   | ✅ Done    |
| 3     | **First public demo:** five field kinds, groups, JSON editor with preview, accessibility | ✅ Done    |
| 4     | **Comparison:** the 2022 vs 2026 document, with sources and illustrative excerpts        | ✅ Done    |
| 5     | **Advanced features:** RF-06 to RF-08, RF-10, RF-11                                      | ⏳ Next    |
| 6     | **Publication:** npm package, documentation, an article about the reimplementation       | ⏳ Planned |

| Requirement | What it delivers                                                   | Status |
| ----------- | ------------------------------------------------------------------ | ------ |
| RF-01       | Render the five field kinds, alone or in groups, with the keyboard | ✅     |
| RF-02       | Validate the definition before rendering                           | ✅     |
| RF-03       | Value rules with default or custom messages                        | ✅     |
| RF-04       | Required, visibility and composite rules                           | ✅     |
| RF-05       | Cross-field rules (`valueFrom`)                                    | ✅     |
| RF-06       | Remote options from registered sources                             | ⏳     |
| RF-07       | New field kinds through the public API                             | ⏳     |
| RF-08       | Autosaved drafts                                                   | ⏳     |
| RF-09       | A clean result: `toPayload()` without hidden or unknown fields     | ✅     |
| RF-10       | Reuse another group's data through a switch                        | ⏳     |
| RF-11       | Explain each rule in the editor preview                            | ⏳     |

The core and the [2022 vs 2026 comparison](docs/2022-vs-2026.md) are complete. Next come the advanced features of stage 5, starting with RF-06, remote options.

## Documentation

| Document                                             | Contents                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| [Requirements](docs/requirements.md)                 | Scope of version 1 and the twelve functional requirements                 |
| [Validation rules](docs/validation-rules.md)         | Required, visibility, value and composite rules; messages; edge cases     |
| [Field groups](docs/field-groups.md)                 | Reusing another group's data                                              |
| [Definition contract](docs/definition-contract.md)   | The JSON format and how it is checked                                     |
| [Architecture](docs/architecture.md)                 | Core and Angular layers, compiling and rendering, where state lives       |
| [Quality and security](docs/quality.md)              | Goals enforced in CI and the untrusted-input rules                        |
| [2022 vs 2026](docs/2022-vs-2026.md)                 | What changed since the original tool, and why                             |
| [Roadmap](docs/roadmap.md)                           | Delivery stages and risks                                                 |
| [Architecture decisions](docs/adr/README.md)         | ADRs 0001 to 0006                                                         |
| [Specs](openspec/specs/)                             | Living specs: form definition, value rules, field states, rendering, demo |
| [Original specification (pt-BR)](docs/spec.pt-BR.md) | The source specification these documents come from                        |

## Development

Requirements:

- **Node.js** 24.15+ or 26. The version is pinned in [`.nvmrc`](.nvmrc), and [fnm](https://github.com/Schniz/fnm) or nvm pick it up.
- **[pnpm](https://pnpm.io/) 12.** The version is pinned in `package.json`.

```sh
pnpm install
pnpm exec playwright install chromium   # once, for end-to-end tests
pnpm start                               # demo playground on http://localhost:4200
```

| Command              | What it does                                                           |
| -------------------- | ---------------------------------------------------------------------- |
| `pnpm start`         | Serves the demo, which imports the library from source                 |
| `pnpm test`          | Runs the Vitest unit and component tests for the library and the demo  |
| `pnpm test:watch`    | Runs the library tests in watch mode                                   |
| `pnpm e2e`           | Runs the Playwright end-to-end, axe accessibility and INP tests        |
| `pnpm lint`          | Runs ESLint, including the untrusted-input rules                       |
| `pnpm format`        | Formats the code with Prettier                                         |
| `pnpm build`         | Builds the library to `dist/ngx-fieldwright`, then the demo            |
| `pnpm check`         | Format check, lint, tests and build, as in CI                          |
| `pnpm openspec list` | Lists the OpenSpec changes in progress                                 |
| `pnpm legacy:build`  | Builds the 2021 reconstruction with Node 16, so `pnpm e2e` measures it |

Repository layout:

```text
projects/engine/   the ngx-fieldwright library: definition/, compiler/, renderer/
projects/demo/     the demo playground: JSON editor and live preview
e2e/               Playwright end-to-end, accessibility and INP tests
legacy/            an illustrative 2021 reconstruction, for the comparison (Node 16, npm)
docs/              requirements, rules, contract, architecture, ADRs
openspec/          living specs and the archive of every change
```

## How AI is used in this project

Development uses Claude Code with [OpenSpec](https://github.com/Fission-AI/OpenSpec):

1. **Propose.** Each requirement starts as an OpenSpec change in [`openspec/changes/`](openspec/changes/): a proposal with its scope and what is out of scope, delta specs with testable scenarios, a design, and tasks that each say how they are verified.
2. **Decide.** Choices that change behaviour or the public API are put to the maintainer as explicit questions with a recommendation. Choices with alternatives and a cost become ADRs.
3. **Apply.** The implementation follows the tasks. Every accepted and rejected case gets an automated test, and some guards are checked by mutation: removing a guard must make a test fail.
4. **Verify and archive.** `pnpm check`, the e2e suite and `openspec validate --strict` must pass. The change is then archived, and its delta merged into the living specs in [`openspec/specs/`](openspec/specs/).

[`CLAUDE.md`](CLAUDE.md) holds the rules the assistant follows in this repository.

## Maintainers

[@IgorFmatheus](https://github.com/IgorFmatheus)

## Contributing

Issues and pull requests are welcome. Before opening a pull request:

- **Read the relevant document in [`docs/`](docs/).** A new behaviour starts as an OpenSpec change (`pnpm openspec`).
- **Run `pnpm check` and `pnpm e2e`.**
- **Write commit messages in [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) form.**
- **Write the docs in English.**

## License

Not chosen yet. Until a license is added, all rights are reserved.
