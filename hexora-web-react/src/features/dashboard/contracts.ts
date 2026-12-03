import { z } from "zod";
const text = z.string().nullish();
export const billingSchema = z.object({
  groupId: z.string(),
  legalName: text,
  taxId: text,
  addressStreet: text,
  addressCity: text,
  addressProvince: text,
  addressPostalCode: text,
  addressCountry: text,
  website: text,
  email: text,
  logoUrl: text,
  logoPreviewUrl: text,
  addressExtra: text,
  iban: text,
  currency: text,
  vatRate: z.number().finite().nullish(),
  language: text,
  invoiceAccentColor: text,
  invoiceLayout: text,
  documentFontFamily: text,
  documentFontScale: z.number().finite().nullish(),
  isComplete: z.boolean().nullish(),
});
export function parseBilling(value: unknown, groupId: string) {
  if (value === null) return null;
  const data = billingSchema.parse(value);
  if (data.groupId !== groupId) throw new Error("Business scope mismatch");
  return data;
}
export function setupComplete(
  profile: z.infer<typeof billingSchema> | null | undefined,
) {
  return (
    !!profile &&
    profile.isComplete !== false &&
    [
      profile.legalName,
      profile.taxId,
      profile.addressStreet,
      profile.addressCity,
      profile.addressProvince,
      profile.addressPostalCode,
      profile.addressCountry,
      profile.logoUrl,
    ].every((value) => !!value?.trim())
  );
}
export function invoiceCounts(value: unknown, groupId: string) {
  const rows = z
    .array(
      z.object({
        groupId: z.string(),
        paymentStatus: text,
        paidAmount: z
          .union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/)])
          .nullish(),
      }),
    )
    .parse(value);
  if (rows.some((row) => row.groupId !== groupId))
    throw new Error("Business scope mismatch");
  const paid = rows.filter(
    (row) =>
      ["paid", "pagada"].includes((row.paymentStatus ?? "").toLowerCase()) ||
      Number(row.paidAmount ?? 0) > 0,
  ).length;
  return { invoices: rows.length, paid, pending: rows.length - paid };
}
export { safeImage } from "@/lib/image-url";
