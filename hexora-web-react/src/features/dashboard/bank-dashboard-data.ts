import Decimal from "decimal.js";

/**
 * Pure period/aggregation logic for the Home bank summary.
 * Amounts come from the server's imported-statement summaries; this module only
 * groups them. Months without a server row are "missing", never zero.
 */
export type BankRow = {
  year: number;
  month?: number;
  income: number;
  expense: number;
  net: number;
  count: number;
};
export type MonthKey = string; // "YYYY-MM"
export type PeriodSelection =
  | { kind: "all" }
  | { kind: "year"; year: number }
  | { kind: "range"; from: MonthKey; to: MonthKey };
export type Granularity = "year" | "quarter" | "month";
export type Totals = Omit<BankRow, "year" | "month">;
export type Bucket = Totals & {
  key: string;
  year: number;
  quarter?: number;
  month?: number;
  /** No imported rows for this bucket: render a gap, not zero. */
  missing: boolean;
  /** Bucket is still in progress or only partly inside the selected range. */
  partial: boolean;
};

const monthKey = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`;
const parseMonth = (key: MonthKey) => {
  const [year, month] = key.split("-").map(Number);
  return { year, month };
};
export const isMonthKey = (value: string) =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export function sumRows(rows: Totals[]): Totals {
  return rows.reduce<Totals>(
    (a, r) => ({
      income: new Decimal(a.income).plus(r.income).toNumber(),
      expense: new Decimal(a.expense).plus(r.expense).toNumber(),
      net: new Decimal(a.net).plus(r.net).toNumber(),
      count: a.count + r.count,
    }),
    { income: 0, expense: 0, net: 0, count: 0 },
  );
}
/** Income + expenses: total turnover, never a balance. */
export const volume = (r: Totals) =>
  new Decimal(r.income).plus(r.expense).toNumber();

/** Years whose month detail must be loaded for this view. */
export function yearsNeedingMonths(
  selection: PeriodSelection,
  granularity: Granularity,
  importedYears: number[],
): number[] {
  if (selection.kind === "year")
    return importedYears.includes(selection.year) ? [selection.year] : [];
  if (selection.kind === "range") {
    const from = parseMonth(selection.from).year,
      to = parseMonth(selection.to).year;
    return importedYears.filter((y) => y >= from && y <= to);
  }
  return granularity === "year" ? [] : importedYears;
}

export function coverage(years: BankRow[], months: BankRow[]) {
  const withData = (rows: BankRow[]) => rows.filter((r) => r.count > 0);
  const m = withData(months)
    .map((r) => monthKey(r.year, r.month!))
    .sort();
  const y = withData(years)
    .map((r) => r.year)
    .sort((a, b) => a - b);
  return {
    firstYear: y[0],
    lastYear: y.at(-1),
    firstMonth: m[0] as MonthKey | undefined,
    lastMonth: m.at(-1) as MonthKey | undefined,
  };
}

/** Months (inclusive) from start to end, never past the current month. */
function monthSpan(from: MonthKey, to: MonthKey, today: Date) {
  const now = monthKey(today.getFullYear(), today.getMonth() + 1);
  const end = to < now ? to : now;
  const out: MonthKey[] = [];
  let { year, month } = parseMonth(from);
  while (monthKey(year, month) <= end && out.length < 600) {
    out.push(monthKey(year, month));
    month = month === 12 ? 1 : month + 1;
    if (month === 1) year += 1;
  }
  return out;
}

export function selectionBounds(
  selection: PeriodSelection,
  years: BankRow[],
  months: BankRow[],
): { from: MonthKey; to: MonthKey } | null {
  if (selection.kind === "year")
    return { from: `${selection.year}-01`, to: `${selection.year}-12` };
  if (selection.kind === "range")
    return selection.from <= selection.to
      ? { from: selection.from, to: selection.to }
      : null;
  const c = coverage(years, months);
  if (c.firstMonth && c.lastMonth) return { from: c.firstMonth, to: c.lastMonth };
  if (c.firstYear != null && c.lastYear != null)
    return { from: `${c.firstYear}-01`, to: `${c.lastYear}-12` };
  return null;
}

/** KPI totals for the selection, from the most authoritative rows available. */
export function selectionTotals(
  selection: PeriodSelection,
  years: BankRow[],
  months: BankRow[],
): Totals {
  if (selection.kind === "all") return sumRows(years);
  if (selection.kind === "year")
    return sumRows(years.filter((r) => r.year === selection.year));
  return sumRows(
    months.filter((r) => {
      const key = monthKey(r.year, r.month!);
      return key >= selection.from && key <= selection.to;
    }),
  );
}

export function buildBuckets(
  selection: PeriodSelection,
  granularity: Granularity,
  years: BankRow[],
  months: BankRow[],
  today = new Date(),
): Bucket[] {
  const currentYear = today.getFullYear(),
    currentMonth = monthKey(currentYear, today.getMonth() + 1),
    currentQuarter = Math.floor(today.getMonth() / 3) + 1;
  if (granularity === "year" && selection.kind === "all")
    return [...years]
      .sort((a, b) => a.year - b.year)
      .map((r) => ({
        ...r,
        key: String(r.year),
        missing: false,
        partial: r.year === currentYear,
      }));
  const bounds = selectionBounds(selection, years, months);
  if (!bounds) return [];
  const span = monthSpan(bounds.from, bounds.to, today);
  const byMonth = new Map(months.map((r) => [monthKey(r.year, r.month!), r]));
  const groups = new Map<
    string,
    { year: number; quarter?: number; month?: number; keys: MonthKey[] }
  >();
  for (const key of span) {
    const { year, month } = parseMonth(key);
    const quarter = Math.floor((month - 1) / 3) + 1;
    const id =
      granularity === "year"
        ? String(year)
        : granularity === "quarter"
          ? `${year}-Q${quarter}`
          : key;
    const group = groups.get(id) ?? {
      year,
      ...(granularity === "quarter" ? { quarter } : {}),
      ...(granularity === "month" ? { month } : {}),
      keys: [],
    };
    group.keys.push(key);
    groups.set(id, group);
  }
  return [...groups.entries()].map(([key, g]) => {
    const rows = g.keys.flatMap((k) => (byMonth.has(k) ? [byMonth.get(k)!] : []));
    const expected = granularity === "year" ? 12 : granularity === "quarter" ? 3 : 1;
    const inProgress =
      granularity === "year"
        ? g.year === currentYear
        : granularity === "quarter"
          ? g.year === currentYear && g.quarter === currentQuarter
          : key === currentMonth;
    return {
      key,
      year: g.year,
      quarter: g.quarter,
      month: g.month,
      ...sumRows(rows),
      missing: rows.length === 0,
      partial: inProgress || g.keys.length < expected,
    };
  });
}
