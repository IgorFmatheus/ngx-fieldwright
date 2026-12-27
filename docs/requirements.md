# Requirements

Version 1 must be small and complete: a live demo, the comparison with 2022, and documentation in English.

## What each part demonstrates

Each part of the project answers something the researched job postings ask for:

| What the postings ask for                                                                                                                                          | Where it shows up in the project                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Current Angular, RxJS and tests ([Brazilian posting](https://github.com/frontendbr/vagas/issues/8540))                                                             | Signal Forms in the engine, RxJS in the autosaved draft, Vitest and Playwright |
| NgRx and a design system, as a plus ([same posting](https://github.com/frontendbr/vagas/issues/8540))                                                              | SignalStore in the editor, field components with theme tokens                  |
| Signals and modern state ([BRQ](https://freehire.me/jobs/desenvolvedor-a-frontend-angular-pleno-brq-vkucsiv5))                                                     | The form model and reactive rules                                              |
| Performance, accessibility and architecture decisions ([NTT DATA](https://freehire.me/jobs/senior-frontend-engineer-react-angular-ntt-data-europe-latam-uproovg7)) | Goals measured in CI, WCAG 2.2 AA and ADRs                                     |
| Critical use of AI ([NTT DATA](https://freehire.me/jobs/senior-frontend-engineer-react-angular-ntt-data-europe-latam-uproovg7))                                    | Versioned OpenSpec specs and a README section on how changes are reviewed      |

## Out of scope for version 1

- A runnable copy of the old version; 2022 appears only in the documentation
- A drag-and-drop visual editor; version 1 has a JSON editor with a live preview
- Repeatable lists, multi-step forms and file upload
- Adapters for Material, PrimeNG or other component libraries
- A backend; the demo uses mock data
- Looking up CPF, CEP or CNPJ in external services (RF-06, discontinued)
- Micro-frontends, which solve no problem this project has

## Functional requirements

Version 1 has eleven active requirements; RF-06 was discontinued and its ID is not reused. Each one becomes an OpenSpec change and at least one automated test.

| ID    | The engine must                                                           | Done when                                                                                                                                           |
| ----- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-01 | Render text, number, select, checkbox and date fields, alone or in groups | A definition with all five kinds and one group works with the keyboard alone                                                                        |
| RF-02 | Validate the definition before rendering                                  | An invalid definition shows the path and the reason, and no field is rendered                                                                       |
| RF-03 | Apply value rules and show the custom or default message                  | Every operator has an accepted and a rejected case; the message appears in the field's component after the user leaves the field or tries to submit |
| RF-04 | Apply required, visibility and composite rules                            | The cases in [Validation rules](validation-rules.md) pass, and a hidden field does not block submission                                             |
| RF-05 | Validate across fields                                                    | "End date before start date" produces an error on the end date field                                                                                |
| RF-06 | ~~Look up CPF, CEP and CNPJ and fill the related fields~~                 | **Discontinued**, see below                                                                                                                         |
| RF-07 | Load remote options from registered sources                               | Shows loading, empty and error states, with a retry option                                                                                          |
| RF-08 | Accept new field kinds without changing the engine                        | The demo registers a star-rating field through the public API                                                                                       |
| RF-09 | Autosave a draft                                                          | After a page reload the draft comes back; if the definition changed, the draft is discarded with a notice                                           |
| RF-10 | Deliver a clean result                                                    | `toPayload()` contains no hidden and no unknown fields                                                                                              |
| RF-11 | Reuse another group's data through a switch                               | When on, the fields lock and follow the source; when off, they return to what the user had typed                                                    |
| RF-12 | Explain the rules to whoever configures the form, in the editor preview   | Selecting a field shows each condition as met or not met, with the current value                                                                    |

Details: RF-03 to RF-05 in [Validation rules](validation-rules.md), RF-11 in [Field groups](field-groups.md), RF-02 and RF-10 in [Definition contract](definition-contract.md).

## Discontinued

- **RF-06, looking up CPF, CEP and CNPJ** (discontinued on 2026-12-27). Those fields were examples from the original tool, and there is no data source to query: the feature would need asynchronous validation, cancellation and a backend, and none of that is needed to demonstrate the engine. The formats remain covered by value rules (`format`: `cpf`, `cnpj`, `cep`). The ID is not reused.
