import { describe, it, expect, vi } from "vitest";
import {
  documentPayload,
  parseDocument,
  formFromDocument,
  newForm,
  supportedDocument,
  savePath,
  documentRevision,
  invoiceIssuanceRevision,
  reconcileInvoicePayload,
  validInvoiceTerms,
} from "../src/features/income/document-contracts";

it("validates invoice terms and saves currency without inventing due-date persistence", () => {
  const form = newForm("invoice");
  Object.assign(form, {
    clientId: "c1",
    issueDate: "2026-12-02",
    currency: "USD",
    localDueDate: "2026-12-20",
  });
  form.lines[0].description = "Maintenance";
  expect(validInvoiceTerms(form)).toBe(true);
  expect(documentPayload(form, "invoice", "g1")).toMatchObject({
    currency: "USD",
    issueDate: "2026-12-02",
  });
  expect(documentPayload(form, "invoice", "g1")).not.toHaveProperty("dueDate");
  expect(documentPayload(form, "invoice", "g1")).not.toHaveProperty(
    "localDueDate",
  );
  form.localDueDate = "2026-12-01";
  expect(validInvoiceTerms(form)).toBe(false);
  expect(() => documentPayload(form, "invoice", "g1")).toThrow(
    "Invalid due date",
  );
  form.localDueDate = "";
  expect(validInvoiceTerms(form)).toBe(true);
  form.issueDate = "2026-02-30";
  expect(validInvoiceTerms(form)).toBe(false);
  form.currency = "12";
  expect(() => documentPayload(form, "invoice", "g1")).toThrow(
    "Invalid currency",
  );
});

const block = {
  type: "item",
  description: "Pump hire",
  qty: 2,
  quantity: 2,
  unit: "hour",
  unitPrice: 60,
  taxRate: 21,
  discountRate: 0,
  lineSubtotal: 120,
  lineTax: 25.2,
  lineTotal: 145.2,
  serviceDate: "2026-11-28",
  serviceDateCleared: false,
  sku: "B30",
};

it("round-trips independent Flutter metadata and checklist blocks without recomputing money", () => {
  const form = newForm("invoice");
  form.clientId = "c1";
  form.lines[0].description = "Sliding adjustment";
  form.lines[0].raw = {
    type: "item",
    conceptTitle: "B30",
    conceptItems: ["Replace shower wheels"],
    serviceDate: "2026-12-02",
    isCompositeConcept: false,
  };
  form.lines.push({
    ...form.lines[0],
    key: "check",
    raw: {
      type: "checklist",
      title: "Inspection",
      items: [{ text: "Test wheels", checked: true }],
    },
  });
  const payload = documentPayload(form, "invoice", "g1");
  expect(payload.blocks).toMatchObject([
    {
      conceptTitle: "B30",
      conceptItems: ["Replace shower wheels"],
      serviceDate: "2026-12-02",
    },
    { type: "checklist", items: [{ text: "Test wheels", checked: true }] },
  ]);
  const saved = parseDocument({ ...payload, _id: "i1" }, "g1");
  expect(supportedDocument(saved, "invoice")).toBe(true);
  expect(formFromDocument(saved, "invoice").lines[0].raw.conceptTitle).toBe(
    "B30",
  );
  form.lines[0].raw.serviceDate = "2026-02-30";
  expect(() => documentPayload(form, "invoice", "g1")).toThrow(
    "Invalid service date",
  );
});
const invoice = () =>
  parseDocument(
    {
      _id: "i1",
      groupId: "g1",
      clientId: "c1",
      status: "draft",
      issueDate: "2026-11-28T10:00:00Z",
      notes: "Whole invoice note",
      invoiceType: "standard",
      blocks: [block],
      totals: { total: 145.2 },
    },
    "g1",
  );

describe("manual document migration payload parity", () => {
  it("preserves Flutter InvoiceBlock metadata and server totals for unchanged numeric inputs", () => {
    const form = formFromDocument(invoice(), "invoice");
    form.notes = "Updated note";
    expect(documentPayload(form, "invoice", "g1")).not.toHaveProperty("blocks");
    form.linesDirty = true;
    const payload = documentPayload(form, "invoice", "g1");
    expect(payload.blocks).toEqual([{...block,blockId:form.lines[0].key}]);
    expect(payload.notes).toBe("Updated note");
    expect(payload).not.toHaveProperty("totals");
    expect(payload).not.toHaveProperty("issueDate");
    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("invoiceNumber");
  });
  it("drops stale derived amounts after numeric editing, retaining service dates/units", () => {
    const form = formFromDocument(invoice(), "invoice");
    form.lines[0] = { ...form.lines[0], quantity: "3", numericDirty: true };
    form.linesDirty = true;
    const result = (
      documentPayload(form, "invoice", "g1").blocks as Record<string, unknown>[]
    )[0];
    expect(result.qty).toBe(3);
    expect(result.unit).toBe("hour");
    expect(result.serviceDate).toBe("2026-11-28");
    expect(result).not.toHaveProperty("lineTotal");
    expect(result).not.toHaveProperty("lineTax");
    expect(result).not.toHaveProperty("lineSubtotal");
  });
  it("preserves explicit ReceiptLine totals until quantity/price changes", () => {
    const doc = parseDocument(
      {
        _id: "r1",
        groupId: "g1",
        status: "draft",
        clientName: "Walk-in",
        lines: [
          {
            description: "Service",
            quantity: 3,
            unit: "other",
            unitLabel: "visit",
            unitPrice: 0.1,
            lineTotal: 0.3,
          },
        ],
      },
      "g1",
    );
    const form = formFromDocument(doc, "receipt");
    form.linesDirty = true;
    expect(
      (
        documentPayload(form, "receipt", "g1").lines as Record<
          string,
          unknown
        >[]
      )[0].lineTotal,
    ).toBe(0.3);
    form.lines[0].numericDirty = true;
    form.lines[0].quantity = "4";
    const line = (
      documentPayload(form, "receipt", "g1").lines as Record<string, unknown>[]
    )[0];
    expect(line).not.toHaveProperty("lineTotal");
    expect(line.unitLabel).toBe("visit");
    expect(documentPayload(form, "receipt", "g1")).not.toHaveProperty(
      "clientId",
    );
  });
  it("requires issued-edit reason and routes each type to its audited endpoint", () => {
    for (const kind of ["invoice", "quotation"] as const) {
      const doc = { ...invoice(), status: "issued" as const };
      const form = formFromDocument(doc, kind);
      expect(() => documentPayload(form, kind, "g1")).toThrow();
      form.reason = "Correction requested";
      expect(documentPayload(form, kind, "g1").reason).toBe(
        "Correction requested",
      );
      expect(savePath(kind, { id: "i1", form })).toMatch(/\/issued$/);
    }
    expect(savePath("receipt", { id: "r1" })).toBe("/receipts/r1");
  });
  it("creates drafts without numbering, snapshots or client-computed totals", () => {
    for (const kind of ["invoice", "quotation", "receipt"] as const) {
      const form = newForm(kind);
      form.clientId = "c1";
      form.lines[0].description = "Maintenance";
      form.lines[0].price = "100.05";
      const payload = documentPayload(form, kind, "g1");
      expect(payload.groupId).toBe("g1");
      expect(payload.status).toBe("draft");
      expect(payload).not.toHaveProperty("totals");
    }
  });
  it("rejects unsafe values and document/business mismatches", () => {
    expect(() => parseDocument(invoice(), "g2")).toThrow();
    expect(() => parseDocument(invoice(), "g1", "other")).toThrow();
    const form = formFromDocument(invoice(), "invoice");
    for (const invalid of ["", "NaN", "Infinity", "-2", "1,20", "1e9"]) {
      form.lines[0].price = invalid;
      expect(() => documentPayload(form, "invoice", "g1")).toThrow();
    }
  });
  it("keeps advanced documents out of the basic editor, preserves revision checks", () => {
    for (const patch of [
      { blocks: [{ type: "section", groupKind: "date", title: "Invalid", groupValue: "bad" }] },
      { invoiceType: "final" },
      { invoiceType: "advance" },
      { blocks: [], lines: [{ description: "legacy" }] },
    ])
      expect(supportedDocument({ ...invoice(), ...patch }, "invoice")).toBe(
        false,
      );
    expect(
      supportedDocument(
        { ...invoice(), presupuestoKind: "document" },
        "quotation",
      ),
    ).toBe(false);
    expect(documentRevision(invoice())).not.toBe(
      documentRevision({ ...invoice(), notes: "Someone else's edit" }),
    );
  });
  it("clears dates explicitly and keeps structural blocks in order", () => {
    const doc = {
      ...invoice(),
      blocks: [
        { type: "date", title: "28/11/2026" },
        block,
        { type: "note", text: "Note" },
      ],
    };
    const form = formFromDocument(doc, "invoice");
    form.issueDate = "";
    form.linesDirty = true;
    expect(documentPayload(form, "invoice", "g1").issueDate).toBeNull();
    expect(documentPayload(form, "invoice", "g1").blocks).toEqual(doc.blocks?.map((b,i)=>({...b,blockId:form.lines[i].key})));
  });
});

it("defaults new invoices to the local day while preserving saved invoice dates", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 2, 0, 15));
    const form = newForm("invoice");
    expect(form.issueDate).toBe("2026-12-02");
    expect(validInvoiceTerms(form)).toBe(true);
    expect(newForm("receipt").issueDate).toBe("");
    expect(formFromDocument(invoice(), "invoice").issueDate).toBe("2026-11-28");
    vi.setSystemTime(new Date(2026, 11, 3, 0, 15));
    expect(newForm("invoice").issueDate).toBe("2026-12-03");
    expect(form.issueDate).toBe("2026-12-02");
  } finally {
    vi.useRealTimers();
  }
});

it("itemized quotations preserve rich lines and currency through the shared editor", () => {
  const form = newForm("quotation");
  form.clientId = "c1";
  form.currency = "USD";
  Object.assign(form.lines[0], { description: "Garden work", quantity: "2", price: "300", tax: "21", discount: "10" });
  Object.assign(form.lines[0].raw, { conceptItems: ["Pruning", "Maintenance"], isCompositeConcept: true });
  const payload = documentPayload(form, "quotation", "g1");
  expect(payload.currency).toBe("USD");
  expect(payload).not.toHaveProperty("grouping");
  expect(payload).not.toHaveProperty("invoiceNumber");
  expect(payload).not.toHaveProperty("totals");
  const saved = parseDocument({ ...payload, _id: "q1", presupuestoKind: "structured" }, "g1");
  expect(supportedDocument(saved, "quotation")).toBe(true);
  const restored = formFromDocument(saved, "quotation");
  expect(restored.currency).toBe("USD");
  expect(restored.lines[0].raw.conceptItems).toEqual(["Pruning", "Maintenance"]);
  expect(restored.lines[0].price).toBe("300");
  expect(savePath("quotation", { id: "q1", form: restored })).toBe("/presupuestos/q1/draft");
  restored.currency = "invalid";
  expect(() => documentPayload(restored, "quotation", "g1")).toThrow();
});

describe("invoice field-level save reconciliation", () => {
  const source = () => parseDocument({
    _id: "i1", groupId: "g1", clientId: "c1", status: "draft",
    issueDate: "2026-10-26T16:30:00Z", notes: null, internalNotes: null,
    currency: "EUR", updatedAt: "2026-12-01T10:00:00Z",
    clientSnapshot: { taxId: "H053779633" }, blocks: [block],
  }, "g1");
  it("saves a date edit across a CIF/timestamp correction without resending untouched fields", () => {
    const base = source(), form = formFromDocument(base, "invoice");
    form.issueDate = "2026-10-27";
    const fresh = { ...base, updatedAt: "2026-12-04T10:00:00Z", notes: "Remote note", clientSnapshot: { taxId: "H05377963" } };
    expect(reconcileInvoicePayload(base, fresh, documentPayload(form, "invoice", "g1"))).toEqual({ issueDate: "2026-10-27" });
  });
  it("rejects competing date changes, while accepting the same intended date", () => {
    const base = source(), patch = { issueDate: "2026-10-27" };
    expect(reconcileInvoicePayload(base, { ...base, issueDate: "2026-10-28" }, patch)).toBeNull();
    expect(reconcileInvoicePayload(base, { ...base, issueDate: "2026-10-27T12:00:00Z" }, patch)).toEqual({});
  });
  it("preserves remote lines for metadata edits but rejects overlapping financial changes", () => {
    const base = source(), fresh = { ...base, blocks: [{ ...block, unitPrice: 70 }] };
    expect(reconcileInvoicePayload(base, fresh, { notes: "Local note" })).toEqual({ notes: "Local note" });
    expect(reconcileInvoicePayload(base, fresh, { blocks: [{ ...block, description: "Local line" }] })).toBeNull();
    expect(reconcileInvoicePayload(base, { ...base, discountPercent: 10 }, { blocks: [{ ...block, description: "Local line" }] })).toBeNull();
  });
  it("fails closed on status, identity, client and unsupported structure changes", () => {
    const base = source();
    for (const change of [{ status: "issued" as const }, { _id: "other" }, { groupId: "other" }, { clientId: "other" }, { invoiceType: "advance" }]) {
      expect(reconcileInvoicePayload(base, { ...base, ...change }, { notes: "Local note" })).toBeNull();
    }
  });
  it("preserves issued edit reasons and treats object key order as insignificant", () => {
    const base = { ...source(), status: "issued" as const, grouping: { mode: "none", offsetDays: 0 } };
    expect(reconcileInvoicePayload(base, { ...base, grouping: { offsetDays: 0, mode: "none" }, currentVersion: 2 }, { notes: "Correction", grouping: base.grouping, reason: "User correction" })).toEqual({ notes: "Correction", reason: "User correction" });
  });
});


describe("invoice issuing preflight", () => {
  it("ignores read-side timestamp updates and object ordering", () => {
    const source = invoice();
    const fresh = {...source, updatedAt: "2030-01-01", blocks: source.blocks?.map(block => Object.fromEntries(Object.entries(block).reverse()))};
    expect(invoiceIssuanceRevision(fresh)).toBe(invoiceIssuanceRevision(source));
  });
  it("retains conflicts for reviewed content, scope, status and financial changes", () => {
    const source = invoice();
    for (const patch of [{groupId:"other"}, {clientId:"other"}, {notes:"changed"}, {status:"issued" as const}, {total:999}, {discountPercent:10}, {currentVersion:99}, {blocks:[]}]) {
      expect(invoiceIssuanceRevision({...source, ...patch})).not.toBe(invoiceIssuanceRevision(source));
    }
  });
});
