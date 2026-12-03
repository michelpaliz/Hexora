import { z } from "zod";
import { invoiceSchema } from "@/services/contracts";
const text = z.string().nullish();
export const deliveryFields = z.object({
  updatedAt: text,
  clientId: z.string().nullish(),
  deliveryStatus: text,
  deliveryError: text,
  documentLanguage: text,
});
export function parseSendingInvoices(value: unknown, groupId: string) {
  return z
    .array(z.unknown())
    .parse(value)
    .map((raw) => {
      const invoice = invoiceSchema.parse(raw);
      if (invoice.groupId !== groupId) throw new Error("Business mismatch");
      return { ...invoice, ...deliveryFields.parse(raw) };
    });
}
export type SendingInvoice = ReturnType<typeof parseSendingInvoices>[number];
export const sent = (row: SendingInvoice) =>
  ["sent", "delivered", "confirmed_delivered"].includes(
    row.deliveryStatus || "",
  );
export const inProgress = (row: SendingInvoice) =>
  ["sending", "queued", "in_progress", "processing"].includes(
    row.deliveryStatus || "",
  );
export const sendKey = (rows: SendingInvoice[]) =>
  rows
    .map((row) => row.id)
    .sort()
    .join(",");
export const recipientSchema = z
  .object({
    _id: z.string().optional(),
    id: z.string().optional(),
    groupId: z.string(),
    name: z.string(),
    email: text,
    isActive: z.boolean().optional(),
    billing: z.object({ email: text }).nullish(),
    contact: z.object({ email: text }).nullish(),
  })
  .refine((row) => !!(row._id || row.id))
  .transform((row) => ({ ...row, id: row._id || row.id! }));
export function recipientEmail(row?: z.infer<typeof recipientSchema>) {
  const billing = row?.billing?.email?.trim() || "",
    contact = row?.contact?.email?.trim() || row?.email?.trim() || "";
  return z.email().safeParse(billing).success
    ? billing
    : z.email().safeParse(contact).success
      ? contact
      : billing || contact;
}
export const recommendationsSchema = z.object({
  items: z.array(
    z.object({
      key: z.string(),
      template: z
        .object({
          id: z.string().optional(),
          _id: z.string().optional(),
          subject: text,
          text,
          html: text,
          name: text,
        })
        .nullish(),
    }),
  ),
});
export function renderMail(value: string, vars: Record<string, string>) {
  return value.replace(
    /{{\s*([A-Za-z0-9_]+)\s*}}/g,
    (original, key: string) => vars[key] ?? original,
  );
}
export function sendOutcome(value: unknown): "sent" | "uncertain" {
  const result = z
    .object({
      ok: z.boolean().optional(),
      reused: z.boolean().optional(),
      inProgress: z.boolean().optional(),
    })
    .parse(value);
  return result.ok === true && !result.reused && !result.inProgress
    ? "sent"
    : "uncertain";
}
