import { describe, it, expect } from "vitest";
import {
  parseBankSummary,
  combineSummaries,
  totalPeriods,
} from "../src/features/bank/analytics-data";
const summary = (batchId = "a") => ({
  batchId,
  years: [{ year: 2026, income: 0.1, expense: 0.2, net: -0.1, count: 2 }],
  months: [
    { year: 2026, month: 12, income: 0.1, expense: 0.2, net: -0.1, count: 2 },
  ],
  topMerchants: {
    income: [{ merchant: "Shop", total: 0.1, count: 1 }],
    expense: [],
  },
});
describe("bank graphs", () => {
  it("validates identity, numeric values and month bounds", () => {
    expect(() => parseBankSummary(summary(), "b")).toThrow();
    expect(() =>
      parseBankSummary(
        { ...summary(), months: [{ ...summary().months[0], month: 13 }] },
        "a",
      ),
    ).toThrow();
    expect(() =>
      parseBankSummary(
        { ...summary(), years: [{ ...summary().years[0], income: Infinity }] },
        "a",
      ),
    ).toThrow();
    expect(
      parseBankSummary(
        { ...summary(), years: [{ ...summary().years[0], income: "12,50" }] },
        "a",
      ).years[0].income,
    ).toBe(12.5);
  });
  it("aggregates decimals without double counting yearly/monthly totals", () => {
    const data = combineSummaries([
      parseBankSummary(summary(), "a"),
      parseBankSummary(summary("b"), "b"),
      parseBankSummary(summary("c"), "c"),
    ]);
    expect(data.years[0]).toMatchObject({
      income: 0.3,
      expense: 0.6,
      net: -0.3,
      count: 6,
    });
    expect(data.months[0].income).toBe(0.3);
    expect(data.topMerchants.income[0]).toMatchObject({ total: 0.3, count: 3 });
    expect(totalPeriods(data.years).income).toBe(0.3);
  });
  it("keeps empty reports empty", () => {
    expect(combineSummaries([]).years).toEqual([]);
    expect(totalPeriods([]).count).toBe(0);
  });
});

import {
  parseAnalyticsPage,
  entryStatistics,
} from "../src/features/bank/analytics-data";
it("rejects truncated or foreign transaction pages", () => {
  const raw = {
    items: [{ _id: "1", groupId: "g", amount: 1 }],
    page: 1,
    total: 51,
    totalPages: 2,
  };
  expect(() => parseAnalyticsPage(raw, "g", 1)).toThrow();
  expect(() =>
    parseAnalyticsPage({ ...raw, total: 1, totalPages: 1 }, "other", 1),
  ).toThrow();
  expect(
    parseAnalyticsPage({ ...raw, total: 1, totalPages: 1 }, "g", 1).items,
  ).toHaveLength(1);
});
it("derives ticket, legacy links and daily counts without counting zeros as tickets", () => {
  const stats = entryStatistics([
    { _id: "a", groupId: "g", amount: 0.1, date: "2026-12-01", clientId: "c" },
    { _id: "b", groupId: "g", amount: 0.2, date: "2026-12-01" },
    {
      _id: "c",
      groupId: "g",
      amount: -30,
      date: "invalid",
      valueDate: "2026-12-02",
      invoiceId: "legacy",
    },
    { _id: "d", groupId: "g", amount: 0 },
  ]);
  expect(stats).toMatchObject({
    averageIncome: 0.15,
    averageExpense: 30,
    largestIncome: 0.2,
    largestExpense: 30,
    incomeCount: 2,
    expenseCount: 1,
    linked: 2,
    unlinked: 2,
  });
  expect(stats.days).toEqual([
    { date: "2026-12-01", count: 2, movement: 0.3 },
    { date: "2026-12-02", count: 1, movement: 30 },
  ]);
});

import { vi } from "vitest";
import { api } from "../src/services/api";
import { fetchAnalyticsEntries } from "../src/features/bank/analytics-data";
it("loads every transaction page with exclusive date bounds", async () => {
  const paths: string[] = [];
  const spy = vi.spyOn(api, "request").mockImplementation(async (path) => {
    paths.push(path);
    const page = Number(new URL(path, "http://test").searchParams.get("page"));
    return {
      page,
      total: 51,
      totalPages: 2,
      items: Array.from({ length: page === 1 ? 50 : 1 }, (_, i) => ({
        _id: String((page - 1) * 50 + i),
        groupId: "g",
        amount: 1,
      })),
    };
  });
  try {
    const rows = await fetchAnalyticsEntries(
      "g",
      "all",
      "2026",
      "12",
      new AbortController().signal,
    );
    expect(rows).toHaveLength(51);
    expect(paths).toHaveLength(2);
    expect(
      paths.every(
        (p) =>
          p.includes("date_to=2027-01-01") &&
          p.includes("date_from=2026-12-01"),
      ),
    ).toBe(true);
  } finally {
    spy.mockRestore();
  }
});

import { comparisonRanges } from "../src/features/bank/analytics-data";
it("comparison ranges clamp month ends and cross December into next year", () => {
  expect(comparisonRanges(2024, 2, 31, 31)).toEqual({
    calendar: { from: "2024-02-01", to: "2024-02-29" },
    settlement: { from: "2024-02-29", to: "2024-03-31" },
  });
  expect(comparisonRanges(2026, 12).settlement).toEqual({
    from: "2026-12-26",
    to: "2027-01-20",
  });
});
it("accepts audited batch pagination without totalPages but rejects wrong business", () => {
  const payload = {
    page: 1,
    total: 1,
    entries: [{ _id: "a", groupId: "g", amount: 3 }],
  };
  expect(parseAnalyticsPage(payload, "g", 1).totalPages).toBe(1);
  expect(() => parseAnalyticsPage(payload, "other", 1)).toThrow();
});
