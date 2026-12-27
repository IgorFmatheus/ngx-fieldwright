# Architecture decision records

Each significant choice is recorded here with its alternatives and its cost. A decision stays **Proposed** until it is approved; then its status changes to **Accepted**, or to **Rejected** if it is turned down (the record stays, so the option is known to have been considered). Accepted records are not edited; a later decision that reverses one marks it **Superseded** and links to the new record.

| ADR                                   | Decision                                                 | Status   |
| ------------------------------------- | -------------------------------------------------------- | -------- |
| [0001](0001-signal-forms.md)          | Use Signal Forms for the form model                      | Proposed |
| [0002](0002-own-engine.md)            | Build our own engine instead of adopting a library       | Proposed |
| [0003](0003-conditions-as-data.md)    | Represent conditions as data, separate from their effect | Proposed |
| [0004](0004-zod-as-type-source.md)    | Use Zod as the source of the definition types            | Proposed |
| [0005](0005-angular-cli-workspace.md) | Use an Angular CLI workspace                             | Proposed |

New records copy [template.md](template.md) and take the next number.
