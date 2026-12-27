/** Dates are `YYYY-MM-DD` strings, compared as calendar days with no time zone involved. */

const parts = (iso: string): [number, number, number] => {
  const [year, month, day] = iso.split('-').map(Number);
  return [year, month, day];
};

/** Days since 1970-01-01 for a `YYYY-MM-DD` date. */
export function dayNumber(iso: string): number {
  const [year, month, day] = parts(iso);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/** A rule value that may be `"today"`, as a calendar date. */
export const resolveDate = (value: string, today: string): string =>
  value === 'today' ? today : value;

const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/**
 * Whole years between a birth date and today. A person turns a year older on their birthday;
 * someone born on 29 February turns older on 1 March in years without that day.
 */
export function ageOn(birth: string, today: string): number {
  const [birthYear, birthMonth, birthDay] = parts(birth);
  const [year, month, day] = parts(today);
  const [anniversaryMonth, anniversaryDay] =
    birthMonth === 2 && birthDay === 29 && !isLeapYear(year) ? [3, 1] : [birthMonth, birthDay];
  const beforeAnniversary =
    month < anniversaryMonth || (month === anniversaryMonth && day < anniversaryDay);
  return year - birthYear - (beforeAnniversary ? 1 : 0);
}
