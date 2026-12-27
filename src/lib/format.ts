/** Backend LocalDateTime strings carry no zone; they are shown as local dates. */
export function formatDate(isoLocalDateTime: string): string {
  return new Date(isoLocalDateTime).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** Date and time, e.g. when an order was placed or a payment was made. */
export function formatDateTime(isoLocalDateTime: string): string {
  return new Date(isoLocalDateTime).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatPrice(price: number): string {
  return price.toFixed(2);
}

/** Largest quantity accepted by the quantity inputs (9 integer digits). */
export const MAX_QUANTITY = 999999999;

/**
 * Partial decimal while typing: up to 9 integer digits and `maxDecimals`
 * fraction digits, with a single dot. Empty is allowed (still typing);
 * letters, signs, extra dots and pasted garbage are rejected.
 */
export function isPartialDecimal(value: string, maxDecimals: number): boolean {
  return new RegExp(`^\\d{0,9}(\\.\\d{0,${maxDecimals}})?$`).test(value);
}

/** Round a decimal string/number to `decimals` places; NaN stays NaN. */
export function roundDecimal(value: string | number, decimals: number): number {
  return Number(Number(value).toFixed(decimals));
}

/** Clean a valid decimal input for display (5.200000000001 -> 5.2); untouched otherwise. */
export function normalizeDecimalInput(value: string, decimals: number): string {
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) ? String(roundDecimal(parsed, decimals)) : value;
}
