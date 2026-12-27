import type { Format, ValueKind, ValueOp } from '../definition/operators';
import type { OperatorRule } from '../definition/schema/rule.schema';
import type { SelectOption } from '../definition/schema/field.schema';

type ComparisonOp = 'greaterThan' | 'greaterOrEqual' | 'lessThan' | 'lessOrEqual' | 'between';

/**
 * The default English messages (docs/validation-rules.md). A rule's own `message` replaces them.
 * Templates accept `{label}` and `{value}`.
 */
export const DEFAULT_MESSAGES = {
  number: {
    greaterThan: '{label} must be greater than {value}',
    greaterOrEqual: '{label} must be at least {value}',
    lessThan: '{label} must be less than {value}',
    lessOrEqual: '{label} must be at most {value}',
    between: '{label} must be between {value}',
  },
  date: {
    greaterThan: '{label} must be after {value}',
    greaterOrEqual: '{label} must be on or after {value}',
    lessThan: '{label} must be before {value}',
    lessOrEqual: '{label} must be on or before {value}',
    between: '{label} must be between {value}',
  },
  age: {
    greaterThan: '{label}: the age must be over {value}',
    greaterOrEqual: '{label}: the age must be at least {value}',
    lessThan: '{label}: the age must be under {value}',
    lessOrEqual: '{label}: the age must be at most {value}',
    between: '{label}: the age must be between {value}',
    equals: '{label}: the age must be {value}',
    notEquals: '{label}: the age cannot be {value}',
  },
  today: {
    greaterThan: '{label} must be a future date',
    greaterOrEqual: '{label} cannot be a past date',
    lessThan: '{label} must be a past date',
    lessOrEqual: '{label} cannot be a future date',
  },
  checkbox: {
    checked: '{label} must be checked',
    unchecked: '{label} must be unchecked',
  },
  equals: '{label} must be {value}',
  notEquals: '{label} cannot be {value}',
  in: '{label} must be one of: {value}',
  notIn: '{label} cannot be: {value}',
  minLength: '{label} must have at least {value} characters',
  maxLength: '{label} must have at most {value} characters',
  exactLength: '{label} must have exactly {value} characters',
  integer: '{label} must be a whole number',
  maxDecimals: '{label} can have at most {value} decimal places',
  multipleOf: '{label} must be a multiple of {value}',
  accepted: 'You must accept {label}',
  required: '{label} is required',
  matches: '{label} must match {value}',
  differs: '{label} must differ from {value}',
  format: {
    email: '{label} is not a valid email address',
    phone: '{label} must be a phone number starting with + and the country code',
    url: '{label} is not a valid web address starting with http:// or https://',
    letters: '{label} can only contain letters and spaces',
    digits: '{label} can only contain digits',
    cpf: '{label} is not a valid CPF',
    cnpj: '{label} is not a valid CNPJ',
    cep: '{label} is not a valid CEP',
  },
} as const satisfies {
  number: Record<ComparisonOp, string>;
  date: Record<ComparisonOp, string>;
  age: Record<ComparisonOp | 'equals' | 'notEquals', string>;
  today: Record<Exclude<ComparisonOp, 'between'>, string>;
  checkbox: Record<'checked' | 'unchecked', string>;
  format: Record<Format, string>;
  required: string;
  matches: string;
  differs: string;
} & Record<Exclude<ValueOp, ComparisonOp | 'format'>, string>;

/** How a format reads inside a message, for `{value}`. */
export const FORMAT_NAMES: Readonly<Record<Format, string>> = {
  email: 'email address',
  phone: 'phone number',
  url: 'web address',
  letters: 'letters',
  digits: 'digits',
  cpf: 'CPF',
  cnpj: 'CNPJ',
  cep: 'CEP',
};

const COMPARISON_OPS: readonly string[] = [
  'greaterThan',
  'greaterOrEqual',
  'lessThan',
  'lessOrEqual',
  'between',
];

/** The field a message is about. */
export interface MessageField {
  readonly kind: ValueKind;
  readonly label: string;
  readonly options?: readonly SelectOption[];
}

/** The default template for an operator rule on a field. */
export function defaultTemplate(field: MessageField, rule: OperatorRule): string {
  const { op } = rule;
  const read = 'read' in rule ? rule.read : undefined;
  const value: unknown = 'value' in rule ? rule.value : undefined;
  const fromField = 'valueFrom' in rule && rule.valueFrom !== undefined;
  if (fromField && op === 'equals') return DEFAULT_MESSAGES.matches;
  if (fromField && op === 'notEquals') return DEFAULT_MESSAGES.differs;
  if (read === 'age' && op in DEFAULT_MESSAGES.age) {
    return DEFAULT_MESSAGES.age[op as keyof typeof DEFAULT_MESSAGES.age];
  }
  if (field.kind === 'date' && value === 'today' && op in DEFAULT_MESSAGES.today) {
    return DEFAULT_MESSAGES.today[op as keyof typeof DEFAULT_MESSAGES.today];
  }
  if (COMPARISON_OPS.includes(op)) {
    const table = field.kind === 'date' ? DEFAULT_MESSAGES.date : DEFAULT_MESSAGES.number;
    return table[op as ComparisonOp];
  }
  if (field.kind === 'checkbox' && (op === 'equals' || op === 'notEquals')) {
    const mustBeChecked = (value === true) === (op === 'equals');
    return DEFAULT_MESSAGES.checkbox[mustBeChecked ? 'checked' : 'unchecked'];
  }
  if (op === 'format') return DEFAULT_MESSAGES.format[rule.value];
  const template = DEFAULT_MESSAGES[op as Exclude<ValueOp, ComparisonOp | 'format'>];
  return value === 1 ? singular(template) : template;
}

const singular = (template: string): string =>
  template
    .replace('{value} characters', '{value} character')
    .replace('{value} decimal places', '{value} decimal place');

/** Formats values for messages in one locale. */
export class ValueFormatter {
  private readonly numbers: Intl.NumberFormat;
  private readonly dates: Intl.DateTimeFormat;

  constructor(locale: string) {
    this.numbers = new Intl.NumberFormat(locale);
    this.dates = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    });
  }

  /** How `{value}` reads for a rule on a field. */
  ruleValue(field: MessageField, rule: OperatorRule): string {
    if (rule.op === 'format') return FORMAT_NAMES[rule.value];
    if (!('value' in rule) || rule.value === undefined) return '';
    const value: unknown = rule.value;
    const asAge = 'read' in rule && rule.read === 'age';
    if (rule.op === 'between') {
      const [min, max] = value as readonly unknown[];
      return `${this.scalar(field, min, asAge)} and ${this.scalar(field, max, asAge)}`;
    }
    if (Array.isArray(value))
      return value.map((item) => this.scalar(field, item, false)).join(', ');
    const asNumber =
      rule.op === 'minLength' || rule.op === 'maxLength' || rule.op === 'exactLength';
    return this.scalar(field, value, asAge || asNumber);
  }

  private scalar(field: MessageField, value: unknown, asNumber: boolean): string {
    if (asNumber && typeof value === 'number') return this.numbers.format(value);
    if (field.kind === 'select') {
      const option = field.options?.find((candidate) => candidate.value === value);
      if (option) return option.label;
    }
    if (field.kind === 'date' && typeof value === 'string') {
      if (value === 'today') return 'today';
      const [year, month, day] = value.split('-').map(Number);
      return this.dates.format(new Date(Date.UTC(year, month - 1, day)));
    }
    if (typeof value === 'number') return this.numbers.format(value);
    if (typeof value === 'boolean') return value ? 'checked' : 'unchecked';
    return `"${String(value)}"`;
  }
}

/**
 * Replaces `{label}` and `{value}` in one pass, so a label that itself contains `{value}` is not
 * expanded again. The result is plain text for the renderer, never markup.
 */
export const interpolate = (template: string, label: string, value: string): string =>
  template.replace(/\{(label|value)\}/g, (_match, key: string) =>
    key === 'label' ? label : value,
  );
