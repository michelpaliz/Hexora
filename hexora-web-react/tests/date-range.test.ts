import { describe, expect, it } from "vitest";
import { presetRange } from "../src/components/date-range-filter";
describe("calendar date ranges", () => {
  it("uses Monday to Sunday across year boundaries", () =>
    expect(presetRange("rangeWeek", new Date(2027, 0, 3))).toEqual({
      from: "2026-12-28",
      to: "2027-01-03",
    }));
  it("includes leap day in the previous month", () =>
    expect(presetRange("rangePreviousMonth", new Date(2024, 2, 15))).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
    }));
  it("includes exactly thirty calendar days across DST", () =>
    expect(presetRange("rangeLast30", new Date(2026, 2, 31))).toEqual({
      from: "2026-03-02",
      to: "2026-03-31",
    }));
  it("uses the complete quarter", () =>
    expect(presetRange("rangeQuarter", new Date(2026, 11, 3))).toEqual({
      from: "2026-10-01",
      to: "2026-12-31",
    }));
});
