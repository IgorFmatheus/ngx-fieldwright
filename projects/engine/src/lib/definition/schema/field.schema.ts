import * as z from 'zod';

import { conditionSchema } from './condition.schema';
import { identifier, plainText } from './common';
import { valueRuleSchema } from './rule.schema';

/** Properties every field has, groups included. */
const fieldBase = {
  name: identifier('Field names'),
  label: plainText(),
  hint: plainText().optional(),
  visibleWhen: conditionSchema.optional(),
};

/** Properties of fields that hold a value. */
const valueFieldBase = {
  ...fieldBase,
  required: z.boolean().optional(),
  requiredMessage: plainText().optional(),
  requiredWhen: conditionSchema.optional(),
  rules: z.array(valueRuleSchema).optional(),
  sensitive: z.boolean().optional(),
};

export const textFieldSchema = z.strictObject({ kind: z.literal('text'), ...valueFieldBase });
export const numberFieldSchema = z.strictObject({ kind: z.literal('number'), ...valueFieldBase });
export const checkboxFieldSchema = z.strictObject({
  kind: z.literal('checkbox'),
  ...valueFieldBase,
});
export const dateFieldSchema = z.strictObject({ kind: z.literal('date'), ...valueFieldBase });

export const selectOptionSchema = z.strictObject({
  value: z.union([z.string(), z.number()]),
  label: plainText(),
});

export const selectFieldSchema = z.strictObject({
  kind: z.literal('select'),
  ...valueFieldBase,
  options: z.array(selectOptionSchema).min(1, 'A select needs at least one option'),
});

// Properties are listed inline: spreading an object into a recursive schema stops
// TypeScript from inferring its type.
export const groupFieldSchema = z.strictObject({
  kind: z.literal('group'),
  name: fieldBase.name,
  label: fieldBase.label,
  hint: fieldBase.hint,
  visibleWhen: fieldBase.visibleWhen,
  get fields() {
    return z
      .array(
        z.discriminatedUnion('kind', [
          textFieldSchema,
          numberFieldSchema,
          selectFieldSchema,
          checkboxFieldSchema,
          dateFieldSchema,
          groupFieldSchema,
        ]),
      )
      .min(1, 'A group needs at least one field');
  },
});

export const fieldSchema = z.discriminatedUnion('kind', [
  textFieldSchema,
  numberFieldSchema,
  selectFieldSchema,
  checkboxFieldSchema,
  dateFieldSchema,
  groupFieldSchema,
]);

export type TextField = z.output<typeof textFieldSchema>;
export type NumberField = z.output<typeof numberFieldSchema>;
export type SelectField = z.output<typeof selectFieldSchema>;
export type SelectOption = z.output<typeof selectOptionSchema>;
export type CheckboxField = z.output<typeof checkboxFieldSchema>;
export type DateField = z.output<typeof dateFieldSchema>;
export type GroupField = z.output<typeof groupFieldSchema>;
export type FieldDefinition = z.output<typeof fieldSchema>;
export type ValueField = Exclude<FieldDefinition, GroupField>;
