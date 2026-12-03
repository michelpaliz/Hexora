import { describe, expect, it } from "vitest";
import {
  expenseAmount,
  expenseDataValid,
  expensePayload,
  validExpenseFile,
} from "../src/features/expenses/create-contracts";
const values = {
  vendorName: "Supplier",
  issueDate: "2026-12-02",
  currency: "EUR",
  subtotal: "100,00",
  taxTotal: "21",
  total: "121",
};
describe("Flutter manual summary expense parity", () => {
  it("preserves document totals and five-cent tolerance", () => {
    expect(expenseDataValid(values)).toBe(true);
    expect(expenseDataValid({ ...values, total: "121.05" })).toBe(true);
    expect(expenseDataValid({ ...values, total: "121.06" })).toBe(false);
    expect(expenseDataValid({ ...values, issueDate: "2026-02-30" })).toBe(
      false,
    );
    expect(expenseAmount("-1")).toBeNull();
    expect(expenseAmount("abc")).toBeNull();
  });
  it("sends Flutter summary fields without recalculating the supplied total", () => {
    const body = expensePayload(
      values,
      new File(["%PDF-"], "receipt.pdf", { type: "application/pdf" }),
      "g1",
    );
    expect(body.get("groupId")).toBe("g1");
    expect(body.get("subtotal")).toBe("100");
    expect(body.get("total")).toBe("121");
    expect(body.get("vatBreakdown[0][rate]")).toBe("21");
    expect(body.get("taxSource")).toBe("summary");
  });
  it("rejects unsafe and oversized attachments", () => {
    expect(
      validExpenseFile(
        new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" }),
      ),
    ).toBe(false);
    expect(
      validExpenseFile(
        new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.pdf", {
          type: "application/pdf",
        }),
      ),
    ).toBe(false);
    expect(
      validExpenseFile(
        new File(["%PDF-"], "ok.pdf", { type: "application/pdf" }),
      ),
    ).toBe(true);
  });
});
