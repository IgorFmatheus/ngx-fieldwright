# Roadmap

Stage 3 is enough to go into the portfolio. The later stages add value without blocking publication.

1. **Foundation:** Angular 22 workspace, CI, lint, OpenSpec, `CLAUDE.md` and the first three ADRs.
2. **Core:** contract, validation and compilation (RF-02 to RF-05 and RF-10), with tests and no UI.
3. **First public demo:** the five field kinds, groups, the JSON editor with preview, and accessibility (RF-01).
4. **Comparison:** the [2022 vs 2026](2022-vs-2026.md) document, with sources, illustrative excerpts and first-hand accounts of the original tool.
5. **Advanced features:** remote sources, custom fields, drafts, reusing another group's data and rule explanations (RF-07 to RF-09, RF-11 and RF-12). RF-06, lookups, was discontinued.
6. **Publication:** npm package, documentation in English and an article about the reimplementation.

Requirement IDs refer to [Requirements](requirements.md).

## Risks

- **The comparison may read as opinion.** Every claim needs a source, an excerpt or a first-hand account.
- **The dynamic model loses per-field types.** The official guide also needs casts; here they stay inside the compiler, covered by tests.
- **Scope may grow.** Nothing is added before stage 3 unless something else is removed.
- **Former employer's code.** Nothing is copied; names, data and rules are new.
