import { z } from "zod";
import {
  newLine,
  documentPayload,
  type DocumentForm,
  type EditorLine,
  type DocumentKind,
} from "./document-contracts";
const numeric = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .transform(Number),
  ])
  .pipe(z.number().finite().min(0).max(1e12));
const aiLine = z.object({
  draftId: z.string().nullish(),
  description: z.string(),
  quantity: numeric,
  unit: z.string().nullish(),
  unitLabel: z.string().nullish(),
  unitPrice: numeric,
  taxRate: numeric.refine((n) => n <= 100),
  conceptTitle: z.string().nullish(),
  conceptItems: z.array(z.string()).nullish(),
  serviceDate: z.string().nullish(),
  isCompositeConcept: z.boolean().nullish(),
  needsPrice: z.boolean().nullish(),
  customGroup: z.string().nullish(),
  // The invoice normalizer returns null when no source excerpt is supplied.
  sourceText: z.string().nullish(),
  priceReference: z.record(z.string(), z.unknown()).nullish(),
});
export const invoiceAiResponse = z.object({
  reply: z.string(),
  draftLines: z.array(aiLine),
  invoiceNote: z.string().nullish(),
  outOfScope: z.boolean().optional(),
  requiresSingleInvoice: z.boolean().optional(),
});
export const invoiceAiBaseline = (form: DocumentForm) =>
  JSON.stringify([
    form.lines,
    form.notes,
    form.clientId,
    form.currency,
    form.issueDate,
    form.groupingMode,
  ]);
export function invoiceAiDraftLines(form: DocumentForm) {
  return form.lines
    .filter((l) => l.raw.type === "item")
    .map((l, index) => ({
      ...l.raw,
      draftId: l.key,
      position: index + 1,
      description: l.description,
      quantity: Number(l.quantity),
      unit: l.unit,
      unitLabel: l.unitLabel || l.unit,
      unitPrice: Number(l.price),
      taxRate: Number(l.tax),
      sourceText: "",
    }));
}
export function invoiceAiProposal(
  data: z.infer<typeof invoiceAiResponse>,
  form: DocumentForm,
  kind: DocumentKind = "invoice",
): EditorLine[] {
  const originals = new Map(
    form.lines.filter((l) => l.raw.type === "item" && (kind !== "quotation" || l.raw.isBillable !== false)).map((l) => [l.key, l]),
  );
  const hasExistingContent = [...originals.values()].some(line => line.description.trim() || line.raw.parentGroupId != null || line.raw.conceptTitle);
  const seen = new Set<string>();
  const replacements = data.draftLines.map((raw) => {
    if (raw.draftId && seen.has(raw.draftId))
      throw new Error("Repeated reference");
    if (raw.draftId) seen.add(raw.draftId);
    // Preserve supplied identities. The document service allocates line-N for new rows;
    // a first proposal can also introduce its own IDs. Never reinterpret an unknown
    // existing reference when editing content or grouped items.
    if (
      raw.draftId &&
      !originals.has(raw.draftId) &&
      !raw.draftId.startsWith("new-") &&
      !/^line-\d+$/.test(raw.draftId) &&
      (hasExistingContent || raw.draftId.startsWith("existing-"))
    )
      throw new Error("Unknown reference");
    const prior = raw.draftId ? originals.get(raw.draftId) : undefined;
    const base = prior || newLine(kind);
    return {
      ...base,
      description: raw.description,
      quantity: String(raw.quantity),
      unit: raw.unit || "unit",
      unitLabel: raw.unitLabel || "",
      price: String(raw.unitPrice),
      tax: String(raw.taxRate),
      numericDirty: true,
      raw: {
        ...base.raw,
        needsPrice: raw.needsPrice === true,
        customGroup: raw.customGroup ?? base.raw.customGroup ?? null,
        conceptTitle: raw.conceptTitle ?? null,
        conceptItems: raw.conceptItems ?? [],
        serviceDate: raw.serviceDate ?? null,
        serviceDateCleared: !raw.serviceDate,
        isCompositeConcept: raw.isCompositeConcept ?? false,
        ...(raw.priceReference ? { priceReference: raw.priceReference } : {}),
      },
    };
  });
  const byKey = new Map(replacements.map((l) => [l.key, l]));
  const next = form.lines.flatMap((line) => {
    if (line.raw.type !== "item" || (kind === "quotation" && line.raw.isBillable === false)) return [line];
    const replacement = byKey.get(line.key);
    byKey.delete(line.key);
    return replacement ? [replacement] : [];
  });
  next.push(...byKey.values());
  documentPayload(
    {
      ...form,
      lines: next,
      linesDirty: true,
      notes: data.invoiceNote ?? form.notes,
      // Proposal validation is not a write. The real reason remains required by Save.
      reason: form.reason || "AI proposal validation",
    },
    kind,
    "validation",
  );
  return next;
}
