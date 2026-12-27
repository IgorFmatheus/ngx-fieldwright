import * as z from 'zod';

import {
  BETWEEN_OPS,
  COMPARISON_OPS,
  EQUALITY_OPS,
  FORMATS,
  LENGTH_OPS,
  LIST_OPS,
  READINGS,
} from '../operators';
import { fieldReference, identifier, plainText, scalar } from './common';
import { conditionSchema } from './condition.schema';

/** Properties every value rule may carry. */
const ruleBase = {
  message: plainText().optional(),
  when: conditionSchema.optional(),
};

const exactlyOneValueSource = (rule: { value?: unknown; valueFrom?: unknown }) =>
  (rule.value === undefined) !== (rule.valueFrom === undefined);
const valueSourceError = {
  message: 'Use either "value" or "valueFrom", exactly one of them',
  path: ['value'],
};

const comparisonRule = z
  .strictObject({
    op: z.enum(COMPARISON_OPS),
    value: z.union([z.number(), z.string()]).optional(),
    valueFrom: fieldReference().optional(),
    read: z.enum(READINGS).optional(),
    ...ruleBase,
  })
  .refine(exactlyOneValueSource, valueSourceError);

const equalityRule = z
  .strictObject({
    op: z.enum(EQUALITY_OPS),
    value: scalar().optional(),
    valueFrom: fieldReference().optional(),
    read: z.enum(READINGS).optional(),
    ...ruleBase,
  })
  .refine(exactlyOneValueSource, valueSourceError);

const betweenRule = z.strictObject({
  op: z.enum(BETWEEN_OPS),
  value: z.tuple([z.union([z.number(), z.string()]), z.union([z.number(), z.string()])]),
  read: z.enum(READINGS).optional(),
  ...ruleBase,
});

const listRule = z.strictObject({
  op: z.enum(LIST_OPS),
  value: z.array(z.union([z.string(), z.number()])).min(1, 'Expected a non-empty list'),
  ...ruleBase,
});

const lengthRule = z.strictObject({
  op: z.enum(LENGTH_OPS),
  value: z.number().int('Expected a whole number').min(0, 'Expected zero or more'),
  ...ruleBase,
});

const formatRule = z.strictObject({
  op: z.literal('format'),
  value: z.enum(FORMATS),
  ...ruleBase,
});

const integerRule = z.strictObject({ op: z.literal('integer'), ...ruleBase });

const maxDecimalsRule = z.strictObject({
  op: z.literal('maxDecimals'),
  value: z.number().int('Expected a whole number').min(0, 'Expected zero or more'),
  ...ruleBase,
});

const multipleOfRule = z.strictObject({
  op: z.literal('multipleOf'),
  value: z.number().positive('Expected a number greater than zero'),
  ...ruleBase,
});

const acceptedRule = z.strictObject({ op: z.literal('accepted'), ...ruleBase });

/** A rule from the operator catalogue, chosen by its `op`. */
export const operatorRuleSchema = z.discriminatedUnion('op', [
  comparisonRule,
  equalityRule,
  betweenRule,
  listRule,
  lengthRule,
  formatRule,
  integerRule,
  maxDecimalsRule,
  multipleOfRule,
  acceptedRule,
]);

/** `{ validator: "cpf" }`: a validator registered by the application, referenced by name only. */
export const validatorRuleSchema = z.strictObject({
  validator: identifier('Validator names'),
  ...ruleBase,
});

export const valueRuleSchema = z.union([operatorRuleSchema, validatorRuleSchema]);

/** Index of the union member a raw rule is meant to be, chosen by its keys. */
export function ruleBranch(raw: unknown): number {
  return raw !== null && typeof raw === 'object' && 'validator' in raw && !('op' in raw) ? 1 : 0;
}

export type OperatorRule = z.output<typeof operatorRuleSchema>;
export type ValidatorRule = z.output<typeof validatorRuleSchema>;
export type ValueRule = z.output<typeof valueRuleSchema>;
