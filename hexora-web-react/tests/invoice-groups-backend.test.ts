import { it, expect } from "vitest";
import { createRequire } from "node:module";
import {
  newForm,
  newLine,
  documentPayload,
} from "../src/features/income/document-contracts";
import {
  createInvoiceGroup,
  inheritGroup,
} from "../src/features/income/invoice-groups";
// Optional read-only compatibility check against a locally audited backend checkout.
const root = process.env.HEXORA_BACKEND_CHECKOUT;
it.skipIf(!root)(
  "frontend payload passes backend validation and PDF mapping for every layout",
  () => {
    const require = createRequire(import.meta.url);
    const { validateExplicitGroups } = require(
      `${root}/services/invoice/invoiceExplicitGroups.js`,
    );
    const { validateBlocks, computeTotalsFromBlocks } = require(
      `${root}/controllers/utils/blockValidation.js`,
    );
    // The mapper only uses the language normalizer. Stub its two unused database
    // model imports so this compatibility test cannot open a database connection.
    const modelIds = [
      require.resolve(`${root}/models/group`),
      require.resolve(`${root}/models/accounting/invoice`),
    ];
    const originals = modelIds.map((id) => require.cache[id]);
    for (const id of modelIds) {
      const mod = new (require("node:module"))(id);
      mod.exports = new Proxy(
        {},
        {
          get() {
            throw new Error("Database access forbidden in mapper fixture");
          },
        },
      );
      require.cache[id] = mod;
    }
    let mapPdf: ReturnType<typeof require>;
    try {
      mapPdf = require(`${root}/services/invoice/invoicePdf.mapper.js`);
    } finally {
      modelIds.forEach((id, i) => {
        if (originals[i]) require.cache[id] = originals[i];
        else delete require.cache[id];
      });
    }
    const form = newForm("invoice");
    form.clientId = "client";
    const a = createInvoiceGroup("date", "2026-10-19"),
      b = createInvoiceGroup("unit", "B30");
    const item = {
      ...inheritGroup(newLine("invoice"), a),
      description: "Work",
      quantity: "2",
      price: "60",
      discount: "10",
    };
    const note = {
      ...newLine("invoice"),
      raw: {
        type: "note",
        blockId: "note",
        parentGroupId: a.key,
        text: "Informational",
      },
    };
    const checklist = {
      ...newLine("invoice"),
      raw: {
        type: "checklist",
        blockId: "checklist",
        parentGroupId: a.key,
        items: [{ text: "Done", checked: true }],
      },
    };
    form.lines = [a, item, note, checklist, b];
    const payload = documentPayload(form, "invoice", "business");
    expect(() =>
      validateExplicitGroups(payload.blocks, payload.grouping),
    ).not.toThrow();
    const normalized = validateBlocks(payload.blocks, {
      requireBillable: false,
    });
    const computed = computeTotalsFromBlocks(normalized);
    for (const language of ["en", "es"])
      for (const layoutStyle of ["classic", "modern", "compact"]) {
        const pdf = mapPdf(
          {
            ...payload,
            blocks: computed.blocks,
            currency: "EUR",
            documentLanguage: language,
            appearanceSnapshot: { templateVersion: 8, layoutStyle },
          },
          [],
        );
        expect(pdf.blocks.map((r: { blockId: string }) => r.blockId)).toEqual(
          form.lines.map((l) => l.raw.blockId),
        );
        expect(pdf.blocks[0].type).toBe("section");
        expect(pdf.blocks[1].hideGroupedServiceDate).toBe(true);
        expect(pdf.blocks[2].type).toBe("note");
        expect(pdf.blocks[3].type).toBe("checklist");
        expect(pdf.invoice.totals.subtotal).toBe(108);
      }
    const empty = documentPayload(
      { ...form, lines: [a, b] },
      "invoice",
      "business",
    );
    expect(() =>
      validateExplicitGroups(empty.blocks, empty.grouping),
    ).not.toThrow();
    expect(() =>
      validateBlocks(empty.blocks, { requireBillable: false }),
    ).not.toThrow();
  },
);
