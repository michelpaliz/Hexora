import type { Client } from "./contracts";
import { billingFields, clientCreatePayload } from "./create-contracts";

/** Editable values only: do not round-trip metadata, images or service locations. */
export function clientEditValues(client: Client): Record<string, string> {
  const types = client.documentTypes ?? ["invoice", "receipt"];
  return {
    name: client.name,
    email: client.contact?.email || "",
    phone: client.contact?.phone || "",
    isActive: String(client.isActive),
    pdfAlias: client.pdfAlias || "",
    pdfPrefix: client.pdfPrefix || "",
    customerType: client.customerType || "",
    propertyType: client.propertyType || "",
    propertyRelationship: client.propertyRelationship || "",
    invoices: String(types.includes("invoice")),
    receipts: String(types.includes("receipt")),
    billingDocumentType: client.billing?.documentType || types[0] || "invoice",
    ...Object.fromEntries(
      billingFields.map((key) => [
        `billing.${key}`,
        client.billing?.[key] || "",
      ]),
    ),
  };
}

/** PATCH only changed fields. Empty strings clear contact (null preserves it on the API). */
export function clientEditPayload(
  values: Record<string, string>,
  baseline: Record<string, string>,
) {
  clientCreatePayload("validation", values);
  const patch: Record<string, unknown> = {};
  const changed = (key: string) =>
    (values[key] || "").trim() !== (baseline[key] || "").trim();
  for (const key of [
    "name",
    "pdfAlias",
    "pdfPrefix",
    "customerType",
    "propertyType",
    "propertyRelationship",
  ])
    if (changed(key)) patch[key] = values[key]?.trim() || null;
  if (changed("isActive")) patch.isActive = values.isActive !== "false";
  if (changed("invoices") || changed("receipts"))
    patch.documentTypes = [
      values.invoices === "true" && "invoice",
      values.receipts === "true" && "receipt",
    ].filter(Boolean);
  const contact: Record<string, string> = {};
  for (const key of ["email", "phone"])
    if (changed(key)) contact[key] = values[key]?.trim() || "";
  if (Object.keys(contact).length) patch.contact = contact;
  const billing: Record<string, string | null> = {};
  for (const key of billingFields)
    if (changed(`billing.${key}`))
      billing[key] = values[`billing.${key}`]?.trim() || null;
  if (changed("billingDocumentType"))
    billing.documentType = values.billingDocumentType;
  if (Object.keys(billing).length) patch.billing = billing;
  return patch;
}
