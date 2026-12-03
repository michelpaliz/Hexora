import { it, expect } from "vitest";
import {
  expenseParams,
  parseExpenses,
} from "../src/features/expenses/contracts";
const row = {
  _id: "expense1",
  groupId: "business1",
  vendorName: "Vendor",
  total: "123.45",
  subtotal: 100,
  taxTotal: 23.45,
  currency: "EUR",
};
const response = {
  page: 1,
  size: 50,
  total: 1,
  totalPages: 1,
  expenses: [row],
};
it("preserves server amounts and missing fields without inventing currency", () => {
  const result = parseExpenses(response, "business1", 1).expenses[0];
  expect(result.total).toBe("123.45");
  expect(result.invoiceNumber).toBeUndefined();
  expect(
    parseExpenses(
      { ...response, expenses: [{ ...row, currency: null }] },
      "business1",
      1,
    ).expenses[0].currency,
  ).toBeNull();
});
it("rejects tenant mismatches, malformed amounts and pagination", () => {
  expect(() => parseExpenses(response, "other", 1)).toThrow();
  expect(() => parseExpenses(response, "business1", 2)).toThrow();
  expect(() =>
    parseExpenses({ ...response, totalPages: 2 }, "business1", 1),
  ).toThrow();
  expect(() =>
    parseExpenses(
      { ...response, expenses: [{ ...row, total: "NaN" }] },
      "business1",
      1,
    ),
  ).toThrow();
  expect(() =>
    parseExpenses(
      { ...response, expenses: [{ ...row, groupId: undefined }] },
      "business1",
      1,
    ),
  ).toThrow();
});
it("uses server pagination/search and exclusive next-day date bounds", () => {
  const params = expenseParams("business1", {
    page: 2,
    search: " Vendor ",
    from: "2026-12-01",
    to: "2026-12-31",
  });
  expect(Object.fromEntries(params)).toEqual({
    groupId: "business1",
    page: "2",
    size: "50",
    search: "Vendor",
    from: "2026-12-01",
    to: "2027-01-01",
  });
});
