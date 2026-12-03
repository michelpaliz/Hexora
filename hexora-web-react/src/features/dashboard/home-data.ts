import { z } from "zod";
import Decimal from "decimal.js";
import { localDate } from "@/features/calendar/contracts";
const amount = z
  .union([z.number().finite(), z.string().regex(/^-?\d+(?:[.,]\d+)?$/)])
  .transform((v) => Number(String(v).replace(",", ".")));
export function monthPeriod(now: Date) {
  return {
    from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: localDate(new Date(now.getFullYear(), now.getMonth() + 1, 1)),
  };
}
export function parseHomeTotal(raw: unknown) {
  return z.object({ total: amount }).parse(raw).total;
}
export function parseHomeFinance(raw: unknown, groupId: string) {
  const result = z.object({
    groupId: z.string(),
    count: z.number().int().nonnegative(),
    subtotal: amount,
    taxTotal: amount,
    total: amount,
    mismatchCount: z.number().int().nonnegative(),
  }).parse(raw);
  if (result.groupId !== groupId) throw new Error("Business mismatch");
  return result;
}
export const recentInvoiceSchema = z.object({
  status: z.string().nullish(),
  _id: z.string().optional(),
  id: z.string().optional(),
  groupId: z.string(),
  invoiceNumber: z.string().nullish(),
  clientName: z.string().nullish(),
  issueDate: z.string().nullish(),
});
export function recentInvoices(raw: unknown, groupId: string) {
  const rows = z.array(recentInvoiceSchema).parse(raw);
  if (rows.some((r) => r.groupId !== groupId))
    throw new Error("Business mismatch");
  return rows
    .sort((a, b) => safeTime(b.issueDate) - safeTime(a.issueDate))
    .slice(0, 4);
}
export function safeTime(v?: string | null) {
  return v && Number.isFinite(Date.parse(v)) ? Date.parse(v) : 0;
}
const documentSchema = z
  .object({
    _id: z.string().optional(),
    id: z.string().optional(),
    groupId: z.string(),
    title: z.string().nullish(),
    fileName: z.string(),
    category: z.string().optional(),
    createdAt: z.string().nullish(),
  })
  .refine((d) => !!(d.id || d._id));
export function parseHomeDocuments(raw: unknown, groupId: string, limit = 3) {
  const list = z
    .union([
      z.array(documentSchema),
      z.object({ items: z.array(documentSchema) }).transform((v) => v.items),
      z
        .object({ documents: z.array(documentSchema) })
        .transform((v) => v.documents),
    ])
    .parse(raw);
  if (list.some((d) => d.groupId !== groupId))
    throw new Error("Business mismatch");
  return list
    .sort((a, b) => safeTime(b.createdAt) - safeTime(a.createdAt))
    .slice(0, limit);
}
export const homeNewsSchema = z.object({
  announcements: z.array(
    z.object({
      _id: z.string().optional(),
      id: z.string().optional(),
      title: z.string(),
      description: z.string(),
      content: z.string().nullish(),
      category: z.string().nullish(),
      publishedAt: z.string().nullish(),
      imageUrl: z.string().nullish(),
      videoUrl: z.string().nullish(),
      isRead: z.boolean().optional(),
    }),
  ),
  pagination: z
    .object({
      page: z.number().int().positive(),
      pages: z.number().int().nonnegative(),
    })
    .partial()
    .optional(),
});
export type HomeAnnouncement = z.infer<
  typeof homeNewsSchema
>["announcements"][number];

/**
 * Visual announcement categories. Only exact backend values are mapped;
 * missing or unknown categories stay unlabelled rather than being inferred.
 * `maintenance` is the backend's service-notice category ("Aviso").
 */
export type NewsCategory =
  | "feature"
  | "improvement"
  | "fix"
  | "security"
  | "notice"
  | "general";
const newsCategoryValues: Record<string, NewsCategory> = {
  feature: "feature",
  improvement: "improvement",
  bug_fix: "fix",
  security: "security",
  maintenance: "notice",
  general: "general",
};
export function newsCategory(value?: string | null): NewsCategory | null {
  return (
    (value && Object.hasOwn(newsCategoryValues, value)
      ? newsCategoryValues[value]
      : null) ?? null
  );
}
/** Server-side category filters the existing announcements API accepts. */
export const newsCategoryFilters = [
  "feature",
  "improvement",
  "bug_fix",
  "maintenance",
] as const;
/** Only HTTPS media is displayed or linked from announcement details. */
export function safeHttpsUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
export function newsHasNextPage(
  data: {
    announcements: unknown[];
    pagination?: { page?: number; pages?: number };
  },
  page: number,
  limit: number,
) {
  const pages = data.pagination?.pages;
  return typeof pages === "number"
    ? page < pages
    : data.announcements.length >= limit;
}
const yearSchema = z.object({
  year: z.number().int(),
  income: amount,
  expense: amount,
  net: amount,
  count: z.number().int().nonnegative(),
});
export function parseHomeBank(raw: unknown, batchId: string) {
  const result = z
    .object({ batchId: z.string(), years: z.array(yearSchema) })
    .parse(raw);
  if (result.batchId !== batchId) throw new Error("Batch mismatch");
  return result.years;
}
export function combineBankYears(batches: ReturnType<typeof parseHomeBank>[]) {
  const years = new Map<
    number,
    {
      year: number;
      income: Decimal;
      expense: Decimal;
      net: Decimal;
      count: number;
    }
  >();
  for (const rows of batches)
    for (const row of rows) {
      const v = years.get(row.year) || {
        year: row.year,
        income: new Decimal(0),
        expense: new Decimal(0),
        net: new Decimal(0),
        count: 0,
      };
      v.income = v.income.plus(row.income);
      v.expense = v.expense.plus(row.expense);
      v.net = v.net.plus(row.net);
      v.count += row.count;
      years.set(row.year, v);
    }
  return [...years.values()]
    .sort((a, b) => a.year - b.year)
    .map((v) => ({
      ...v,
      income: v.income.toNumber(),
      expense: v.expense.toNumber(),
      net: v.net.toNumber(),
    }));
}
