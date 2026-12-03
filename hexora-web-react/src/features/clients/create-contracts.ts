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
