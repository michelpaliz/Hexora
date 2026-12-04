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

import { documentAiHistory } from "../src/features/income/document-lines-ai-contracts";
import { documentAiErrorKey, reportDocumentAiError } from "../src/features/income/document-ai-errors";
import { ApiError } from "../src/services/api";
import { vi } from "vitest";
import { z } from "zod";

it('matches the live backend history contract while retaining full UI history', () => {
  const messages = Array.from({length:16}, (_,index)=>({role: index % 2 ? 'assistant' as const : 'user' as const,content:'x'.repeat(2100)}));
  const history=documentAiHistory(messages);
  expect(history).toHaveLength(12);
  expect(history.every(item=>typeof item.text==='string' && item.text.length<=2000 && !('content' in item))).toBe(true);
  expect(messages).toHaveLength(16); expect(messages[0].content).toHaveLength(2100);
});
it('accepts a clarification without manufacturing a valid document',()=>{
  const form={...newForm('invoice'),clientId:'c1'};
  const result=documentAiProposal({reply:'Which service and price?',draftLines:[],invoiceNote:null},form,'invoice');
  expect(result.lines).toEqual([]);
  expect(result.reply).toBe('Which service and price?');
  expect(()=>documentPayload(form,'invoice','g1')).toThrow();
});
it('accepts new backend line identifiers and nullable optional metadata without losing numeric validation',()=>{
  const form={...newForm('invoice'),clientId:'c1'};
  const line={draftId:'line-1',description:'Repair',quantity:1,unitPrice:50,taxRate:21,unit:null,unitLabel:null,sourceText:null,needsPrice:null};
  expect(documentAiProposal({reply:'Review',draftLines:[line]},form,'invoice').lines[0].price).toBe('50');
  for(const field of ['quantity','unitPrice','taxRate']) expect(()=>documentAiProposal({reply:'Review',draftLines:[{...line,[field]:null}]},form,'invoice')).toThrow();
  expect(()=>documentAiProposal({reply:'Review',draftLines:[line,line]},form,'invoice')).toThrow('Repeated reference');
});
it('distinguishes failure categories and logs only safe technical metadata',()=>{
  expect(documentAiErrorKey(new TypeError('secret input'))).toBe('invoiceAiConnection');
  expect(documentAiErrorKey(new Error(),true)).toBe('invoiceAiTimeout');
  expect(documentAiErrorKey(new ApiError(502,'secret provider response'))).toBe('invoiceAiGenerationFailed');
  expect(documentAiErrorKey(new SyntaxError('private body'))).toBe('invoiceAiResponseInvalid');
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  const parsed=z.object({draftLines:z.array(z.object({quantity:z.number()}))}).safeParse({draftLines:[{quantity:'private text'}]});
  if(!parsed.success) reportDocumentAiError(parsed.error,{kind:'invoice',operation:'generate'});
  reportDocumentAiError(new ApiError(502,'secret provider response'),{kind:'invoice',operation:'generate'});
  const output=JSON.stringify(log.mock.calls);
  expect(output).toContain('quantity');expect(output).toContain('invalid_type');expect(output).not.toContain('private');expect(output).not.toContain('secret');
  log.mockRestore();
});

it("rejects empty responses while allowing useful clarification", () => {
  for (const kind of ["invoice", "receipt", "quotation"] as const) {
    expect(() => documentAiProposal({reply:"  ",draftLines:[]}, newForm(kind), kind)).toThrow("Empty response");
  }
});
