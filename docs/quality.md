# Quality and security

## Quality goals

CI blocks the merge when any of these goals fails.

| Area                 | Goal                                                                      | How it is checked                                                                         |
| -------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Accessibility        | WCAG 2.2 AA; errors linked to their field; focus moves to the first error | axe in Playwright, plus a manual screen-reader script                                     |
| Input responsiveness | INP of at most 200 ms with 200 fields                                     | Measured in Playwright against a production build ([`perf.spec.ts`](../e2e/perf.spec.ts)) |
| Size                 | A budget set after the first measurement, never exceeded without an ADR   | Bundle budget in the build                                                                |
| Types                | Strict mode, no `any` in the public API                                   | TypeScript and ESLint                                                                     |
| Core tests           | Every contract rule has an accepted and a rejected case                   | Vitest                                                                                    |

## Security

The definition may come from an admin panel or a third party, so it is treated as untrusted input:

- Text is rendered through interpolation. `innerHTML` and `bypassSecurityTrust*` are forbidden by lint.
- Regular expressions in the JSON are rejected, to avoid hangs caused by malicious patterns.
- There are limits on fields, options, JSON size and depth.
- Fields marked `sensitive` never go into the draft or the logs.
- The demo uses CSP and Trusted Types, as [Angular recommends](https://angular.dev/best-practices/security).
- The README warns that the server must validate everything again; a hidden field is not access control.
