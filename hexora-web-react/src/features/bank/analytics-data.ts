import { z } from "zod";
import Decimal from "decimal.js";
import { api } from "@/services/api";
import { entry, linkedIds, parseBankImports } from "./contracts";

const amount = z
  .union([z.number().finite(), z.string().regex(/^-?\d+(?:[.,]\d+)?$/)])
  .transform((v) => Number(String(v).replace(",", ".")))
  .refine(Number.isFinite);
const period = z.object({
  year: z.coerce.number().int(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  income: amount,
  expense: amount,
  net: amount,
  count: z.number().int().nonnegative(),
});
const merchant = z.object({
  merchant: z.string(),
  total: amount,
  count: z.number().int().nonnegative(),
});
const summary = z.object({
  batchId: z.string(),
  years: z.array(period),
  months: z.array(
    period.extend({ month: z.coerce.number().int().min(1).max(12) }),
  ),
  topMerchants: z.object({
    income: z.array(merchant),
    expense: z.array(merchant),
  }),
});
export type BankPeriod = z.infer<typeof period>;
export type BankSummary = z.infer<typeof summary>;
export function parseBankSummary(raw: unknown, batchId: string) {
  const data = summary.parse(raw);
  if (data.batchId !== batchId) throw new Error("Batch mismatch");
  return data;
}
const add = (a: number, b: number) => new Decimal(a).plus(b).toNumber();
export function totalPeriods(rows: BankPeriod[]) {
  return rows.reduce(
    (a, r) => ({
      income: add(a.income, r.income),
      expense: add(a.expense, r.expense),
      net: add(a.net, r.net),
      count: a.count + r.count,
    }),
    { income: 0, expense: 0, net: 0, count: 0 },
  );
}
export function combineSummaries(summaries: BankSummary[]): BankSummary {
  const periods = (key: "years" | "months") => {
    const map = new Map<string, BankPeriod>();
    for (const data of summaries)
      for (const row of data[key]) {
        const id = `${row.year}-${row.month ?? 0}`;
        map.set(id, {
          ...row,
          ...totalPeriods([...(map.has(id) ? [map.get(id)!] : []), row]),
        });
      }
    return [...map.values()].sort(
      (a, b) => a.year - b.year || (a.month ?? 0) - (b.month ?? 0),
    );
  };
  const merchants = (key: "income" | "expense") => {
    const map = new Map<string, z.infer<typeof merchant>>();
    for (const data of summaries)
      for (const row of data.topMerchants[key]) {
        const previous = map.get(row.merchant);
        map.set(row.merchant, {
          ...row,
          total: add(previous?.total ?? 0, row.total),
          count: (previous?.count ?? 0) + row.count,
        });
      }
    return [...map.values()].sort((a, b) => b.total - a.total);
  };
  return {
    batchId: "all",
    years: periods("years"),
    months: periods("months") as BankSummary["months"],
    topMerchants: {
      income: merchants("income"),
      expense: merchants("expense"),
    },
  };
}
export async function fetchBankAnalytics(
  groupId: string,
  batch: string,
  year: string,
  month: string,
  signal: AbortSignal,
) {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(60000)]);
  const imports = parseBankImports(
    await api.request(`/statements?groupId=${encodeURIComponent(groupId)}`, {
      signal: requestSignal,
    }),
    groupId,
  );
  const batches =
    batch === "all"
      ? imports.batches
      : imports.batches.filter((b) => b._id === batch);
  if (batch !== "all" && !batches.length) throw new Error("Unknown batch");
  const params = new URLSearchParams({ groupId, top: "100" });
  if (year) params.set("year", year);
  if (year && month) params.set("month", month);
  const summaries: BankSummary[] = [];
  for (let i = 0; i < batches.length; i += 4)
    summaries.push(
      ...(await Promise.all(
        batches
          .slice(i, i + 4)
          .map(async (b) =>
            parseBankSummary(
              await api.request(
                `/statements/${encodeURIComponent(b._id)}/summary?${params}`,
                { signal: requestSignal },
              ),
              b._id,
            ),
          ),
      )),
    );
  // Fail the whole query if a batch fails: partial totals must never look complete.
  return { batches: imports.batches, summary: combineSummaries(summaries) };
}

const analyticsEntry = entry.extend({
  amount: amount.nullish(),
  clientId: z.string().nullish(),
});
export type AnalyticsEntry = z.infer<typeof analyticsEntry>;
export function parseAnalyticsPage(
  raw: unknown,
  groupId: string,
  page: number,
) {
  const data = z
    .object({
      items: z.array(analyticsEntry).optional(),
      entries: z.array(analyticsEntry).optional(),
      page: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().positive().optional(),
    })
    .parse(raw);
  const items = data.items ?? data.entries;
  if (
    !items ||
    data.page !== page ||
    (data.totalPages !== undefined &&
      data.totalPages !== Math.max(1, Math.ceil(data.total / 50))) ||
    items.length !== Math.max(0, Math.min(50, data.total - (page - 1) * 50)) ||
    items.some((r) => r.groupId !== groupId)
  )
    throw new Error("Invalid analytics entries page");
  return {
    ...data,
    totalPages: data.totalPages ?? Math.max(1, Math.ceil(data.total / 50)),
    items,
  };
}
export async function fetchAnalyticsEntries(
  groupId: string,
  batch: string,
  year: string,
  month: string,
  signal: AbortSignal,
) {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(60000)]);
  // Validate batch membership before fetching a batch-specific endpoint.
  if (batch !== "all") {
    const imports = parseBankImports(
      await api.request(`/statements?groupId=${encodeURIComponent(groupId)}`, {
        signal: requestSignal,
      }),
      groupId,
    );
    if (!imports.batches.some((b) => b._id === batch))
      throw new Error("Unknown batch");
  }
  const params = new URLSearchParams({
    groupId,
    size: "50",
    sort: "date_asc",
    order: "date_asc",
  });
  if (year) {
    const start = new Date(
      Date.UTC(Number(year), month ? Number(month) - 1 : 0, 1),
    );
    const end = new Date(
      Date.UTC(Number(year) + (month ? 0 : 1), month ? Number(month) : 0, 1),
    );
    params.set("date_from", start.toISOString().slice(0, 10));
    params.set("date_to", end.toISOString().slice(0, 10));
  }
  const endpoint =
    batch === "all"
      ? "/statements/entries"
      : `/statements/${encodeURIComponent(batch)}/entries`;
  const rows: AnalyticsEntry[] = [];
  let expectedTotal: number | undefined;
  const seen = new Set<string>();
  for (let page = 1; ; page++) {
    params.set("page", String(page));
    const data = parseAnalyticsPage(
      await api.request(`${endpoint}?${params}`, { signal: requestSignal }),
      groupId,
      page,
    );
    if (expectedTotal !== undefined && expectedTotal !== data.total)
      throw new Error("Statement changed during pagination");
    expectedTotal = data.total;
    for (const row of data.items) {
      if (seen.has(row._id)) throw new Error("Duplicate statement entry");
      seen.add(row._id);
      rows.push(row);
    }
    if (page >= data.totalPages) return rows;
  }
}
export function entryStatistics(rows: AnalyticsEntry[]) {
  let income = new Decimal(0),
    expense = new Decimal(0),
    incomeCount = 0,
    expenseCount = 0,
    largestIncome = 0,
    largestExpense = 0,
    linked = 0;
  const days = new Map<
    string,
    { date: string; count: number; movement: number }
  >();
  for (const row of rows) {
    const amount = row.amount ?? 0;
    if (amount > 0) {
      income = income.plus(amount);
      incomeCount++;
      largestIncome = Math.max(largestIncome, amount);
    }
    if (amount < 0) {
      expense = expense.plus(-amount);
      expenseCount++;
      largestExpense = Math.max(largestExpense, -amount);
    }
    if (row.clientId?.trim() || linkedIds(row).length) linked++;
    const date = [row.date, row.valueDate].find(
      (v) => v && Number.isFinite(Date.parse(v)),
    );
    if (date) {
      const day = new Date(date).toISOString().slice(0, 10),
        previous = days.get(day);
      days.set(day, {
        date: day,
        count: (previous?.count ?? 0) + 1,
        movement: add(previous?.movement ?? 0, Math.abs(amount)),
      });
    }
  }
  return {
    averageIncome: incomeCount ? income.div(incomeCount).toNumber() : 0,
    averageExpense: expenseCount ? expense.div(expenseCount).toNumber() : 0,
    largestIncome,
    largestExpense,
    incomeCount,
    expenseCount,
    linked,
    unlinked: rows.length - linked,
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

const statusSchema = z.object({
  lastDate: z.string().refine(value=>Number.isFinite(Date.parse(value))).nullable(),
  daysSince: z.number().nullable(),
  thresholdDays: z.number().positive(),
  stale: z.boolean(),
});
export async function fetchBankStatus(
  groupId: string,
  batch: string,
  signal: AbortSignal,
) {
  const imports = parseBankImports(
    await api.request(`/statements?${new URLSearchParams({ groupId })}`, {
      signal,
    }),
    groupId,
  );
  const batches =
    batch === "all"
      ? imports.batches
      : imports.batches.filter((b) => b._id === batch);
  if (batch !== "all" && !batches.length) throw new Error("Unknown batch");
  const results = [];
  for (const row of batches) {
    const status = statusSchema.parse(
      await api.request(
        `/statements/${encodeURIComponent(row._id)}/status?${new URLSearchParams({ groupId })}`,
        { signal },
      ),
    );
    results.push({
      ...status,
      id: row._id,
      name: row.originalName || row.filename || row._id,
    });
  }
  return results;
}
export function comparisonRanges(
  year: number,
  month: number,
  startDay = 26,
  endDay = 20,
) {
  const date = (y: number, m: number, d: number) =>
    new Date(
      Date.UTC(y, m - 1, Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate())),
    )
      .toISOString()
      .slice(0, 10);
  return {
    calendar: { from: date(year, month, 1), to: date(year, month, 31) },
    settlement: {
      from: date(year, month, startDay),
      to: date(
        month === 12 ? year + 1 : year,
        month === 12 ? 1 : month + 1,
        endDay,
      ),
    },
  };
}
export async function fetchBankComparison(
  groupId: string,
  batch: string,
  year: number,
  startDay: number,
  endDay: number,
  signal: AbortSignal,
) {
  const imports = parseBankImports(
    await api.request(`/statements?${new URLSearchParams({ groupId })}`, {
      signal,
    }),
    groupId,
  );
  const batches =
    batch === "all"
      ? imports.batches
      : imports.batches.filter((b) => b._id === batch);
  if (batch !== "all" && !batches.length) throw new Error("Unknown batch");
  const results = [];
  for (let month = 1; month <= 12; month++) {
    const ranges = comparisonRanges(year, month, startDay, endDay);
    const totals = await Promise.all(
      [ranges.calendar, ranges.settlement].map(async (range) => {
        const periods: BankPeriod[] = [];
        for (const b of batches) {
          const params = new URLSearchParams({
            groupId,
            date_from: range.from,
            date_to: new Date(Date.parse(range.to) + 86400000)
              .toISOString()
              .slice(0, 10),
          });
          const summary = parseBankSummary(
            await api.request(
              `/statements/${encodeURIComponent(b._id)}/summary?${params}`,
              { signal },
            ),
            b._id,
          );
          periods.push(...summary.months);
        }
        return totalPeriods(periods);
      }),
    );
    results.push({ month, calendar: totals[0], settlement: totals[1] });
  }
  return results;
}
