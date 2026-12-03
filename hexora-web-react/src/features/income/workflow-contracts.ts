import { z } from "zod";
const text = z.string().nullish();
export const recordSchema = z.looseObject({
  _id: z.string().min(1).optional(), id: z.string().min(1).optional(),
  groupId: z.string().min(1), status: z.string().optional(),
}).refine(v => !!(v._id || v.id)).transform(v => ({ ...v, id: v._id || v.id! }));
export function scopedRecord(value: unknown, groupId: string) {
  const record = recordSchema.parse(value);
  if (record.groupId !== groupId) throw new Error("Business mismatch");
  return record;
}
export const seriesSchema = z.object({
  _id: z.string().min(1).optional(), id: z.string().min(1).optional(), groupId: z.string(),
  status: z.string(), name: text, clientId: z.union([z.string(), z.object({ _id: z.string(), name: text })]).nullish(),
  nextRunAt: text, startDate: text, frequency: text,
}).refine(v => !!(v._id || v.id)).transform(v => ({ ...v, id: v._id || v.id! }));
export function parseSeries(value: unknown, groupId: string) {
  const array = z.union([z.array(seriesSchema), z.object({ series: z.array(seriesSchema) }).transform(v => v.series),
    z.object({ items: z.array(seriesSchema) }).transform(v => v.items)]).parse(value);
  if (array.some(v => v.groupId !== groupId)) throw new Error("Business mismatch");
  return array;
}
export const statsSchema = z.object({
  clientId: z.string(), clientName: z.string(),
  months: z.array(z.object({ month: z.string(), issuedCount: z.number().int(), issuedTotal: z.number().finite(),
    draftCount: z.number().int(), draftTotal: z.number().finite(), voidCount: z.number().int(), voidTotal: z.number().finite() })),
});
export { clientCreatePayload as createClientPayload } from "@/features/clients/create-contracts";
export function createServicePayload(groupId: string, values: Record<string, string>) {
  const v = z.object({ name: z.string().trim().min(1), minutes: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive()) }).parse(values);
  return { groupId, name: v.name, isActive: true, defaultMinutes: v.minutes };
}
export function mailPayload(groupId: string, invoiceId: string, values: Record<string, string>, locale: string) {
  const v = z.object({ to: z.email(), subject: z.string().trim().min(1), body: z.string().trim().min(1) }).parse(values);
  return { groupId, to: [v.to], subject: v.subject, text: v.body, invoiceIds: [invoiceId],
    attachInvoicePdf: true, includeInvoiceLinks: false, applyDefaultFooter: true, locale };
}
