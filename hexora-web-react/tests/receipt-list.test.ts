import { describe, expect, it } from "vitest";
import { parseDocument } from "@/features/income/document-contracts";
import {
  receiptAmount,
  receiptCurrency,
  receiptDate,
  receiptDelivery,
  receiptMonth,
  receiptSearchText,
  summarizeReceipts,
} from "@/features/income/receipt-presentation";

const base = { _id: "r1", groupId: "g1", status: "issued" };
const parse = (data: Record<string, unknown>) =>
  parseDocument({ ...base, ...data }, "g1");

describe("receipt register presentation", () => {
  it("groups and sorts by issue date, falling back to registration", () => {
    const issued = parse({
      issueDate: "2026-11-03T00:00:00.000Z",
      registeredAt: "2026-10-29T00:00:00.000Z",
    });
    expect(receiptDate(issued)).toBe("2026-11-03T00:00:00.000Z");
    expect(receiptMonth(issued)).toBe("2026-11");
    const draft = parse({ status: "draft", registeredAt: "2026-10-29" });
    expect(receiptMonth(draft)).toBe("2026-10");
    expect(receiptMonth(parse({ issueDate: "not a date" }))).toBe("");
  });

  it("prefers recalculated totals and defaults receipts to euros", () => {
    const row = parse({
      subtotal: 90,
      total: 90,
      totals: { subtotal: "100.50", total: "100.50" },
    });
    expect(receiptAmount(row, "subtotal")).toBe("100.50");
    expect(receiptAmount(row, "total")).toBe("100.50");
    expect(receiptCurrency(row)).toBe("EUR");
    expect(
      receiptCurrency(parse({ issuerSnapshot: { currency: "GBP" } })),
    ).toBe("GBP");
    expect(receiptCurrency(parse({ currency: "USD" }))).toBe("USD");
  });

  it("normalises delivery states", () => {
    expect(receiptDelivery(parse({ deliveryStatus: "sent" }))).toBe("sent");
    expect(receiptDelivery(parse({ deliveryStatus: "delivered" }))).toBe(
      "sent",
    );
    expect(receiptDelivery(parse({ deliveryStatus: "failed" }))).toBe(
      "failed",
    );
    expect(receiptDelivery(parse({}))).toBe("not_sent");
  });

  it("searches line concepts, notes and both decimal separators", () => {
    const row = parse({
      notes: "Llaves en recepción",
      total: 60.4,
      lines: [{ description: "Limpieza de piscina" }, { description: 3 }],
    });
    const text = receiptSearchText(row, "R025.26", "Las Alondras Playa");
    expect(text).toContain("R025.26");
    expect(text).toContain("Las Alondras Playa");
    expect(text).toContain("Limpieza de piscina");
    expect(text).toContain("Llaves en recepción");
    expect(text).toContain("60.4");
    expect(text).toContain("60,4");
  });

  it("adds up server amounts per currency and flags missing values", () => {
    const summary = summarizeReceipts([
      parse({ subtotal: "100.10", total: "100.10" }),
      parse({ _id: "r2", subtotal: 0.2, total: 0.2 }),
      parse({ _id: "r3", total: 5, issuerSnapshot: { currency: "GBP" } }),
    ]);
    const eur = summary.currencies.get("EUR")!;
    expect(eur.subtotal.toString()).toBe("100.3");
    expect(eur.total.toString()).toBe("100.3");
    expect(summary.currencies.get("GBP")!.total.toString()).toBe("5");
    expect(summary.incomplete).toBe(true);
  });

  it("ignores malformed optional presentation fields without rejecting", () => {
    const row = parse({
      deliveryStatus: { unexpected: true },
      issuerSnapshot: "broken",
      subtotal: "abc",
    });
    expect(row.deliveryStatus).toBeNull();
    expect(row.issuerSnapshot).toBeNull();
    expect(row.subtotal).toBeNull();
    expect(receiptDelivery(row)).toBe("not_sent");
  });
});
