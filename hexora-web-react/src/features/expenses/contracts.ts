import { z } from "zod";
const money = z
  .union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/)])
  .nullish();
export const expenseSchema = z
  .object({
    _id: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    statementEntryId: z.string().nullish(),
    vendorName: z.string().min(1),
    vendorTaxId: z.string().nullish(),
    invoiceNumber: z.string().nullish(),
    issueDate: z.string().nullish(),
    dueDate: z.string().nullish(),
    subtotal: money,
    total: money,
    taxTotal: money,
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullish(),
    category: z.string().nullish(),
    description: z.string().nullish(),
    notes: z.string().nullish(),
    fileName: z.string().nullish(),
  })
  .refine((v) => !!(v._id || v.id))
  .transform((v) => ({ ...v, id: v._id || v.id! }));
export function parseExpenses(value: unknown, groupId: string, page: number) {
  const data = z
    .object({
      page: z.number().int().positive(),
      size: z.number().int().positive().max(200),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
      expenses: z.array(expenseSchema),
    })
    .parse(value);
  if (
    data.page !== page ||
    data.size !== 50 ||
    data.expenses.length > data.size ||
    data.totalPages !== Math.ceil(data.total / data.size) ||
    data.expenses.length > data.total
  )
    throw new Error("Invalid expense pagination");
  if (data.expenses.some((row) => row.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return data;
}
export function expenseParams(
  groupId: string,
  filters: { search: string; from: string; to: string; page: number },
) {
  const params = new URLSearchParams({
    groupId,
    page: String(filters.page),
    size: "50",
  });
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.from) params.set("from", filters.from);
  // Backend upper bound is exclusive; include the entire selected calendar day.
  if (filters.to) {
    const next = new Date(`${filters.to}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    params.set("to", next.toISOString().slice(0, 10));
  }
  return params;
}
