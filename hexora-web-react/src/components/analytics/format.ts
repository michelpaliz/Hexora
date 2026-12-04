/**
 * Display-only formatting for analytics. These helpers never round, convert or
 * recombine the server's aggregates; they only turn finished numbers into text.
 */

export type Sign = "positive" | "negative" | "zero";
export const signOf = (value: number): Sign =>
  value > 0 ? "positive" : value < 0 ? "negative" : "zero";

/**
 * Amounts carry a currency symbol only when the currency is known (ISO 4217).
 * Unknown currency: two decimals in the source units, never a guessed symbol.
 */
export function amountFormat(locale: string, currency?: string | null) {
  return new Intl.NumberFormat(
    locale,
    currency && /^[A-Z]{3}$/.test(currency)
      ? { style: "currency", currency }
      : { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
}
export const formatAmount = (
  value: number,
  locale: string,
  currency?: string | null,
) => amountFormat(locale, currency).format(value);

/** Explicit sign (+ / −) for net values, so sign never depends on colour. */
export function formatSigned(
  value: number,
  locale: string,
  currency?: string | null,
) {
  const text = formatAmount(Math.abs(value), locale, currency);
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text;
}

export const formatCount = (value: number, locale: string) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);

export const formatPercent = (ratio: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: ratio > 0 && ratio < 0.01 ? 2 : 1,
  }).format(ratio);

/** Axis ticks: in full below 10,000, compact (10K, 1,2 M) above. */
export function formatAxis(value: number, locale: string, step: number) {
  const fractionDigits = step < 1 ? Math.min(2, Math.ceil(-Math.log10(step))) : 0;
  return Math.max(...[value, step].map(Math.abs)) >= 10_000
    ? new Intl.NumberFormat(locale, {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(value)
    : new Intl.NumberFormat(locale, {
        maximumFractionDigits: fractionDigits,
      }).format(value);
}

/** Round axis bounds and evenly spaced ticks that always include zero. */
export function niceScale(minimum: number, maximum: number, target = 4) {
  const min = Math.min(0, minimum),
    // An all-zero series still gets a readable 0–1 axis.
    max = Math.max(0, maximum) || (min < 0 ? 0 : 1);
  const span = max - min;
  const raw = span / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ??
    10 * power;
  const low = Math.floor(min / step) * step,
    high = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = low; v <= high + step / 2; v += step)
    ticks.push(Math.abs(v) < step / 1e6 ? 0 : Number(v.toPrecision(12)));
  return { min: low, max: high, step, ticks };
}
