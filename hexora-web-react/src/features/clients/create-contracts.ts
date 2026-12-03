import { z } from "zod";
export const customerTypes = [
  "particular",
  "community",
  "company",
  "other",
] as const;
export const propertyTypes = [
  "chalet",
  "apartment",
  "building",
  "hotel",
  "commercial_premises",
  "other",
] as const;
export const relationships = [
  "owner",
  "administrator",
  "tenant",
  "other",
] as const;
export const billingFields = [
  "legalName",
  "taxId",
  "addressStreet",
  "addressExtra",
  "addressCity",
  "addressProvince",
  "addressPostalCode",
  "addressCountry",
  "email",
  "phone",
] as const;
export function clientCreatePayload(
  groupId: string,
  values: Record<string, string>,
) {
  const email = (value = "") =>
    value.trim() ? z.email().parse(value.trim()) : "";
  const documentTypes = [
    values.invoices !== "false" && "invoice",
    values.receipts !== "false" && "receipt",
  ].filter(Boolean) as string[];
  if (!documentTypes.length) throw new Error("documents");
  const billing = Object.fromEntries(
    billingFields
      .map((key) => [key, (values[`billing.${key}`] || "").trim()])
      .filter(([, value]) => value),
  );
  if (billing.email) email(billing.email);
  const documentType = values.billingDocumentType || documentTypes[0];
  if (!documentTypes.includes(documentType))
    throw new Error("billingDocumentType");
  const classification: Record<string, string> = {};
  for (const [key, options] of [
    ["customerType", customerTypes],
    ["propertyType", propertyTypes],
    ["propertyRelationship", relationships],
  ] as const) {
    if (values[key]) classification[key] = z.enum(options).parse(values[key]);
  }
  return {
    groupId,
    name: z.string().trim().min(1).parse(values.name),
    isActive: values.isActive !== "false",
    documentTypes,
    contact: { email: email(values.email), phone: (values.phone || "").trim() },
    ...classification,
    ...(values.pdfAlias?.trim() ? { pdfAlias: values.pdfAlias.trim() } : {}),
    ...(values.pdfPrefix?.trim() ? { pdfPrefix: values.pdfPrefix.trim() } : {}),
    ...(Object.keys(billing).length || values.billingDocumentType
      ? { billing: { ...billing, documentType } }
      : {}),
  };
}
/** Billing fields every receipt and invoice snapshot can print. */
export const essentialBillingFields = [
  "legalName",
  "taxId",
  "addressStreet",
  "addressCity",
  "addressProvince",
  "addressPostalCode",
  "addressCountry",
] as const;
export const advancedBillingFields = ["addressExtra", "email", "phone"] as const;

/**
 * UI document modes over the existing `invoices`/`receipts` capability flags.
 * The API requires at least one document type, so "none" is not offered;
 * legacy drafts with both disabled return null and fail validation.
 */
export type DocumentMode = "invoices" | "receipts" | "both";
export function documentMode(values: Record<string, string>) {
  const invoices = values.invoices !== "false",
    receipts = values.receipts !== "false";
  return invoices && receipts
    ? "both"
    : invoices
      ? "invoices"
      : receipts
        ? "receipts"
        : null;
}
/** Only capability flags and the default change; billing data is untouched. */
export function documentModeValues(
  mode: DocumentMode,
  previousDefault?: string,
) {
  return {
    invoices: String(mode !== "receipts"),
    receipts: String(mode !== "invoices"),
    billingDocumentType:
      mode === "invoices"
        ? "invoice"
        : mode === "receipts"
          ? "receipt"
          : previousDefault === "receipt"
            ? "receipt"
            : "invoice",
  };
}

export type ClientSection = "general" | "billing" | "classification";
export type ClientFieldError = {
  field: string;
  section: ClientSection;
  advanced?: boolean;
  code: "required" | "email" | "documents" | "default" | "option";
};
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Field-level validation mirroring clientCreatePayload, in form order. */
export function clientCreateErrors(values: Record<string, string>) {
  const errors: ClientFieldError[] = [];
  if (!values.name?.trim())
    errors.push({ field: "name", section: "general", code: "required" });
  if (values.email?.trim() && !emailPattern.test(values.email.trim()))
    errors.push({ field: "email", section: "general", code: "email" });
  const mode = documentMode(values);
  if (!mode)
    errors.push({ field: "documents", section: "general", code: "documents" });
  else if (
    values.billingDocumentType &&
    !(
      (values.billingDocumentType === "invoice" && mode !== "receipts") ||
      (values.billingDocumentType === "receipt" && mode !== "invoices")
    )
  )
    errors.push({
      field: "billingDocumentType",
      section: "general",
      code: "default",
    });
  const billingEmail = values["billing.email"]?.trim();
  if (billingEmail && !emailPattern.test(billingEmail))
    errors.push({
      field: "billing.email",
      section: "billing",
      advanced: true,
      code: "email",
    });
  for (const [key, options] of [
    ["customerType", customerTypes],
    ["propertyType", propertyTypes],
    ["propertyRelationship", relationships],
  ] as const)
    if (values[key] && !(options as readonly string[]).includes(values[key]))
      errors.push({ field: key, section: "classification", code: "option" });
  return errors;
}

/** Copies general contact data only into empty billing fields. */
export function copyContactToBilling(values: Record<string, string>) {
  const next: Record<string, string> = {};
  for (const [target, source] of [
    ["billing.legalName", "name"],
    ["billing.email", "email"],
    ["billing.phone", "phone"],
  ] as const)
    if (!values[target]?.trim() && values[source]?.trim())
      next[target] = values[source].trim();
  return next;
}

export function clientLocationPayload(values: Record<string, string>) {
  const numeric = (key: string, min: number, max: number) => {
    const value = values[key]?.trim();
    if (!value) throw new Error(key);
    return z.number().finite().min(min).max(max).parse(Number(value));
  };
  const latitude = numeric("latitude", -90, 90),
    longitude = numeric("longitude", -180, 180);
  if (latitude === 0 && longitude === 0) throw new Error("coordinates");
  return {
    latitude,
    longitude,
    radiusMeters: numeric("radiusMeters", 10, 1000),
    label: values.locationLabel?.trim() || "",
    isEnabled: values.locationEnabled === "true",
  };
}
