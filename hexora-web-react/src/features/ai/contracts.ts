import { z } from "zod";

export const tableSchema = z.object({
  columns: z.array(z.object({ key: z.string(), label: z.string(), align: z.string().optional() })),
  rows: z.array(z.record(z.string(), z.unknown())),
  totalAvailable: z.number().optional(), hasMore: z.boolean().optional(),
  summary: z.object({ label: z.string(), amountFormatted: z.string().optional() }).optional(),
});
export const replySchema = z.object({
  message: z.string().min(1),
  menu: z.object({ title: z.string(), backAction: z.string().nullable().optional(), options: z.array(z.object({ label: z.string(), action: z.string() })) }).nullable().optional(),
  table: tableSchema.nullable().optional(),
  tableQuery: z.record(z.string(), z.unknown()).nullable().optional(),
}).passthrough();
export type Reply = z.infer<typeof replySchema>;
export const resultSchema = z.object({ table: tableSchema, pagination: z.object({ page: z.number(), totalPages: z.number(), totalRows: z.number() }), truncated: z.boolean().optional() });
// Never execute arbitrary model-provided URLs, bodies or mutation actions.
export function tableRequest(query: Reply["tableQuery"], groupId: string, page: number, from = "", to = "") {
  const endpoint = String(query?.endpoint ?? "").replace(/^\/api\//, "/");
  if (!["/insights/chat/table/bank-movements", "/insights/chat/table/invoices"].includes(endpoint) || (query?.method && query.method !== "POST")) return null;
  const body: Record<string, unknown> = { groupId, page, pageSize: 10 };
  for (const key of ["kind", "status", "contextDays", "contextDateFrom", "contextDateTo"]) if (query?.[key] != null) body[key] = query[key];
  if (from && to) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new Error("Invalid date range");
    body.filterDateFrom = from;
    body.filterDateTo = new Date(Date.parse(to + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
  }
  return { endpoint, body };
}
