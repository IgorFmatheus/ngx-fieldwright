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

## Where state lives

- **Form state:** in the model signal, local to each form ([ADR 0001](adr/0001-signal-forms.md)).
- **Editor state:** in a SignalStore, because undo, redo and history are shared across panels.
- **RxJS:** handles the autosaved draft, where timing, cancellation and retries matter.

## Extension points

The application registers what the JSON can only name:

- **Field kinds**, through the public API. A new kind provides only the control; label, hint and error come from the shared base (RF-08).
- **Custom validators**, referenced by name with `"validator": "<name>"`.
- **Data sources** for remote options and lookups, referenced by name, never by URL.
