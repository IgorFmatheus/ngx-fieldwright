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

Nothing is rendered until the definition passes validation (RF-02). An invalid definition produces the path and the reason, and no field appears. See [Architecture](architecture.md).

## The result: `toPayload()`

In Signal Forms, `hidden()` skips the field's validation but does not clear its value. Data typed in and then hidden would be submitted, so the engine provides `toPayload()`, which returns a clean result with no hidden and no unknown fields (RF-10).

## Limits

Because the definition is untrusted input, the contract also enforces limits on the number of fields, the number of options, the JSON size and the nesting depth, and it rejects regular expressions. See [Quality and security](quality.md#security).
