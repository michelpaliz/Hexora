import { expect, it } from "vitest";
import { linkedIds } from "../src/features/bank/contracts";
it("uses document identifiers rather than missing display numbers", () => {
  expect(linkedIds({ _id: "e", groupId: "g", amount: 10, invoiceIds: ["i", "i"], invoiceId: "i" })).toEqual(["i"]);
  expect(linkedIds({ _id: "e", groupId: "g", amount: -10, expenseDocumentIds: ["x"], invoiceIds: ["legacy"] })).toEqual(["x"]);
  expect(linkedIds({ _id: "e", groupId: "g", amount: -10, invoiceIds: ["legacy"] })).toEqual(["legacy"]);
  expect(linkedIds({ _id: "e", groupId: "g", amount: 10, invoiceNumber: "001" })).toEqual([]);
  expect(linkedIds({ _id: "e", groupId: "g", amount: -10, expense_document_id: " x " })).toEqual(["x"]);
});
