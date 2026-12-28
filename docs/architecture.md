# Architecture

The engine has two layers: a core with no components, easy to test, and an Angular layer that only draws what the core has approved.

```mermaid
---
title: Nothing is rendered before the definition is validated
---
flowchart LR
  def["JSON definition<br/><small>comes from the API or the editor<br/>declares fields and rules<br/>has schemaVersion</small>"]
  subgraph core["Core, no components"]
    direction LR
    val["Validation<br/><small>shape, with Zod<br/>references and cycles<br/>rejects and says why</small>"]
    comp["Compilation<br/><small>buildModel: initial values<br/>buildSchema: rules</small>"]
  end
  subgraph ui["Angular, with UI"]
    direction RL
    sf["Signal Forms<br/><small>field value and state<br/>reactive validation<br/>visibility</small>"]
    ren["Renderer<br/><small>one component per kind<br/>label, hint and error<br/>heavy fields on demand</small>"]
  end
  app["App using the engine<br/><small>receives toPayload()<br/>registers validators<br/>registers data sources</small>"]
  def --> val --> comp --> sf --> ren --> app
```

## Repository layout

The repository holds the library, the demo and the documentation:

```text
projects/
  engine/              ngx-fieldwright library, published to npm
    src/lib/
      definition/      Zod schema, reference checks, versions
      compiler/        buildModel, buildSchema, toPayload
      renderer/        field components and kind registry
  demo/                JSON editor with live preview
e2e/                   end-to-end and accessibility tests
docs/
  2022-vs-2026.md      comparison with the original tool
  adr/                 decisions
openspec/              specs and changes
```

The workspace uses the Angular CLI, not Nx ([ADR 0005](adr/0005-angular-cli-workspace.md)).

## Compiling a form

The compiler turns a validated definition into a Signal Forms model and schema:

```ts
const result = parseDefinition(json, { validators: Object.keys(validators) });
if (result.ok) {
  const { model, form } = createForm(result.definition, {
    today: todaySignal, // YYYY-MM-DD, or a signal holding it; the engine never reads the clock
    locale: 'pt-BR', // dates and numbers inside messages; defaults to en-US
    validators, // { name: { message, check(value) } }
  });
}
```

- **`buildModel` and `buildSchema`** are the two pieces `createForm` uses. An application can call them directly to compose the compiled schema with its own Signal Forms logic.
- **Each value field gets one validator**, which reports one error per failed rule, in definition order. Every error has `kind: 'fw.rule'`, the final `message` and the rule it comes from; `isRuleError` recognises them.
- **Operators are plain functions**, shared by value rules and conditions, and tested without Angular.

## Rendering a form

`<fw-form>` draws a compiled form with Angular Material ([ADR 0006](adr/0006-angular-material.md)). The application projects its own buttons:

```html
<fw-form [form]="compiled" (submitted)="save($event)">
  <button mat-flat-button type="submit">Save</button>
</fw-form>
```

- **One component per kind:** text, number, select, checkbox and date. A group is a `<fieldset>` with its label as the legend. Hidden fields are not rendered; their values stay in the model.
- **Label, hint and errors** come from the definition and the field state. Messages are shown as text, linked to the control with `aria-describedby`, once the field is touched or a submit was attempted.
- **Submit** marks every field as touched. A valid form emits its clean result, `toPayload(compiled)`, through `(submitted)`; an invalid one moves focus to the first field with an error, in definition order.
- **Dates** are stored as `YYYY-MM-DD` and shown in the application's date locale (`MAT_DATE_LOCALE`, which defaults to `LOCALE_ID`).
- **Applications** install `@angular/material` and include a Material theme.

## Where state lives

- **Form state:** in the model signal, local to each form ([ADR 0001](adr/0001-signal-forms.md)).
- **Editor state:** in a SignalStore, because undo, redo and history are shared across panels.
- **RxJS:** handles the autosaved draft, where timing, cancellation and retries matter.

## Extension points

The application registers what the JSON can only name:

- **Field kinds**, through the public API. A new kind provides only the control; label, hint and error come from the shared base (RF-07).
- **Custom validators**, referenced by name with `"validator": "<name>"`.
- **Data sources** for remote options, referenced by name, never by URL.
