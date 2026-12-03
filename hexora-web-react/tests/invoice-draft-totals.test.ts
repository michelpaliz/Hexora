import { it, expect } from "vitest";
import {
  invoiceDraftAmounts,
  invoiceDraftBreakdown,
  invoiceLineAmounts,
} from "../src/features/income/invoice-draft-totals";
import {
  newForm,
  newLine,
  documentPayload,
  parseDocument,
} from "../src/features/income/document-contracts";
it("matches block amounts with line discounts and mixed VAT", () => {
  const form = newForm("invoice");
  const a = form.lines[0];
  Object.assign(a, { quantity: "2", price: "60", discount: "10" });
  const b = { ...newLine("invoice"), price: "10", tax: "10" };
  form.lines.push(b);
  expect(invoiceLineAmounts(a)).toEqual({
    subtotal: 108,
    taxTotal: 22.68,
    total: 130.68,
  });
  expect(invoiceDraftAmounts(form)).toEqual({
    subtotal: 118,
    taxTotal: 23.68,
    total: 141.68,
  });
});
it("uses backend bucket rounding rather than summing rounded display totals", () => {
  const form = newForm("invoice");
  form.lines = [1, 2].map(() => ({ ...newLine("invoice"), price: "0.335" }));
  expect(invoiceDraftAmounts(form)).toEqual({
    subtotal: 0.67,
    taxTotal: 0.14,
    total: 0.81,
  });
});
it("preserves confirmed line overrides until numeric inputs change", () => {
  const line = {
    ...newLine("invoice"),
    price: "100",
    numericDirty: false,
    raw: { type: "item", lineSubtotal: 95, lineTax: 19.95, lineTotal: 114.95 },
  };
  expect(invoiceLineAmounts(line)?.total).toBe(114.95);
  expect(invoiceLineAmounts({ ...line, numericDirty: true })?.total).toBe(121);
});
it("allocates document discount by VAT buckets using the authoritative rule", () => {
  const form = newForm("invoice");
  form.lines = [
    { ...newLine("invoice"), price: "100" },
    { ...newLine("invoice"), price: "100", tax: "10" },
  ];
  form.source = parseDocument(
    {
      _id: "d1",
      groupId: "g1",
      status: "draft",
      discountAmount: 10,
      discountPercent: 0,
    },
    "g1",
  );
  expect(invoiceDraftBreakdown(form)).toMatchObject({discount: 10, buckets: [{rate: 21, base: 95, tax: 19.95}, {rate: 10, base: 95, tax: 9.5}]});
  expect(invoiceDraftAmounts(form)).toEqual({
    subtotal: 190,
    taxTotal: 29.45,
    total: 219.45,
  });
});
it("excludes nonbillable lines and never serializes estimate totals", () => {
  const form = newForm("invoice");
  form.clientId = "c1";
  form.lines[0].description = "Work";
  form.lines[0].price = "100";
  form.lines.push({
    ...newLine("invoice"),
    description: "Excluded",
    price: "50",
    raw: { type: "item", isBillable: false },
  });
  expect(invoiceDraftAmounts(form)?.total).toBe(121);
  const payload = documentPayload(form, "invoice", "g1");
  expect(payload).not.toHaveProperty("totals");
  expect(payload.blocks).toMatchObject([
    { unitPrice: 100 },
    { isBillable: false },
  ]);
});
it("withholds invalid or unsupported estimates instead of guessing", () => {
  const form = newForm("invoice");
  form.lines[0].price = "1,2";
  expect(invoiceDraftAmounts(form)).toBeNull();
  form.lines[0].price = "1";
  form.lines[0].tax = "101";
  expect(invoiceDraftAmounts(form)).toBeNull();
  form.lines = [{ ...newLine("invoice"), raw: { type: "worker" } }];
  expect(invoiceDraftAmounts(form)).toBeNull();
});

it("prevents saving an invoice with no included billable concept", () => {
  const form = newForm("invoice");
  form.clientId = "c1";
  form.lines[0].description = "Work";
  form.lines[0].raw.isBillable = false;
  expect(() => documentPayload(form, "invoice", "g1")).toThrow("Line required");
});
