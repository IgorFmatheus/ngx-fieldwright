# Field groups

The original tool could reuse another group's data, and the new version keeps it (RF-11).

Looking up CPF, CEP or CNPJ to fill related fields was planned as RF-06 and has been discontinued; see [Requirements](requirements.md#discontinued). The CPF, CNPJ and CEP **formats** are still checked as value rules ([Validation rules](validation-rules.md#formats)).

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
