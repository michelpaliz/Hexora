import { expect, test } from "vitest";
import {
  parseDocument,
  formFromDocument,
  documentPayload,
  supportedDocument,
  documentRevision,
} from "../src/features/income/document-contracts";
const document = () =>
  parseDocument(
    {
      id: "i",
      groupId: "g",
      clientId: "c",
      status: "issued",
      invoiceNumber: "417-26",
      issueDate: "2026-12-02",
      clientSnapshot: { legalName: "Client", taxId: "A", pdfAlias: "Keep" },
      issuerSnapshot: { legalName: "Issuer", invoiceLayout: "classic" },
      blocks: [],
      lines: [
        {
          id: "b",
          position: 2,
          description: "Second",
          quantity: 2,
          unitPrice: 60,
          taxRate: 21,
        },
        {
          id: "a",
          position: 1,
          description: "First",
          quantity: 1,
          unitPrice: 10,
          taxRate: 21,
        },
      ],
    },
    "g",
    "i",
  );
test("legacy issued lines sort into editor inputs but are not rewritten for billing-only changes", () => {
  const doc = document(),
    form = formFromDocument(doc, "invoice");
  expect(form.lines.map((l) => l.description)).toEqual(["First", "Second"]);
  const body = documentPayload(
    {
      ...form,
      reason: "Correction",
      clientSnapshot: { ...form.clientSnapshot, legalName: "Corrected" },
    },
    "invoice",
    "g",
  );
  expect(body.clientSnapshot).toMatchObject({
    legalName: "Corrected",
    pdfAlias: "Keep",
  });
  expect(body).not.toHaveProperty("blocks");
  expect(body).not.toHaveProperty("invoiceNumber");
  expect(body).not.toHaveProperty("paymentStatus");
  expect(() =>
    documentPayload({ ...form, reason: "" }, "invoice", "g"),
  ).toThrow();
});
test("client reassignment sends only the selected ID, leaving server snapshot generation authoritative", () => {
  const form = formFromDocument(document(), "invoice");
  const body = documentPayload(
    {
      ...form,
      reason: "New client",
      clientId: "new",
      clientSnapshot: { legalName: "Old stale snapshot" },
    },
    "invoice",
    "g",
  );
  expect(body.clientId).toBe("new");
  expect(body).not.toHaveProperty("clientSnapshot");
  expect(() =>
    documentPayload(
      { ...form, reason: "Invalid", clientId: "" },
      "invoice",
      "g",
    ),
  ).toThrow();
});
test("preserves guardrails for unsupported invoices and detects fiscal snapshot conflicts", () => {
  const doc = document();
  expect(supportedDocument({ ...doc, invoiceType: "final" }, "invoice")).toBe(
    false,
  );
  expect(
    supportedDocument(
      { ...doc, lines: [{ ...doc.lines![0], attachments: ["file"] }] },
      "invoice",
    ),
  ).toBe(false);
  expect(supportedDocument({ ...doc, status: "void" }, "invoice")).toBe(false);
  expect(
    documentRevision({ ...doc, clientSnapshot: { taxId: "Changed" } }),
  ).not.toBe(documentRevision(doc));
});
