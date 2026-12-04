import { expect, test } from "vitest";
import { clientSchema, parseClient } from "../src/features/clients/contracts";
import {
  clientEditValues,
  clientEditPayload,
} from "../src/features/clients/edit-contracts";
const client = clientSchema.parse({
  id: "c",
  groupId: "g",
  name: "Client",
  isActive: true,
  contact: { email: "a@example.com", phone: "123" },
  billing: {
    legalName: "Legal",
    taxId: "ABC",
    email: "billing@example.com",
    documentType: "receipt",
  },
  documentTypes: ["receipt"],
  pdfAlias: "Alias",
  customerType: "company",
});
test("loads document preferences and contact/billing separately; legacy clients default to both", () => {
  const values = clientEditValues(client);
  expect(values).toMatchObject({
    invoices: "false",
    receipts: "true",
    billingDocumentType: "receipt",
    email: "a@example.com",
    "billing.email": "billing@example.com",
  });
  expect(
    clientEditValues({ ...client, documentTypes: undefined, billing: null }),
  ).toMatchObject({
    invoices: "true",
    receipts: "true",
    billingDocumentType: "invoice",
  });
});
test("patch only changes edited fields, explicitly clears values and never sends protected metadata", () => {
  const baseline = clientEditValues(client);
  expect(clientEditPayload({ ...baseline, name: "Updated" }, baseline)).toEqual(
    { name: "Updated" },
  );
  expect(
    clientEditPayload(
      {
        ...baseline,
        email: "",
        "billing.taxId": "",
        pdfAlias: "",
        customerType: "",
      },
      baseline,
    ),
  ).toEqual({
    contact: { email: "" },
    billing: { taxId: null },
    pdfAlias: null,
    customerType: null,
  });
  expect(
    clientEditPayload({ ...baseline, name: " Client " }, baseline),
  ).toEqual({});
});
test("validates names, emails, supported documents, and scope before edits", () => {
  const baseline = clientEditValues(client);
  const invalid: Record<string, string>[] = [
    { name: "" },
    { email: "invalid" },
    { invoices: "false", receipts: "false" },
    { billingDocumentType: "invoice" },
  ];
  for (const patch of invalid)
    expect(() =>
      clientEditPayload({ ...baseline, ...patch }, baseline),
    ).toThrow();
  expect(() => parseClient(client, "other", "c")).toThrow();
  expect(() => parseClient(client, "g", "other")).toThrow();
});
