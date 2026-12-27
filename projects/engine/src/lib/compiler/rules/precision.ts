/** Decimal places of a number as written in its shortest decimal form (`1e-7` has 7). */
export function decimalPlaces(value: number): number {
  const [mantissa, exponent] = Math.abs(value).toString().split('e');
  const fraction = mantissa.split('.')[1] ?? '';
  return Math.max(0, fraction.length - Number(exponent ?? 0));
}

/** Whether `value` is a whole multiple of `step`, exact for decimal steps such as 0.1. */
export function isMultipleOf(value: number, step: number): boolean {
  const scale = 10 ** Math.max(decimalPlaces(value), decimalPlaces(step));
  const scaledValue = Math.round(value * scale);
  const scaledStep = Math.round(step * scale);
  if (Number.isSafeInteger(scaledValue) && Number.isSafeInteger(scaledStep) && scaledStep !== 0) {
    return scaledValue % scaledStep === 0;
  }
  const ratio = value / step;
  return Math.abs(ratio - Math.round(ratio)) <= 1e-9 * Math.max(1, Math.abs(ratio));
}
