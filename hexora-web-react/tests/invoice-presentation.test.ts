import { describe, expect, it } from "vitest";
import { invoiceSchema } from "@/services/contracts";
import {
  invoiceLinkState,
  invoiceMonth,
  isRecurringInvoice,
} from "@/features/invoices/presentation";
const base = { id: "i1", groupId: "g1", status: "issued" };
describe("invoice bank status", () => {
  it("retains server link and delivery data independently of payment", () => {
    const invoice = invoiceSchema.parse({
      ...base,
      isLinked: true,
      linkedEntriesCount: 2,
      paymentStatus: "unpaid",
      deliveryStatus: "sent",
    });
    expect(invoiceLinkState(invoice)).toBe("linked");
    expect(invoice.linkedEntriesCount).toBe(2);
    expect(invoice.deliveryStatus).toBe("sent");
    expect(invoice.paymentStatus).toBe("unpaid");
  });
  it("honors explicit false, supports count fallback and does not invent missing status", () => {
    for (const [fields, expected] of [
      [{ isLinked: false, linked: true, linkedEntriesCount: 2 }, "unlinked"],
      [{ linked: true }, "linked"],
      [{ linkedEntriesCount: 3 }, "linked"],
      [{ linkedEntriesCount: 0 }, "unlinked"],
      [{ paymentStatus: "paid" }, "unknown"],
    ] as const)
      expect(
        invoiceLinkState(invoiceSchema.parse({ ...base, ...fields })),
      ).toBe(expected);
  });
  it("groups by issue month with creation fallback and handles invalid dates", () => {
    expect(
      invoiceMonth({ issueDate: "2026-11-29", createdAt: "2026-10-10" }),
    ).toBe("2026-11");
    expect(invoiceMonth({ createdAt: "2026-10-10" })).toBe("2026-10");
    expect(invoiceMonth({ issueDate: "invalid" })).toBe("");
  });
});

it("marks only server recurrence provenance, including legacy and populated references", () => {
  for (const fields of [{recurringSeriesId: "s1"}, {seriesId: {_id:"s1"}}, {recurrenceSeriesId: {id:"s1"}}, {occurrenceDate:"2026-12-03T00:00:00Z"}]) {
    expect(isRecurringInvoice(invoiceSchema.parse({...base,...fields}))).toBe(true);
  }
  for (const fields of [{}, {recurringSeriesId: null}, {recurringSeriesId: "  "}, {recurringSeriesId: {}}, {recurringSeriesId: true}, {occurrenceDate: "invalid"}, {issueDate:"2026-12-03", clientName:"Recurring customer"}]) {
    expect(isRecurringInvoice(invoiceSchema.parse({...base,...fields}))).toBe(false);
  }
});
