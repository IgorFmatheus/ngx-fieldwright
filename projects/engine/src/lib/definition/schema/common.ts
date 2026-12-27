import * as z from 'zod';

/** A string that is not empty once surrounding spaces are ignored. Rendered as text, never as HTML. */
export const plainText = () =>
  z.string().refine((value) => value.trim().length > 0, { message: 'Must not be empty' });

const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

/** A field or validator name: starts with a letter; letters, digits and underscores only. */
export const identifier = (what: string) =>
  z
    .string()
    .regex(
      NAME,
      `${what} must start with a letter and contain only letters, digits and underscores`,
    );

/** A reference to a field: a name, or a dotted path from the root such as `contractor.cpf`. */
export const fieldReference = () =>
  z
    .string()
    .regex(
      /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/,
      'Field references are a field name or a dotted path such as "contractor.cpf"',
    );

/** Any value a rule or condition may compare against. Its fit is checked against the field later. */
export const scalar = () => z.union([z.string(), z.number(), z.boolean()]);

export const comparableValue = () =>
  z.union([scalar(), z.array(z.union([z.string(), z.number()]))]);
