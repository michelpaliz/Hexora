import { it, expect } from "vitest";
import {
  createInvoiceGroup,
  inheritGroup,
  updateInvoiceGroup,
  removeInvoiceGroup,
  orderedInvoiceLines,
  moveInvoiceSibling,
} from "../src/features/income/invoice-groups";
import {
  newForm,
  newLine,
  documentPayload,
  formFromDocument,
  parseDocument,
  validInvoiceGroups,
} from "../src/features/income/document-contracts";
import {
  invoiceAiDraftLines,
  invoiceAiProposal,
  invoiceAiResponse,
  invoiceAiBaseline,
} from "../src/features/income/invoice-ai-contracts";
function fixture() {
  const form = newForm("invoice");
  form.clientId = "c1";
  form.groupingMode = "explicit";
  const group = createInvoiceGroup("date", "2026-12-02");
  const line = inheritGroup(newLine("invoice"), group);
  Object.assign(line, {
    description: "Repair",
    quantity: "2",
    price: "60",
    discount: "10",
  });
  form.lines = [group, line];
  return { form, group, line };
}
it("inherits group metadata, preserves overrides and ungrouped amounts through a wire round trip", () => {
  const { form, group, line } = fixture();
  const override = {
    ...inheritGroup(newLine("invoice"), group),
    description: "Override",
  };
  override.raw.serviceDate = "2026-12-10";
  form.lines.push(override);
  form.lines = updateInvoiceGroup(form.lines, group, "2026-12-03");
  expect(form.lines[1].raw.serviceDate).toBe("2026-12-03");
  expect(form.lines[2].raw.serviceDate).toBe("2026-12-10");
  const payload = documentPayload(form, "invoice", "g1");
  expect(payload).toMatchObject({
    grouping: { mode: "explicit" },
    blocks: [
      { groupKind: "date" },
      { qty: 2, unitPrice: 60, discountRate: 10 },
      { description: "Override" },
    ],
  });
  const restored = formFromDocument(
    parseDocument({ ...payload, _id: "d1", status: "draft" }, "g1"),
    "invoice",
  );
  expect(restored.lines[1].key).toBe(line.key);
  const ungrouped = removeInvoiceGroup(restored.lines, restored.lines[0]);
  expect(ungrouped).toHaveLength(2);
  expect(ungrouped[0].raw.parentGroupId).toBeNull();
  expect(ungrouped[0].raw.serviceDate).toBe("2026-12-03");
  expect(ungrouped[0].discount).toBe("10");
  expect(removeInvoiceGroup(form.lines, group)).toHaveLength(2);
});
it("moves whole groups with children and reorders only sibling items", () => {
  const { form, group, line } = fixture();
  const independent = newLine("invoice");
  form.lines.push(independent);
  expect(
    moveInvoiceSibling(form.lines, group.key, 1).map((l) => l.key),
  ).toEqual([independent.key, group.key, line.key]);
  expect(moveInvoiceSibling(form.lines, line.key, 1)).toEqual(form.lines);
  expect(
    orderedInvoiceLines([line, independent, group]).map((l) => l.key),
  ).toEqual([independent.key, group.key, line.key]);
});
it("rejects orphan groups, duplicate IDs and invalid group dates", () => {
  const { group, line } = fixture();
  expect(validInvoiceGroups([line.raw])).toBe(false);
  expect(validInvoiceGroups([group.raw, group.raw])).toBe(false);
  expect(validInvoiceGroups([{ ...group.raw, groupValue: "2026-02-30" }])).toBe(
    false,
  );
});
it("AI proposals preserve group identity, discounts and non-item blocks without saving", () => {
  const { form, line } = fixture();
  const data = invoiceAiResponse.parse({
    reply: "Updated",
    draftLines: invoiceAiDraftLines(form).map((l) => ({ ...l, unitPrice: 75 })),
    invoiceNote: "Note",
  });
  const baseline = invoiceAiBaseline(form);
  const next = invoiceAiProposal(data, form);
  expect(next[0]).toEqual(form.lines[0]);
  expect(next[1].raw.parentGroupId).toBe(line.raw.parentGroupId);
  expect(next[1].discount).toBe("10");
  expect(next[1].price).toBe("75");
  expect(invoiceAiBaseline(form)).toBe(baseline);
  expect(line.price).toBe("60");
  form.notes = "Manual edit";
  expect(invoiceAiBaseline(form)).not.toBe(baseline);
});
it("rejects duplicate AI identities, invalid numbers and malformed proposals", () => {
  const { form } = fixture();
  const draftLines = invoiceAiDraftLines(form);
  expect(() =>
    invoiceAiProposal(
      invoiceAiResponse.parse({
        reply: "",
        draftLines: [...draftLines, ...draftLines],
      }),
      form,
    ),
  ).toThrow("Repeated");
  expect(() =>
    invoiceAiProposal(
      invoiceAiResponse.parse({
        reply: "",
        draftLines: [{ ...draftLines[0], draftId: "foreign" }],
      }),
      form,
    ),
  ).toThrow("Unknown");
  expect(() =>
    invoiceAiResponse.parse({
      reply: "",
      draftLines: [{ ...draftLines[0], unitPrice: -1 }],
    }),
  ).toThrow();
  expect(() =>
    invoiceAiResponse.parse({ reply: "", draftLines: [{}] }),
  ).toThrow();
});
it("allows explicitly confirmed empty AI draft creation without permitting empty issued or normal saves", () => {
  const form = newForm("invoice");
  form.clientId = "c1";
  form.lines = [];
  expect(() => documentPayload(form, "invoice", "g1")).toThrow();
  expect(documentPayload(form, "invoice", "g1", true)).toMatchObject({
    status: "draft",
    blocks: [],
  });
});

it("accepts the invoice backend's nullable source excerpt for a priced Spanish proposal", () => {
  const form = newForm("invoice");
  form.clientId = "c1";
  const result = invoiceAiResponse.parse({
    reply: "Revisa las líneas propuestas antes de aplicarlas.",
    draftLines: [
      {
        position: 1,
        parseMethod: "openai-chat",
        draftId: null,
        description: "Mantenimiento de jardín y piscinas",
        quantity: 1,
        unit: null,
        unitLabel: null,
        unitPrice: 300,
        taxRate: 21,
        serviceDate: null,
        customGroup: null,
        conceptTitle: null,
        conceptItems: [],
        isCompositeConcept: false,
        needsPrice: false,
        sourceText: null,
        lineSubtotal: 300,
        lineTax: 63,
        lineTotal: 363,
      },
    ],
    invoiceNote: null,
    requiresSingleInvoice: false,
  });
  const next = invoiceAiProposal(result, form);
  expect(next).toHaveLength(1);
  expect(next[0]).toMatchObject({
    description: "Mantenimiento de jardín y piscinas",
    quantity: "1",
    price: "300",
    tax: "21",
  });
  expect(form.lines[0].description).toBe("");
  expect(() =>
    invoiceAiResponse.parse({
      ...result,
      draftLines: [{ ...result.draftLines[0], sourceText: { invalid: true } }],
    }),
  ).toThrow();
});

import {
  moveInvoiceMember,
  matchingInvoiceGroup,
  derivedInvoiceLines,
  stripDerivedGroups,
} from "../src/features/income/invoice-groups";
import { invoiceDraftAmounts } from "../src/features/income/invoice-draft-totals";
it("saves empty independent groups and keeps custom headers title-only", () => {
  const form = newForm("invoice");
  form.clientId = "c";
  form.lines = [
    createInvoiceGroup("date", "2026-10-19"),
    createInvoiceGroup("date", "2026-10-20"),
    createInvoiceGroup("custom", "Garden"),
  ];
  const payload = documentPayload(form, "invoice", "business");
  expect(payload.grouping).toEqual({ mode: "explicit" });
  expect(payload.blocks).toHaveLength(3);
  expect(form.lines[2].raw).not.toHaveProperty("groupValue");
  expect(matchingInvoiceGroup(form.lines, "date", "2026-10-19")?.key).toBe(
    form.lines[0].key,
  );
  expect(matchingInvoiceGroup(form.lines, "custom", " Garden ")?.key).toBe(
    form.lines[2].key,
  );
});
it("moves only membership, keeps ungrouped ordering, and never drops orphan data", () => {
  const { form, group, line } = fixture();
  const other = createInvoiceGroup("unit", "B30");
  const before = structuredClone(line);
  form.lines.push(other);
  const moved = moveInvoiceMember(
    form.lines,
    line.key,
    String(other.raw.blockId),
  );
  expect(moved.map((l) => l.key)).toEqual([group.key, other.key, line.key]);
  expect(moved[2]).toEqual({
    ...before,
    raw: { ...before.raw, parentGroupId: other.key },
  });
  expect(() => orderedInvoiceLines([line])).toThrow();
  expect(() => moveInvoiceMember(form.lines, group.key, other.key)).toThrow();
});
it("rejects nested arrays, nonzero levels, invalid parents and noncontiguous members", () => {
  const { group, line } = fixture();
  const other = createInvoiceGroup("unit", "B30");
  for (const blocks of [
    [group.raw, { ...line.raw, children: [] }],
    [group.raw, { ...line.raw, level: 1 }],
    [{ ...group.raw, items: [] }, line.raw],
    [group.raw, { ...other.raw, parentGroupId: group.key }],
    [group.raw, other.raw, line.raw],
    [group.raw, { ...line.raw, blockId: group.key }],
    [group.raw, { ...line.raw, parentGroupId: "missing" }],
    [{ ...createInvoiceGroup("custom", "Title").raw, groupValue: "wrong" }],
  ])
    expect(validInvoiceGroups(blocks, "explicit")).toBe(false);
  expect(validInvoiceGroups([group.raw, line.raw], "none")).toBe(false);
});
it("notes/checklists do not affect amounts and survive save and AI application", () => {
  const { form, group } = fixture();
  const original = invoiceDraftAmounts(form);
  const note = {
    ...newLine("invoice"),
    raw: {
      type: "note",
      blockId: "note",
      parentGroupId: group.key,
      text: "Keep",
      unitPrice: 9999,
    },
  };
  const list = {
    ...newLine("invoice"),
    raw: {
      type: "checklist",
      blockId: "list",
      parentGroupId: group.key,
      items: [{ text: "Done", checked: true }],
      qty: 9999,
    },
  };
  form.lines.push(note, list);
  expect(invoiceDraftAmounts(form)).toEqual(original);
  const payload = documentPayload(form, "invoice", "business");
  expect(payload.blocks).toHaveLength(4);
  const next = invoiceAiProposal(
    invoiceAiResponse.parse({
      reply: "",
      draftLines: invoiceAiDraftLines(form),
    }),
    form,
  );
  expect(next.slice(-2)).toEqual([note, list]);
});
it("preserves historical worker blocks and rejects automatic explicit conversion", () => {
  const worker = {
    type: "worker",
    name: "Historical",
    daysWorked: 2,
    unitPrice: 50,
    taxRate: 21,
    legacyExtra: "keep",
  };
  const doc = parseDocument(
    { _id: "old", groupId: "business", status: "draft", blocks: [worker] },
    "business",
  );
  const form = formFromDocument(doc, "invoice");
  form.linesDirty = true;
  expect(documentPayload(form, "invoice", "business").blocks).toEqual([
    { ...worker, blockId: form.lines[0].key },
  ]);
  expect(() =>
    documentPayload(
      { ...form, groupingMode: "explicit" },
      "invoice",
      "business",
    ),
  ).toThrow();
});
it("derived groups preserve ordered source data and keep empty groups out of the wire", () => {
  const a = newLine("invoice"),
    b = newLine("invoice");
  a.description = "A";
  b.description = "B";
  a.raw.serviceDate = "2026-10-19";
  b.raw.serviceDate = "2026-10-20";
  const pending = createInvoiceGroup("date", "2026-10-21");
  const visual = derivedInvoiceLines([a, b], "date", [pending]);
  expect(visual.filter((l) => l.raw.groupKind)).toHaveLength(3);
  expect(stripDerivedGroups(visual)).toEqual([a, b]);
  const form = {
    ...newForm("invoice"),
    clientId: "c",
    groupingMode: "date",
    lines: [a, b],
    pendingGroups: [pending],
  };
  expect(documentPayload(form, "invoice", "business")).toMatchObject({
    grouping: { mode: "date" },
    blocks: [{ type: "item" }, { type: "item" }],
  });
});
