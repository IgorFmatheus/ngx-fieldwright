import * as z from 'zod';

import { fieldSchema } from './field.schema';
import { plainText } from './common';

export const CURRENT_SCHEMA_VERSION = 1;
export const SUPPORTED_SCHEMA_VERSIONS: readonly number[] = [CURRENT_SCHEMA_VERSION];

/** The root of a definition, `schemaVersion: 1` (docs/definition-contract.md). */
export const definitionSchema = z.strictObject({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  id: plainText(),
  title: plainText().optional(),
  fields: z.array(fieldSchema).min(1, 'A definition needs at least one field'),
});

export type FormDefinition = z.output<typeof definitionSchema>;
