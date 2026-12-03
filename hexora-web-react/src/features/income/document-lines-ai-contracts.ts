import { z } from "zod";
import { documentPayload, newLine, type DocumentForm, type DocumentKind } from "./document-contracts";
import { invoiceAiDraftLines, invoiceAiProposal, invoiceAiResponse } from "./invoice-ai-contracts";

const amount = z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/).transform(Number)]).pipe(z.number().finite().min(0).max(1e12));
const receiptResponse = z.object({ reply: z.string(), outOfScope: z.boolean().optional(), draftLines: z.array(z.object({
  description: z.string(), quantity: amount, unitPrice: amount, unit: z.string().nullish(), unitLabel: z.string().nullish(),
})).max(1000) });

/** All document chat endpoints use text, not the UI message's content property. */
export function documentAiHistory(messages: {role: "user" | "assistant"; content: string}[]) {
  return messages.slice(-12).map(({role, content}) => ({role, text: content.slice(0, 2000)}));
}

export function documentAiLines(form: DocumentForm, kind: DocumentKind) {
  // The initial empty input row is an editing affordance, not document content.
  const initialRow = form.lines.length === 1 ? form.lines[0] : undefined;
  if (!form.source && initialRow && !initialRow.description.trim() &&
      initialRow.quantity === "1" && initialRow.price === "0" &&
      initialRow.unit === "unit" && !initialRow.unitLabel &&
      initialRow.discount === "0" && initialRow.tax === (kind === "receipt" ? "0" : "21") &&
      Object.keys(initialRow.raw).every(key => ["type", "blockId"].includes(key))) return [];

  if (kind !== "receipt") return invoiceAiDraftLines(kind === "quotation" ? { ...form, lines: form.lines.filter(line => line.raw.isBillable !== false) } : form);
  return form.lines.map(line => ({ draftId: line.key, description: line.description, quantity: Number(line.quantity), unitPrice: Number(line.price), unit: line.unit, unitLabel: line.unitLabel || null }));
}

export function documentAiProposal(raw: unknown, form: DocumentForm, kind: DocumentKind) {
  if (kind !== "receipt") {
    const data = invoiceAiResponse.parse(raw);
    if (data.outOfScope || data.requiresSingleInvoice) throw new Error("blocked");
    if (!data.draftLines.length && !data.reply.trim()) throw new Error("Empty response");
    return { reply: data.reply, lines: data.draftLines.length ? invoiceAiProposal(data, form, kind) : [], notes: kind === "invoice" ? data.invoiceNote ?? form.notes : form.notes };
  }
  const data = receiptResponse.parse(raw);
  if (data.outOfScope) throw new Error("blocked");
  if (!data.draftLines.length && !data.reply.trim()) throw new Error("Empty response");
  const lines = data.draftLines.map(line => ({ ...newLine("receipt"), description: line.description, quantity: String(line.quantity), price: String(line.unitPrice), unit: line.unit || "unit", unitLabel: line.unitLabel || "", numericDirty: true }));
  if (lines.length) documentPayload({ ...form, lines, linesDirty: true, reason: form.reason || "Proposal validation" }, kind, "validation");
  return { reply: data.reply, lines, notes: form.notes };
}

export function documentAiPreview(form: DocumentForm, kind: DocumentKind) {
  const payload = documentPayload({ ...form, linesDirty: true, reason: form.reason || "Preview validation" }, kind, "preview");
  return kind === "receipt" ? { draftLines: payload.lines } : { blocks: payload.blocks, notes: form.notes, ...(form.source?.advancePercent != null ? { advancePercent: form.source.advancePercent } : {}) };
}
