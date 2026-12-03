import { describe, it, expect } from "vitest";
import { invoicePaymentPayload } from "../src/features/income/invoice-payment";
import {
  applyInvoiceJson,
  invoiceJson,
} from "../src/features/income/invoice-json";
import { newForm, newLine } from "../src/features/income/document-contracts";
describe("invoice edit controls", () => {
  it("validates partial payments and calendar dates without client totals calculations", () => {
    expect(
      invoicePaymentPayload(
        {
          status: "partial",
          amount: "25,50",
          date: "2026-12-02",
          method: "Transfer",
        },
        100,
      ),
    ).toEqual({
      paymentStatus: "partial",
      paidAmount: 25.5,
      paidAt: "2026-12-02",
      paymentMethod: "Transfer",
    });
    for (const amount of ["0", "100", "NaN", "-1"])
      expect(() =>
        invoicePaymentPayload({ status: "partial", amount }, 100),
      ).toThrow();
    expect(() =>
      invoicePaymentPayload({ status: "paid", date: "2026-02-30" }, 100),
    ).toThrow();
    expect(
      invoicePaymentPayload({ status: "unpaid", amount: "30" }, 100),
    ).toEqual({ paymentStatus: "unpaid" });
  });
  it("round-trips JSON financial and custom metadata without applying invalid blocks", () => {
    const line = {
      ...newLine("invoice"),
      description: "Work",
      quantity: "2",
      price: "60",
      raw: { type: "item", customReference: "keep" },
    };
    const form = { ...newForm("invoice"), clientId: "c1", lines: [line] };
    const text = invoiceJson(form, "g1");
    const lines = applyInvoiceJson(text, form, "g1");
    expect(lines[0].raw.customReference).toBe("keep");
    expect(lines[0].quantity).toBe("2");
    expect(lines[0].price).toBe("60");
    expect(() => applyInvoiceJson("{}", form, "g1")).toThrow();
    expect(() =>
      applyInvoiceJson('[{"type":"item","qty":-2}]', form, "g1"),
    ).toThrow();
  });
});
