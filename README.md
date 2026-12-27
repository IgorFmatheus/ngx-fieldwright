# ngx-fieldwright

> ngx-fieldwright is a ground-up reimplementation of a dynamic forms engine I first built in 2021 with Reactive Forms, RxJS and NGXS, running on Angular 12 by 2022. It contains no original code; the docs explain what changed and why.

ngx-fieldwright is an Angular 22 library that turns a JSON definition into an accessible, validated and typed form, built on Signal Forms.

> **Status:** the workspace and tooling are set up; the engine itself is not implemented yet. The documents describe what version 1 must do.

## Why another JSON forms library?

Generating forms from JSON is not new. Angular has an [official guide](https://angular.dev/guide/forms/signals/dynamic-forms-with-json) for it, and [ng-forge](https://ng-forge.com/custom/feature-overview) already offers a complete library on top of Signal Forms. What this project adds:

- **Documented evolution:** what changed from 2022 to today, separating what came from the framework from what came from the implementation.
- **The definition is untrusted input:** it is validated at the boundary, and no code, HTML or regular expression is ever taken from the JSON.
- **Recorded decisions:** every choice has an ADR with alternatives and cost.

## Example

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

"Company name" only exists while the customer type is _Company_. When it is hidden it is not validated, and `toPayload()` leaves it out of the result.

## Documentation

| Document                                               | Contents                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| [Requirements](docs/requirements.md)                   | Scope of version 1 and the twelve functional requirements             |
| [Validation rules](docs/validation-rules.md)           | Required, visibility, value and composite rules; messages; edge cases |
| [Field groups and lookups](docs/groups-and-lookups.md) | Reusing another group's data; CPF, CEP and CNPJ lookups               |
| [Definition contract](docs/definition-contract.md)     | The JSON format and how it is checked                                 |
| [Architecture](docs/architecture.md)                   | Core and Angular layers, repository layout, where state lives         |
| [Quality and security](docs/quality.md)                | Goals enforced in CI and the untrusted-input rules                    |
| [2022 vs 2026](docs/2022-vs-2026.md)                   | What changed since the original tool, and why                         |
| [Roadmap](docs/roadmap.md)                             | Delivery stages and risks                                             |
| [Architecture decisions](docs/adr/README.md)           | ADRs 0001 to 0005                                                     |
| [Original specification (pt-BR)](docs/spec.pt-BR.md)   | The source specification these documents come from                    |

## Development

Requirements: Node.js 24.15+ or 26 (the version is pinned in [`.nvmrc`](.nvmrc); [fnm](https://github.com/Schniz/fnm) or nvm pick it up) and [pnpm](https://pnpm.io/) 12 (the version is pinned in `package.json`).

```sh
pnpm install
pnpm exec playwright install chromium   # once, for end-to-end tests
pnpm start                               # demo on http://localhost:4200
```

| Command              | What it does                                                |
| -------------------- | ----------------------------------------------------------- |
| `pnpm start`         | Serves the demo, which imports the library from source      |
| `pnpm test`          | Runs the Vitest unit tests for the library and the demo     |
| `pnpm test:watch`    | Runs the library tests in watch mode                        |
| `pnpm e2e`           | Runs the Playwright end-to-end and axe accessibility tests  |
| `pnpm lint`          | Runs ESLint, including the untrusted-input rules            |
| `pnpm format`        | Formats the code with Prettier                              |
| `pnpm build`         | Builds the library to `dist/ngx-fieldwright`, then the demo |
| `pnpm check`         | Format check, lint, tests and build, as in CI               |
| `pnpm openspec list` | Lists the OpenSpec changes in progress                      |

## Security

The form definition may come from an admin panel or a third party, so the engine treats it as untrusted input. **Your server must validate every submission again.** A hidden field is not access control: hiding a field changes what the user sees, not what a client can send.

See [Quality and security](docs/quality.md#security).

## How AI is used in this project

The specs are versioned with [OpenSpec](https://github.com/Fission-AI/OpenSpec) in [`openspec/`](openspec/), and each functional requirement becomes an OpenSpec change with at least one automated test. AI-assisted work goes through those specs and is reviewed against them before it is merged. This section will describe how that review works in practice.

## License

Not chosen yet.
