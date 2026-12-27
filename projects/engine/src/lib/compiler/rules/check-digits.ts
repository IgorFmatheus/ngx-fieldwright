/** Brazilian document check digits (mod 11). */

const CPF_MASKED = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
const CPF_BARE = /^\d{11}$/;
const CNPJ_MASKED = /^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}$/;
const CNPJ_BARE = /^[0-9A-Z]{12}\d{2}$/;

const allSame = (chars: string): boolean => [...chars].every((char) => char === chars[0]);

/** 11 digits, bare or as `000.000.000-00`, with valid check digits; one repeated digit is invalid. */
export function isCpf(value: string): boolean {
  if (!CPF_MASKED.test(value) && !CPF_BARE.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  if (allSame(digits)) return false;
  const numbers = [...digits].map(Number);
  for (const length of [9, 10]) {
    const sum = numbers
      .slice(0, length)
      .reduce((total, digit, i) => total + digit * (length + 1 - i), 0);
    if (((sum * 10) % 11) % 10 !== numbers[length]) return false;
  }
  return true;
}

const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/**
 * 14 characters, bare or as `00.000.000/0000-00`, with valid check digits. The first 12 may be
 * digits or upper-case letters (the alphanumeric CNPJ): each character counts as its code − 48,
 * so digits keep their value and the numeric CNPJ is the same calculation.
 */
export function isCnpj(value: string): boolean {
  if (!CNPJ_MASKED.test(value) && !CNPJ_BARE.test(value)) return false;
  const chars = value.replace(/[./-]/g, '');
  if (allSame(chars)) return false;
  const numbers = [...chars].map((char) => char.charCodeAt(0) - 48);
  for (const length of [12, 13]) {
    const weights = CNPJ_WEIGHTS.slice(13 - length);
    const sum = numbers.slice(0, length).reduce((total, n, i) => total + n * weights[i], 0);
    const remainder = sum % 11;
    if ((remainder < 2 ? 0 : 11 - remainder) !== numbers[length]) return false;
  }
  return true;
}
