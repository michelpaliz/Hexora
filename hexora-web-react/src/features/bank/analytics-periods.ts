import type { BankPeriod } from "./analytics-data";

/** A chart slot: a server period, or a gap between periods that has no data. */
export type PeriodSlot = {
  key: string;
  year: number;
  month?: number;
  row: BankPeriod | null;
};
export const periodKey = (p: { year: number; month?: number }) =>
  p.month ? `${p.year}-${String(p.month).padStart(2, "0")}` : String(p.year);

/**
 * Continuous range from the first to the last server period. Periods the server
 * did not return stay `row: null` (shown as "no data"), never zero-filled, and
 * nothing is invented before the first or after the last period.
 */
export function periodSlots(rows: BankPeriod[], monthly: boolean): PeriodSlot[] {
  const index = (r: { year: number; month?: number }) =>
    monthly ? r.year * 12 + ((r.month ?? 1) - 1) : r.year;
  const byIndex = new Map(rows.map((r) => [index(r), r]));
  if (!byIndex.size) return [];
  const indices = [...byIndex.keys()];
  const first = Math.min(...indices),
    last = Math.max(...indices);
  // Guard against malformed ranges producing thousands of empty slots.
  if (last - first > 600)
    return [...rows]
      .sort((a, b) => index(a) - index(b))
      .map((row) => ({ key: periodKey(row), year: row.year, month: row.month, row }));
  const slots: PeriodSlot[] = [];
  for (let i = first; i <= last; i++) {
    const year = monthly ? Math.floor(i / 12) : i,
      month = monthly ? (i % 12) + 1 : undefined;
    slots.push({ key: periodKey({ year, month }), year, month, row: byIndex.get(i) ?? null });
  }
  return slots;
}

export type Coverage =
  | { kind: "complete" }
  | { kind: "current" }
  | { kind: "partial"; months: number };

/**
 * Whether a period is complete. The running year/month is "current"; a past
 * year is "partial" when fewer than 12 of its months contain movements. Without
 * month detail for that year the coverage is unknown and nothing is flagged.
 */
export function periodCoverage(
  slot: { year: number; month?: number },
  months: { year: number; month: number }[],
  today = new Date(),
): Coverage {
  const year = today.getUTCFullYear(),
    month = today.getUTCMonth() + 1;
  if (slot.month)
    return slot.year === year && slot.month === month
      ? { kind: "current" }
      : { kind: "complete" };
  if (slot.year === year) return { kind: "current" };
  const covered = new Set(
    months.filter((m) => m.year === slot.year).map((m) => m.month),
  ).size;
  return covered > 0 && covered < 12
    ? { kind: "partial", months: covered }
    : { kind: "complete" };
}
