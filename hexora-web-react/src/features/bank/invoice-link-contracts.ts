import { z } from "zod";
import { api } from "@/services/api";
import { linkedIds, type BankEntry } from "./contracts";
const suggestion = z
  .object({
    invoiceId: z.string().optional(),
    targetInvoiceId: z.string().optional(),
    id: z.string().optional(),
    entryId: z.string().optional(),
    statementEntryId: z.string().optional(),
    paymentEntryId: z.string().optional(),
    concept: z.string().nullish(),
    entryConcept: z.string().nullish(),
    description: z.string().nullish(),
    entryDate: z.string().nullish(),
    amountFormatted: z.string().nullish(),
    reason: z.string().nullish(),
  })
  .transform((v) => ({
    ...v,
    invoiceId: v.invoiceId || v.targetInvoiceId || v.id || "",
    entryId: v.entryId || v.statementEntryId || v.paymentEntryId || "",
  }));
export function parseInvoiceLinkSuggestions(raw: unknown) {
  return z
    .union([
      z.array(suggestion),
      z
        .object({ suggestions: z.array(suggestion) })
        .transform((v) => v.suggestions),
      z.object({ rows: z.array(suggestion) }).transform((v) => v.rows),
      z.object({ items: z.array(suggestion) }).transform((v) => v.items),
    ])
    .parse(raw)
    .filter((v) => v.invoiceId && v.entryId);
}
export function availableInvoiceIncome(row: BankEntry) {
  return (
    (row.amount ?? 0) > 0 &&
    linkedIds(row).length === 0 &&
    !row.invoice &&
    !row.expenseDocumentId &&
    !row.expense_document_id &&
    !row.expenseId &&
    !row.expense_id &&
    !row.expenseDocumentIds?.length
  );
}
/** Shared existing reconciliation write: the server owns all payment calculations. */
export async function linkBankInvoices(
  groupId: string,
  entryId: string,
  invoiceIds: string[],
  signal?: AbortSignal,
) {
  const result = z
    .object({ ok: z.literal(true), entryId: z.string() })
    .parse(
      await api.request(
        `/statements/entries/${encodeURIComponent(entryId)}/invoice`,
        { method: "POST", body: { groupId, invoiceIds }, signal },
      ),
    );
  if (result.entryId !== entryId) throw new Error("Entry scope mismatch");
}
