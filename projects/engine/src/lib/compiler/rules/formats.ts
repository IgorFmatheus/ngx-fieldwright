import type { Format } from '../../definition/operators';
import { isCnpj, isCpf } from './check-digits';

// Every pattern here is written in the engine (never taken from a definition) and has no
// nested or overlapping quantifiers, so it runs in linear time.

const WHITESPACE = /\s/;

/** One `@`, text before it, a dotted domain after it, no spaces. Pragmatic, not RFC 5322. */
function isEmail(value: string): boolean {
  if (WHITESPACE.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  const labels = domain.split('.');
  return local.length > 0 && labels.length >= 2 && labels.every((label) => label.length > 0);
}

/** E.164: `+`, a country code not starting with 0, 8 to 15 digits; separators are ignored. */
function isPhone(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(value.replace(/[\s().-]/g, ''));
}

/** An absolute `http` or `https` address with a host. */
function isUrl(value: string): boolean {
  if (WHITESPACE.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}

const CHECKS: Readonly<Record<Format, (value: string) => boolean>> = {
  email: isEmail,
  phone: isPhone,
  url: isUrl,
  letters: (value) => /^[\p{L}\p{M} ]+$/u.test(value) && /\p{L}/u.test(value),
  digits: (value) => /^[0-9]+$/.test(value),
  cpf: isCpf,
  cnpj: isCnpj,
  cep: (value) => /^\d{5}-?\d{3}$/.test(value),
};

/** Whether a text value matches a format of the catalogue. */
export const matchesFormat = (format: Format, value: string): boolean => CHECKS[format](value);
