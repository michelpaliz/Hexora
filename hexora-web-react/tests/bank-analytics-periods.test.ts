import { describe, expect, it } from "vitest";
import {
  formatAxis,
  formatSigned,
  formatAmount,
  niceScale,
  signOf,
} from "@/components/analytics/format";
import { periodCoverage, periodSlots } from "@/features/bank/analytics-periods";

const row = (year: number, month?: number) => ({
  year,
  month,
  income: 10,
  expense: 5,
  net: 5,
  count: 2,
});

describe("bank analytics periods", () => {
  it("fills gaps between server periods as missing, never as zero, and invents nothing at the edges", () => {
    const slots = periodSlots([row(2026, 3), row(2026, 1), row(2025, 12)], true);
    expect(slots.map((s) => s.key)).toEqual(["2025-12", "2026-01", "2026-02", "2026-03"]);
    expect(slots.map((s) => s.row === null)).toEqual([false, false, true, false]);
    expect(periodSlots([row(2022), row(2024)], false).map((s) => [s.key, !!s.row])).toEqual([
      ["2022", true],
      ["2023", false],
      ["2024", true],
    ]);
    expect(periodSlots([], false)).toEqual([]);
  });

  it("flags running and partially covered years, not complete ones", () => {
    const today = new Date(Date.UTC(2026, 11, 4));
    const months = [
      ...Array.from({ length: 12 }, (_, i) => ({ year: 2024, month: i + 1 })),
      { year: 2025, month: 4 },
      { year: 2025, month: 9 },
    ];
    expect(periodCoverage({ year: 2026 }, months, today)).toEqual({ kind: "current" });
    expect(periodCoverage({ year: 2025 }, months, today)).toEqual({ kind: "partial", months: 2 });
    expect(periodCoverage({ year: 2024 }, months, today)).toEqual({ kind: "complete" });
    // Without month detail, coverage is unknown and nothing is flagged.
    expect(periodCoverage({ year: 2023 }, months, today)).toEqual({ kind: "complete" });
    expect(periodCoverage({ year: 2026, month: 12 }, months, today)).toEqual({ kind: "current" });
    expect(periodCoverage({ year: 2026, month: 11 }, months, today)).toEqual({ kind: "complete" });
  });
});

describe("analytics formatting", () => {
  it("formats signed amounts with explicit signs and no guessed currency", () => {
    expect(formatSigned(900, "en")).toBe("+900.00");
    expect(formatSigned(-1234.5, "es")).toBe("−1234,50");
    expect(formatSigned(0, "en")).toBe("0.00");
    expect(formatAmount(1200, "en")).toBe("1,200.00");
    expect(formatAmount(1200, "en", "EUR")).toBe("€1,200.00");
    expect(formatAmount(1200, "en", "not-iso")).toBe("1,200.00");
    expect(signOf(-0.01)).toBe("negative");
  });

  it("builds round scales that include zero on both sides", () => {
    const scale = niceScale(-300, 1200);
    expect(scale.ticks).toContain(0);
    expect(scale.min).toBeLessThanOrEqual(-300);
    expect(scale.max).toBeGreaterThanOrEqual(1200);
    expect(niceScale(0, 0).ticks).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(formatAxis(20000, "en", 5000)).toBe("20K");
    expect(formatAxis(2000, "en", 500)).toBe("2,000");
  });
});
