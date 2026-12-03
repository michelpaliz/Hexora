import { it, expect } from "vitest";
import { createClientPayload, createServicePayload, mailPayload, parseSeries, scopedRecord } from "../src/features/income/workflow-contracts";
import { incomeDestinations, isIncomeWorkflow, isIncomeHandoff } from "../src/features/income/navigation";
it("routes all seven former handoffs to native content", () => {
  expect(incomeDestinations.filter(isIncomeWorkflow)).toHaveLength(7);
  expect(incomeDestinations.some(isIncomeHandoff)).toBe(false);
});
it("uses Flutter client defaults and service inputs, never client totals", () => {
  expect(createClientPayload("b", { name: " Test ", email: "", phone: "" })).toEqual({
    groupId: "b", name: "Test", isActive: true, documentTypes: ["invoice", "receipt"], contact: { email: "", phone: "" },
  });
  expect(createServicePayload("b", { name: "Clean", minutes: "45" })).toEqual({ groupId: "b", name: "Clean", isActive: true, defaultMinutes: 45 });
  expect(() => createServicePayload("b", { name: "Clean", minutes: "-1" })).toThrow();
});
it("validates recurring wrappers and business isolation", () => {
  const row = { _id: "r", groupId: "b", status: "paused" };
  for (const data of [[row], { series: [row] }, { items: [row] }]) expect(parseSeries(data, "b")[0].id).toBe("r");
  expect(() => parseSeries([row], "other")).toThrow();
  expect(() => scopedRecord(row, "other")).toThrow();
});
it("sends an explicitly addressed single PDF using the existing mail contract", () => {
  expect(mailPayload("b", "i", { to: "a@example.com", subject: "Invoice", body: "Please review" }, "en")).toMatchObject({
    groupId: "b", invoiceIds: ["i"], attachInvoicePdf: true, applyDefaultFooter: true, to: ["a@example.com"], text: "Please review",
  });
  expect(() => mailPayload("b", "i", { to: "invalid", subject: "", body: "" }, "en")).toThrow();
});
