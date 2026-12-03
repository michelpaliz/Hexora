import { it, expect } from "vitest";
import { reviewAmounts } from "../src/features/income/document-review";
import {
  newForm,
  newLine,
  parseDocument,
} from "../src/features/income/document-contracts";
it("uses authoritative saved values and existing draft calculation for invoices", () => {
  const form = {
    ...newForm("invoice"),
    lines: [
      {
        ...newLine("invoice"),
        description: "Work",
        quantity: "2",
        price: "60",
        tax: "21",
      },
    ],
    source: parseDocument(
      {
        _id: "i",
        groupId: "g",
        status: "draft",
        currency: "EUR",
        totals: { subtotal: 99, taxTotal: 20, total: 119 },
      },
      "g",
    ),
  };
  expect(reviewAmounts(form, "invoice", false)).toMatchObject({
    confirmed: true,
    total: 119,
  });
  expect(reviewAmounts(form, "invoice", true)).toMatchObject({
    confirmed: false,
    subtotal: 120,
    taxTotal: 25.2,
    total: 145.2,
  });
});
it("preserves explicit receipt totals until a numeric edit and excludes IVA", () => {
  const line = {
    ...newLine("receipt"),
    description: "Work",
    quantity: "2",
    price: "60",
    numericDirty: false,
    raw: { lineTotal: 119.99 },
  };
  const form = { ...newForm("receipt"), lines: [line] };
  expect(reviewAmounts(form, "receipt", true)).toEqual({
    confirmed: false,
    total: 119.99,
    subtotal: 119.99,
  });
  expect(
    reviewAmounts(
      { ...form, lines: [{ ...line, numericDirty: true }] },
      "receipt",
      true,
    ),
  ).toEqual({ confirmed: false, total: 120, subtotal: 120 });
});
