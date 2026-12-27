# ngx-fieldwright

Angular 22 library that turns a JSON definition into an accessible, validated and typed form, built on Signal Forms.

Validates the definition, compiles it to Signal Forms (value, required, visibility and cross-field rules) and renders it with Angular Material through `<fw-form>`. See the [project README](../../README.md) for installation, usage and the roadmap, and the [documentation](../../docs/README.md) for the details.

## Development

From the workspace root:

```sh
pnpm test:watch   # library unit tests (Vitest) in watch mode
pnpm build:lib    # builds to dist/ngx-fieldwright
```

## Publishing

```sh
pnpm build:lib
cd dist/ngx-fieldwright
pnpm publish
```
