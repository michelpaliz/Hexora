import { it, expect } from "vitest";
import { invoiceCounts, parseBilling, setupComplete, safeImage } from "../src/features/dashboard/contracts";
it("matches Flutter paid counts including partial payments", () => {
  expect(invoiceCounts([{groupId:"b1",paymentStatus:"paid"},{groupId:"b1",paidAmount:"1.50"},{groupId:"b1",paidAmount:0}],"b1")).toEqual({invoices:3,paid:2,pending:1});
  expect(() => invoiceCounts([{groupId:"b2"}],"b1")).toThrow();
});
it("does not mark incomplete or absent billing as complete", () => {
  expect(setupComplete(null)).toBe(false);
  expect(setupComplete(parseBilling({groupId:"b1",legalName:"Example"},"b1"))).toBe(false);
  expect(() => parseBilling({groupId:"b2"},"b1")).toThrow();
  expect(safeImage("javascript:alert(1)")).toBeUndefined();
});
