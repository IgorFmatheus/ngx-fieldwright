# Definition contract

The definition is a versioned JSON document that contains only data. The Zod schema is the source of the types and rejects any unknown property ([ADR 0004](adr/0004-zod-as-type-source.md)).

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

## Contract rules

- **Conditions are data.** Operators, composites and messages are described in [Validation rules](validation-rules.md). There are no string expressions.
- **Custom validators have names.** The JSON says `"validator": "cpf"`, and the code is registered by the application.
- **So do remote sources.** The JSON names a registered source, never a URL.
- **References are checked.** Duplicate names, missing fields, cycles between conditions and values of an incompatible type are rejected.
- **A breaking change bumps `schemaVersion`.** A function migrates the previous version to the new one.

## Validation happens before rendering

Nothing is rendered until the definition passes validation (RF-02). The engine exposes one entry point:

```ts
import { parseDefinition } from 'ngx-fieldwright';

const result = parseDefinition(jsonTextOrValue, { validators: ['cpf'] });
if (result.ok) {
  render(result.definition); // typed FormDefinition
} else {
  show(result.issues); // every problem, with path and reason
}
```

The result holds either the typed definition or the issues, never both, so an invalid definition cannot be rendered. Validation runs in three phases:

1. **Limits**, on the raw input, stopping at the first one exceeded.
2. **Shape**, against the Zod schema, reporting every problem.
3. **Meaning**, only when the shape is valid, again reporting every problem: names, references, rules per field kind, value types and cycles.

See [Architecture](architecture.md).

### Issues

Each issue has a stable `code`, the `path` as keys and indexes, the same path as readable text and a message in English:

```json
{
  "code": "unknown_reference",
  "path": ["fields", 1, "visibleWhen", "field"],
  "pathText": "fields[1].visibleWhen.field",
  "message": "There is no field \"personTyp\""
}
```

| Code                            | Meaning                                                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `invalid_json`                  | The text is not valid JSON                                                                                             |
| `limit_exceeded`                | A resource limit was exceeded                                                                                          |
| `unsupported_version`           | `schemaVersion` is missing or not supported                                                                            |
| `invalid_shape`                 | A property is missing or has the wrong type or value                                                                   |
| `unknown_property`              | A property the contract does not declare                                                                               |
| `regex_not_allowed`             | A `pattern` or `regex` property or operator                                                                            |
| `duplicate_name`                | Two fields share a name in the same scope                                                                              |
| `duplicate_option`              | Two options of a select share a value                                                                                  |
| `unknown_reference`             | A condition or `valueFrom` names a field that does not exist                                                           |
| `incompatible_reference`        | The referenced field cannot be used there (a group's value, a field compared with itself, `valueFrom` of another kind) |
| `incompatible_value`            | The value does not fit the operator or the field kind                                                                  |
| `rule_not_allowed`              | The operator or reading is not allowed for the field kind                                                              |
| `unknown_validator`             | The validator name is not registered by the application                                                                |
| `condition_too_deep`            | Composite conditions nest deeper than the limit                                                                        |
| `required_message_without_rule` | `requiredMessage` without `required` or `requiredWhen`                                                                 |
| `cycle`                         | Conditions depend on each other, such as `a:visible → b:visible → a:visible`                                           |

### Names and references

- A field `name` starts with a letter and contains only letters, digits and underscores. Names are unique among siblings: the root fields, or the fields of one group.
- A plain name in a condition or `valueFrom` refers to the nearest field with that name: first the siblings of the field that declares it, then each enclosing group up to the root.
- A dotted path such as `contractor.cpf` is read from the root.

## The result: `toPayload()`

In Signal Forms, `hidden()` skips the field's validation but does not clear its value. Data typed in and then hidden would be submitted, so the engine provides `toPayload(compiled)`, which returns a clean result (RF-09). `<fw-form>` emits it through `(submitted)`.

- **Only visible, declared fields.** Hidden fields and hidden groups are left out, whatever their value, and so are model keys the definition does not declare. A visible group whose fields are all hidden is `{}`.
- **Every visible value field appears.** An empty value is `null` for every kind: empty or whitespace-only text, an empty number, no selection, an empty or invalid date.
- **Text is trimmed**, a select value that is not one of its options is `null`, a checkbox is `true` or `false`, and a date is `YYYY-MM-DD`.
- **The model is not changed**: `compiled.model()` still holds what the user typed.

```json
{ "personType": "person", "nickname": "Ana", "age": null, "start": "2026-01-15", "terms": true }
```

## Limits

Because the definition is untrusted input, the engine checks these limits before anything else, and it rejects regular expressions anywhere. The application can override each limit with `parseDefinition(input, { limits })`; the defaults are exported as `DEFAULT_DEFINITION_LIMITS`.

| Limit                                           | Default              |
| ----------------------------------------------- | -------------------- |
| JSON text length                                | 1,000,000 characters |
| Nesting of objects and lists                    | 32 levels            |
| Fields, counting groups and nested fields       | 500                  |
| Options in one select                           | 1,000                |
| Nesting of composite conditions (`all` / `any`) | 5 levels             |

See [Quality and security](quality.md#security).
