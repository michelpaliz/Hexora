import { z } from "zod";
import { premiumAccess } from "@/features/premium/contracts";
export type BankFilters = {
  search: string;
  from: string;
  to: string;
  type: string;
  page: number;
  view: string;
  analyticsBatch?: string;
  analyticsYear?: string;
  analyticsMonth?: string;
  analyticsReport?: string;
  analyticsTop?: string;
};
export const initialBankFilters = (): BankFilters => ({
  search: "",
  from: "",
  to: "",
  type: "all",
  page: 1,
  view: "transactions",
});
export function canUseBank(
  groupId: string,
  flags: { premiumBanking?: boolean } | null | undefined,
  role: string,
) {
  return (
    ["owner", "admin", "co-admin"].includes(role) &&
    premiumAccess(groupId, flags, "banking") === "enabled"
  );
}
export const entry = z.object({
  _id: z.string().min(1),
  groupId: z.string().min(1),
  date: z.string().nullish(),
  valueDate: z.string().nullish(),
  description: z.string().nullish(),
  details: z.string().nullish(),
  notes: z.string().nullish(),
  amount: z.number().finite().nullish(),
  balance: z.number().finite().nullish(),
  clientName: z.string().nullish(),
  providerName: z.string().nullish(),
  counterpartyName: z.string().nullish(),
  invoice: z.unknown().optional(),
  invoiceId: z.string().nullish(),
  invoice_id: z.string().nullish(),
  invoiceIds: z.array(z.string().min(1)).nullish(),
  expenseDocumentId: z.string().nullish(),
  expense_document_id: z.string().nullish(),
  expenseId: z.string().nullish(),
  expense_id: z.string().nullish(),
  expenseDocumentIds: z.array(z.string().min(1)).nullish(),
  invoiceNumber: z.string().nullish(),
  invoiceNumbers: z.array(z.string()).nullish(),
  expenseDocumentNumber: z.string().nullish(),
  expenseDocumentNumbers: z.array(z.string()).nullish(),
});
export function parseBankEntries(
  value: unknown,
  groupId: string,
  page: number,
) {
  const data = z
    .object({
      items: z.array(entry),
      page: z.number().int().positive(),
      size: z.literal(50),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().positive(),
    })
    .parse(value);
  if (
    data.page !== page ||
    data.items.length > 50 ||
    data.items.length > data.total ||
    data.totalPages !== Math.max(1, Math.ceil(data.total / 50))
  )
    throw new Error("Invalid banking pagination");
  if (data.items.some((row) => row.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return data;
}
export function bankParams(groupId: string, filters: BankFilters) {
  const params = new URLSearchParams({
    groupId,
    page: String(filters.page),
    size: "50",
    amountType: filters.type,
    sort: "date_desc",
  });
  if (filters.search.trim())
    params.set("descriptionSearch", filters.search.trim());
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) {
    const next = new Date(`${filters.to}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    params.set("date_to", next.toISOString().slice(0, 10));
  }
  return params;
}
export function parseBankImports(value: unknown, groupId: string) {
  const data = z
    .object({
      count: z.number().int().nonnegative(),
      batches: z.array(
        z.object({
          _id: z.string().min(1),
          groupId: z.string(),
          filename: z.string().nullish(),
          originalName: z.string().nullish(),
          uploadedAt: z.string().nullish(),
          entryCount: z.number().int().nonnegative(),
        }),
      ),
    })
    .parse(value);
  if (
    data.count !== data.batches.length ||
    data.batches.some((row) => row.groupId !== groupId)
  )
    throw new Error("Invalid banking imports scope");
  return data;
}

export type BankEntry = z.infer<typeof entry>;
export function linkedIds(row: BankEntry) {
  const normalize = (ids: (string | null | undefined)[]) => [...new Set(ids.map(id => id?.trim()).filter((id): id is string => !!id))];
  const invoices = normalize([...(row.invoiceIds ?? []), row.invoiceId, row.invoice_id]);
  if ((row.amount ?? 0) >= 0) return invoices;
  const expenses = normalize([...(row.expenseDocumentIds ?? []), row.expenseDocumentId, row.expense_document_id, row.expenseId, row.expense_id]);
  // Flutter also supports legacy negative entries stored with invoice IDs.
  return expenses.length ? expenses : invoices;
}
export function parseLinkInvoices(value: unknown, groupId: string) {
  const data = z
    .object({
      ok: z.literal(true),
      query: z.object({ groupId: z.string() }),
      invoices: z.array(
        z.object({
          id: z.string().min(1),
          invoiceNumber: z.string(),
          clientName: z.string(),
          total: z.number().finite(),
          currency: z.string(),
          isLinked: z.boolean(),
        }),
      ),
    })
    .parse(value);
  if (data.query.groupId !== groupId)
    throw new Error("Business scope mismatch");
  return data.invoices;
}
export function parseBankChats(value: unknown) {
  const data = z
    .object({
      capabilities: z
        .object({ canShareBankTransactions: z.boolean().optional() })
        .optional(),
      conversations: z.array(
        z.object({
          id: z.string().min(1),
          title: z.string(),
          type: z.string(),
          canShareBankTransaction: z.boolean().optional(),
        }),
      ),
    })
    .parse(value);
  return data.capabilities?.canShareBankTransactions === true
    ? data.conversations.filter(
        (c) => c.type === "team" && c.canShareBankTransaction === true,
      )
    : [];
}
export function maskBankAccounts(value: string) {
  return value.replace(/\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]){11,30}\b/gi, "[••••]");
}
