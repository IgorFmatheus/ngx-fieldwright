# Field groups and lookups

The original tool already had these two features, and the new version keeps them: reusing another group's data, and looking up information by CPF, CEP or CNPJ.

## Reusing another group's data

A contract's contractor and holder have nearly the same fields. A switch on the holder, "Use the contractor's information", brings the data over and locks the repeated fields.

```json
{
  "templates": {
    "person": [
      { "kind": "text", "name": "cpf", "label": "CPF", "required": true },
      { "kind": "text", "name": "fullName", "label": "Full name", "required": true }
    ]
  },
  "fields": [
    { "kind": "group", "name": "contractor", "label": "Contractor", "use": "person" },
    {
      "kind": "group",
      "name": "holder",
      "label": "Holder",
      "use": "person",
      "fields": [{ "kind": "text", "name": "kinship", "label": "Relationship to the contractor" }],
      "copyFrom": { "group": "contractor", "label": "Use the contractor's information" }
    }
  ]
}
```

- **Shared template:** the repeated fields are defined once in `templates`, and each group adds only what is different.
- **On:** the shared fields become read-only and follow the contractor while it is edited. Fields that only the holder has stay editable.
- **Errors:** a locked field reports no error; the fix is made in the source field.
- **Off:** the fields unlock and go back to what the user had typed before.
- **Result:** `toPayload()` delivers complete data in both groups.
- **References:** inside the group, a rule uses the field name; outside it, it uses the path, such as `contractor.cpf`.

## Looking up CPF, CEP or CNPJ

When one of these fields is complete, the engine checks the format, queries the source and fills the related fields.

| Field | Checked before the lookup       | Fills        |
| ----- | ------------------------------- | ------------ |
| CPF   | Check digits                    | Person data  |
| CEP   | Eight digits                    | Address      |
| CNPJ  | Check digits, accepting letters | Company data |

```json
{
  "kind": "text",
  "name": "cep",
  "label": "CEP",
  "lookup": {
    "source": "cep",
    "fill": { "street": "logradouro", "city": "localidade" },
    "notFoundMessage": "CEP not found. Check the digits.",
    "onUnavailable": "allowManual"
  }
}
```

- **When it queries:** only with a valid format. If the value changes mid-flight, the previous lookup is cancelled.
- **While it queries:** the field itself shows the loading state, and submission waits for the response.
- **Not found:** the message appears in the field's component.
- **Service down:** `block` prevents submission and offers a retry; `allowManual` lets the user fill the fields by hand and marks the data as unverified in the result.
- **Locked group:** does not query again, because the data already comes from the source group.
- **Privacy:** the application provides the source, and the server controls who may look up a CPF and how often. The response never goes into the draft or the logs, and the demo uses fictitious data only.

The CNPJ has changed since the original tool: [new registrations may contain letters since July 31, 2026](https://agenciabrasil.ebc.com.br/economia/noticia/2026-07/cnpj-alfanumerico-comeca-ser-emitido-nesta-sexta). Validation that only accepts digits would reject new companies.
