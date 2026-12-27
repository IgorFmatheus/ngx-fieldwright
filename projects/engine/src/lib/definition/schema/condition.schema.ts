import * as z from 'zod';

import { READINGS, VALUE_OPS } from '../operators';
import { comparableValue, fieldReference } from './common';

/** `{ field, op, value? }`: compares the value (or a reading) of another field. */
export const comparisonConditionSchema = z.strictObject({
  field: fieldReference(),
  op: z.enum(VALUE_OPS),
  value: comparableValue().optional(),
  read: z.enum(READINGS).optional(),
});

/** `{ field, is }`: the result of another field's visibility or required rule. */
export const ruleResultConditionSchema = z.strictObject({
  field: fieldReference(),
  is: z.enum(['visible', 'required']),
});

/** `{ all: [...] }`: true when every condition is true (AND). */
export const allConditionSchema = z.strictObject({
  get all() {
    return z.array(conditionSchema).min(2, 'A composite needs at least two conditions');
  },
});

/** `{ any: [...] }`: true when at least one condition is true (OR). */
export const anyConditionSchema = z.strictObject({
  get any() {
    return z.array(conditionSchema).min(2, 'A composite needs at least two conditions');
  },
});

/** A condition only answers true or false; the property holding it decides the effect (ADR 0003). */
export const conditionSchema = z.union([
  comparisonConditionSchema,
  ruleResultConditionSchema,
  allConditionSchema,
  anyConditionSchema,
]);

/** Index of the union member a raw condition is meant to be, chosen by its keys. */
export function conditionBranch(raw: unknown): number {
  if (raw !== null && typeof raw === 'object') {
    if ('all' in raw) return 2;
    if ('any' in raw) return 3;
    if ('is' in raw) return 1;
  }
  return 0;
}

export type ComparisonCondition = z.output<typeof comparisonConditionSchema>;
export type RuleResultCondition = z.output<typeof ruleResultConditionSchema>;
export type AllCondition = z.output<typeof allConditionSchema>;
export type AnyCondition = z.output<typeof anyConditionSchema>;
export type Condition = z.output<typeof conditionSchema>;
