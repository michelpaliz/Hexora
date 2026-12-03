import { it, expect } from "vitest";
import {
  monthPeriod,
  parseHomeDocuments,
  parseHomeTotal,
  recentInvoices,
  parseHomeBank,
  combineBankYears,
} from "../src/features/dashboard/home-data";
it("uses exclusive month boundaries across year changes", () => {
  expect(monthPeriod(new Date(2026, 11, 15))).toEqual({
    from: "2026-12-01",
    to: "2027-01-01",
  });
  expect(monthPeriod(new Date(2024, 1, 29))).toEqual({
    from: "2024-02-01",
    to: "2024-03-01",
  });
});
it("does not convert missing or malformed totals to zero", () => {
  expect(parseHomeTotal({ total: "12,50" })).toBe(12.5);
  expect(parseHomeTotal({ total: 0 })).toBe(0);
  expect(() => parseHomeTotal({})).toThrow();
  expect(() => parseHomeTotal({ total: null })).toThrow();
});
it("orders recent records and rejects foreign business content", () => {
  expect(
    recentInvoices(
      [
        { id: "old", groupId: "g", issueDate: null },
        { id: "new", groupId: "g", issueDate: "2026-12-01" },
      ],
      "g",
    ).map((x) => x.id),
  ).toEqual(["new", "old"]);
  const d = { id: "d", groupId: "g", fileName: "contract.pdf" };
  expect(parseHomeDocuments({ documents: [d] }, "g")).toHaveLength(1);
  expect(() => parseHomeDocuments([d], "other")).toThrow();
  expect(() => recentInvoices([{ groupId: "other" }], "g")).toThrow();
});
it("merges yearly bank amounts without floating point drift or cross-batch results", () => {
  const raw = {
    batchId: "b",
    years: [{ year: 2026, income: 0.1, expense: 0, net: 0.1, count: 1 }],
  };
  expect(() => parseHomeBank(raw, "other")).toThrow();
  expect(
    combineBankYears([
      parseHomeBank(raw, "b"),
      [{ year: 2026, income: 0.2, expense: 0.1, net: 0.1, count: 2 }],
    ]),
  ).toEqual([{ year: 2026, income: 0.3, expense: 0.1, net: 0.2, count: 3 }]);
});
