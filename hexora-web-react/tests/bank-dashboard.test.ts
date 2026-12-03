import { describe, it, expect } from "vitest";
import {
  buildBuckets,
  coverage,
  selectionTotals,
  yearsNeedingMonths,
  volume,
  type BankRow,
} from "../src/features/dashboard/bank-dashboard-data";

const years: BankRow[] = [
  { year: 2024, income: 1000, expense: 1500, net: -500, count: 10 },
  { year: 2025, income: 2000.1, expense: 600.2, net: 1399.9, count: 4 },
];
const months: BankRow[] = [
  { year: 2025, month: 1, income: 2000.1, expense: 100.2, net: 1899.9, count: 2 },
  { year: 2025, month: 3, income: 0, expense: 500, net: -500, count: 2 },
];
const today = new Date(2025, 4, 15); // May 2025

describe("bank dashboard periods", () => {
  it("only loads month detail when the view needs it", () => {
    expect(yearsNeedingMonths({ kind: "all" }, "year", [2024, 2025])).toEqual([]);
    expect(yearsNeedingMonths({ kind: "all" }, "month", [2024, 2025])).toEqual([2024, 2025]);
    expect(yearsNeedingMonths({ kind: "year", year: 2023 }, "month", [2024])).toEqual([]);
    expect(
      yearsNeedingMonths({ kind: "range", from: "2024-11", to: "2025-02" }, "month", [2023, 2024, 2025]),
    ).toEqual([2024, 2025]);
  });
  it("keeps missing months as gaps instead of zero and stops at the current month", () => {
    const buckets = buildBuckets({ kind: "year", year: 2025 }, "month", years, months, today);
    expect(buckets.map((b) => b.key)).toEqual(["2025-01", "2025-02", "2025-03", "2025-04", "2025-05"]);
    expect(buckets[1]).toMatchObject({ missing: true, income: 0 });
    expect(buckets[2]).toMatchObject({ missing: false, net: -500 });
    expect(buckets[4].partial).toBe(true);
  });
  it("groups quarters and marks incomplete ones", () => {
    const buckets = buildBuckets({ kind: "year", year: 2025 }, "quarter", years, months, today);
    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toMatchObject({ key: "2025-Q1", income: 2000.1, expense: 600.2, count: 4, partial: false });
    expect(buckets[1]).toMatchObject({ key: "2025-Q2", missing: true, partial: true });
  });
  it("totals follow the selection with decimal precision", () => {
    expect(selectionTotals({ kind: "all" }, years, months)).toEqual({ income: 3000.1, expense: 2100.2, net: 899.9, count: 14 });
    expect(selectionTotals({ kind: "year", year: 2024 }, years, months).net).toBe(-500);
    expect(selectionTotals({ kind: "range", from: "2025-02", to: "2025-03" }, years, months)).toEqual({ income: 0, expense: 500, net: -500, count: 2 });
    expect(volume(years[1])).toBe(2600.3);
  });
  it("annual buckets for all years keep server rows and flag the current year", () => {
    const rows = buildBuckets({ kind: "all" }, "year", years, [], today);
    expect(rows.map((r) => [r.year, r.partial, r.missing])).toEqual([[2024, false, false], [2025, true, false]]);
  });
  it("reports imported coverage from rows with movements", () => {
    expect(coverage(years, months)).toEqual({ firstYear: 2024, lastYear: 2025, firstMonth: "2025-01", lastMonth: "2025-03" });
  });
});
