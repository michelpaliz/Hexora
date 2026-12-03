import { describe, expect, it } from "vitest";
import { documentAiLines, documentAiProposal, documentAiPreview } from "../src/features/income/document-lines-ai-contracts";
import { newForm, newLine, documentPayload } from "../src/features/income/document-contracts";
import { invoiceJson, applyInvoiceJson } from "../src/features/income/invoice-json";

describe("shared document modes retain their document contract", () => {
  it("quotation AI preserves non-billable items outside the proposal", () => {
    const line = newLine("quotation");
    const context = { ...line, description: "Context only", raw: { ...line.raw, isBillable: false } };
    const form = { ...newForm("quotation"), clientId: "client1", lines: [context] };
    expect(documentAiLines(form, "quotation")).toEqual([]);
    const proposal = documentAiProposal({ reply: "Review", draftLines: [{ description: "Repair", quantity: 1, unitPrice: 40, taxRate: 21 }] }, form, "quotation");
    expect(proposal.lines[0]).toEqual(context);
    expect(proposal.lines).toHaveLength(2);
  });
  for (const kind of ["receipt", "quotation"] as const) {
    const form = { ...newForm(kind), clientId: "client1", lines: [] };
    it(`${kind} prepares an explicit empty draft but normal save requires lines`, () => {
      expect(() => documentPayload(form, kind, "group1")).toThrow();
      expect(documentPayload(form, kind, "group1", true)).toMatchObject({ status: "draft", clientId: "client1" });
    });
    it(`${kind} applies valid AI lines locally and round trips JSON`, () => {
      const proposal = documentAiProposal({ reply: "Review this", draftLines: [{ description: "Repair", quantity: 2, unitPrice: 40, taxRate: 21, unit: "unit" }] }, form, kind);
      const next = { ...form, lines: proposal.lines, linesDirty: true };
      expect(applyInvoiceJson(invoiceJson(next, "group1", kind), next, "group1", kind)[0].description).toBe("Repair");
      if (kind === "receipt") {
        expect(proposal.lines[0].tax).toBe("0");
        expect(documentAiLines(next, kind)[0]).not.toHaveProperty("taxRate");
        expect(documentAiPreview(next, kind)).toMatchObject({ draftLines: [{ quantity: 2, unitPrice: 40 }] });
        expect(documentAiPreview(next, kind)).not.toHaveProperty("blocks");
      } else {
        expect(documentAiPreview(next, kind)).toMatchObject({ blocks: [{ type: "item", taxRate: 21 }] });
      }
    });
    it(`${kind} rejects invalid or blocked proposals`, () => {
      expect(() => documentAiProposal({ reply: "No", outOfScope: true, draftLines: [] }, form, kind)).toThrow("blocked");
      expect(() => documentAiProposal({ reply: "Invalid", draftLines: [{ description: "Repair", quantity: -1, unitPrice: 40, taxRate: 21 }] }, form, kind)).toThrow();
    });
  }
});
