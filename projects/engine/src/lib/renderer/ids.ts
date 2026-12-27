let next = 0;

/** A document-unique id for linking hints and errors to their control. */
export const uniqueId = (prefix: string): string => `${prefix}-${(next += 1)}`;
