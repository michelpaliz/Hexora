import { it, expect } from "vitest";
import { incomeDestinations, isIncomeHandoff } from "../src/features/income/navigation";
it("covers all 14 income submenus without duplicates", () => {
  expect(new Set(incomeDestinations).size).toBe(14);
  expect(isIncomeHandoff("createReceipt")).toBe(false);
  expect(isIncomeHandoff("createInvoice")).toBe(false);
  expect(isIncomeHandoff("createQuotation")).toBe(false);
  expect(isIncomeHandoff("receipts")).toBe(false);
  expect(isIncomeHandoff("recurringReceipts")).toBe(false);
  expect(isIncomeHandoff("invoices")).toBe(false);
});
