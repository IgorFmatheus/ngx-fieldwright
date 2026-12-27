# Tasks

## 1. Setup

- [ ] 1.1 Remove the placeholder `NgxFieldwright` component and its spec, and create `projects/engine/src/lib/definition/` with an `index.ts`; verify `pnpm build:lib` succeeds with an empty public API
- [ ] 1.2 Add `zod` to `projects/engine/package.json` `dependencies` and to `allowedNonPeerDependencies` of the library build in `angular.json`; verify `pnpm build:lib` emits no non-peer dependency warning and `dist/ngx-fieldwright/package.json` lists `zod`
- [ ] 1.3 Add shared test fixtures in `definition/testing/fixtures.ts`: the customer-signup example, the state tax ID example, the legal guardian example and a builder for N-field definitions; verify they type-check with `pnpm test:watch` running

## 2. Issue model and entry point

- [ ] 2.1 Implement `DefinitionIssue`, `DefinitionIssueCode`, `DefinitionResult` and the `pathText` formatter (`fields[1].visibleWhen.field`, empty path as root); verify with unit tests for key, index and empty paths
- [ ] 2.2 Implement `parseDefinition(input, options)` skeleton: string input → length check → `JSON.parse` → `invalid_json` issue on failure; verify accepted (object input, valid JSON string) and rejected (`{"schemaVersion": 1,`) cases
- [ ] 2.3 Ensure the result is a strict union (definition xor issues) and test that an invalid result has no `definition` property

## 3. Limits

- [ ] 3.1 Implement `DEFAULT_DEFINITION_LIMITS` and the iterative limits walk (depth, total fields, options per select); verify accepted at the limit and rejected one above for each limit (1,000,000 chars, depth 32, 500 fields, 1,000 options)
- [ ] 3.2 Verify a 10,000-level nested input returns a single depth issue without a stack overflow, and that a limit issue suppresses shape issues
- [ ] 3.3 Support `options.limits` overrides; verify 600 fields pass with `maxFields: 1000` and fail with the default

## 4. Shape schema

- [ ] 4.1 Implement the version check before schema parsing; verify `schemaVersion` 1 accepted, and 2, missing and `"1"` rejected with `unsupported_version` naming version 1
- [ ] 4.2 Implement root and field schemas (`text`, `number`, `select`, `checkbox`, `date`, recursive `group`) with `z.strictObject`; verify each kind accepted, unknown `kind` rejected with one issue at `kind`, missing `label` rejected, empty `fields` rejected, `required` on a group rejected
- [ ] 4.3 Implement select options shape (non-empty list, `value` string or number, non-empty `label`); verify accepted and rejected (empty list, missing label) cases
- [ ] 4.4 Implement field name format; verify `fullName`, `cpf_2` accepted and `full-name`, `2cpf`, `""` rejected
- [ ] 4.5 Implement condition schemas (comparison, `is`, `all`/`any` with min 2); verify the state tax ID example accepted, a one-item composite rejected at `requiredWhen.any`, and a mixed `{field, op, is}` object rejected
- [ ] 4.6 Implement value-rule schemas per family plus `{ validator }`, with `message`, `when`, `valueFrom`, `read`; verify the legal guardian example accepted and `integer` with a `value`, `value` plus `valueFrom`, empty `message` rejected
- [ ] 4.7 Implement the Zod-issue mapper: one `unknown_property` per unrecognized key, `regex_not_allowed` for `pattern`/`regex` keys and ops, branch filtering for known `kind`s; verify `placeholderHtml`, `lookup`, `templates`, `copyFrom` and `source` each rejected at their own path, and `{ "op": "pattern" }` and `"regex"` property rejected with `regex_not_allowed`
- [ ] 4.8 Verify several shape problems are reported together (missing label plus unknown kind gives two issues) and export the inferred types; verify with a type-level test that `FormDefinition` has no `any`

## 5. Semantic checks

- [ ] 5.1 Build the field index and the reference resolver; verify sibling-first resolution inside `holder`, absolute `contractor.cpf` from the root, and unresolved `personTyp` rejected with `unknown_reference`
- [ ] 5.2 Implement duplicate-name check per scope; verify duplicate root `email` rejected at the second field and same name in two groups accepted
- [ ] 5.3 Implement duplicate select option values; verify the second `"company"` option rejected at its `value`
- [ ] 5.4 Implement `RULE_KINDS` and the rule-compatibility check; verify one accepted and one rejected kind per family, `multipleOf` on a date rejected at `op`, any rule on a group rejected
- [ ] 5.5 Implement `valueFits` for rules (number, ISO date, `"today"`, lengths, `maxDecimals`, positive `multipleOf`, `between` order, non-empty `in`, `format` enum); verify accepted and rejected cases for each, including `"today"` accepted and `[10, 1]` rejected
- [ ] 5.6 Implement condition-target checks (operator per referenced kind, value type, select membership, no value comparison on groups, no `is: required` on groups); verify `"companny"` and `"100000"` rejected and the customer-signup example accepted
- [ ] 5.7 Implement `read: "age"` and `valueFrom` checks; verify age on a date accepted, on a number rejected, `endDate > startDate` accepted, `valueFrom` to a text field or to itself rejected
- [ ] 5.8 Implement `requiredMessage` without `required`/`requiredWhen` rejection; verify accepted and rejected cases
- [ ] 5.9 Implement composite depth limit (5); verify depth 5 accepted and depth 6 rejected at the sixth-level composite
- [ ] 5.10 Implement validator name check against `options.validators`; verify `cnh` rejected when only `cpf` is registered and accepted when no registry is given
- [ ] 5.11 Verify semantic problems are reported together (duplicate `email` plus missing `age` gives two issues) and that semantics do not run when the shape is invalid

## 6. Cycle detection

- [ ] 6.1 Build the visible/required dependency graph (group, `visibleWhen`, `requiredWhen`, `is` edges); verify edges with a unit test on a small definition
- [ ] 6.2 Implement iterative three-color DFS and cycle rendering; verify `a:visible → b:visible → a:visible`, self-reference `a:required → a:required`, a cycle through a group, and the chain-without-cycle case accepted
- [ ] 6.3 Verify each distinct cycle is reported once and that a 500-field definition without cycles validates in under one second

## 7. Public API and docs

- [ ] 7.1 Export `parseDefinition`, the types, `DefinitionIssueCode` and `DEFAULT_DEFINITION_LIMITS` from `public-api.ts`; verify `pnpm build:lib` and that the demo can import them from `ngx-fieldwright`
- [ ] 7.2 Update `docs/definition-contract.md` with the limits table, reference rules and issue format; verify its JSON examples pass `parseDefinition` in a docs test (`definition/docs-examples.spec.ts`)

## 8. Integration

- [ ] 8.1 Run `pnpm check` and `pnpm e2e`; verify all pass with no lint warnings
- [ ] 8.2 Run `openspec validate add-definition-validation --strict`; verify it is valid

## Workflow follow-up

- Approve ADR 0003 and ADR 0004 before archiving.
- Archive the change with `/openspec-archive-change` once the review is done, then verify `openspec/specs/form-definition/spec.md` was created.
