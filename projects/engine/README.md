# ngx-fieldwright

Angular 22 library that turns a JSON definition into an accessible, validated and typed form, built on Signal Forms.

> **Status:** not implemented yet. See the [project README](../../README.md) and the [documentation](../../docs/README.md) for what version 1 will do.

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
