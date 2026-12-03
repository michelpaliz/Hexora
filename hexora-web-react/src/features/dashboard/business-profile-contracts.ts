import { z } from "zod";
import { businessSchema, entityId, type Business } from "@/services/contracts";
import { billingSchema } from "./contracts";

export type BillingProfile = z.infer<typeof billingSchema>;
export const billingKeys = [
  "legalName",
  "taxId",
  "logoUrl",
  "addressStreet",
  "addressExtra",
  "addressCity",
  "addressProvince",
  "addressPostalCode",
  "addressCountry",
  "email",
  "website",
  "iban",
  "currency",
  "vatRate",
  "language",
  "invoiceAccentColor",
  "invoiceLayout",
  "documentFontFamily",
  "documentFontScale",
] as const;
export function billingValues(
  profile: BillingProfile | null | undefined,
): Record<string, string> {
  const defaults = {
    currency: "EUR",
    vatRate: "21",
    invoiceAccentColor: "#2F7D2C",
    invoiceLayout: "classic",
    documentFontFamily: "Inter",
    documentFontScale: "1",
  };
  return Object.fromEntries(
    billingKeys.map((key) => [
      key,
      String(profile?.[key] ?? defaults[key as keyof typeof defaults] ?? ""),
    ]),
  );
}
export function normalizeWebsite(value: string) {
  if (!value.trim()) return null;
  const url = new URL(
    /^[a-z][a-z\d+.-]*:/i.test(value.trim())
      ? value.trim()
      : `https://${value.trim()}`,
  );
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname.includes(".") ||
    url.username ||
    url.password
  )
    throw new Error("website");
  return url.href;
}
export function billingPayload(
  groupId: string,
  values: Record<string, string>,
) {
  const body: Record<string, unknown> = { groupId };
  for (const key of billingKeys) body[key] = values[key]?.trim() || null;
  if (!body.legalName || !body.taxId) throw new Error("identity");
  if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email)))
    throw new Error("email");
  body.website = normalizeWebsite(values.website || "");
  body.vatRate = Number((values.vatRate || "").replace(",", "."));
  body.documentFontScale = Number(values.documentFontScale);
  if (
    !values.vatRate?.trim() ||
    !Number.isFinite(body.vatRate) ||
    Number(body.vatRate) < 0 ||
    Number(body.vatRate) > 100
  )
    throw new Error("vatRate");
  if (
    !Number.isFinite(body.documentFontScale) ||
    Number(body.documentFontScale) < 0.8 ||
    Number(body.documentFontScale) > 1.2
  )
    throw new Error("documentFontScale");
  if (
    !/^[A-Z]{3}$/.test(values.currency || "") ||
    !/^#[0-9a-f]{6}$/i.test(values.invoiceAccentColor || "")
  )
    throw new Error("appearance");
  return body;
}
export function parseBusiness(value: unknown, groupId: string) {
  const result = businessSchema.parse(value);
  if (entityId(result) !== groupId) throw new Error("Business scope mismatch");
  return result;
}
export function identityPayload(
  value: unknown,
  groupId: string,
  name: string,
  description: string,
) {
  parseBusiness(value, groupId);
  if (
    !name.trim() ||
    name.trim().length > 50 ||
    !description.trim() ||
    description.trim().length > 200
  )
    throw new Error("identity");
  const source = z.record(z.string(), z.unknown()).parse(value);
  // Match Group.toJson, preserving canonical settings rather than the stripped shell summary.
  const keys = [
    "businessType",
    "businessSector",
    "businessActivities",
    "defaultInvoiceLanguage",
    "photoUrl",
    "photoBlobName",
    "userRoles",
    "userIds",
    "features",
    "businessHours",
  ];
  return {
    ...Object.fromEntries(
      keys.filter((key) => key in source).map((key) => [key, source[key]]),
    ),
    name: name.trim(),
    description: description.trim(),
  };
}
export function businessSetup(
  business: Business,
  profile: BillingProfile | null | undefined,
) {
  const critical: string[] = [],
    optional: string[] = [];
  if (!profile) critical.push("fiscal");
  else {
    if (!profile.legalName?.trim()) critical.push("legalName");
    if (!profile.taxId?.trim()) critical.push("taxId");
    if (
      [
        profile.addressStreet,
        profile.addressCity,
        profile.addressProvince,
        profile.addressPostalCode,
        profile.addressCountry,
      ].some((value) => !value?.trim())
    )
      critical.push("address");
    if (!critical.length && profile.isComplete === false)
      critical.push("review");
    if (!profile.logoUrl?.trim()) critical.push("logo");
    if (!profile.website?.trim()) optional.push("website");
  }
  if (!business.photoUrl?.trim()) optional.push("photo");
  if (!business.description?.trim()) optional.push("description");
  return {
    state: critical.length
      ? profile
        ? "attention"
        : "incomplete"
      : "complete",
    critical,
    optional,
  };
}
export async function imageMime(file: File, logo: boolean) {
  if (!file.size || file.size > (logo ? 15 : 10) * 1024 * 1024)
    throw new Error("image");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    return "image/png";
  if (
    !logo &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  throw new Error("image");
}
export function groupUpload(value: unknown, groupId: string) {
  const result = z
    .object({ uploadUrl: z.string(), blobName: z.string() })
    .parse(value);
  const url = new URL(result.uploadUrl);
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".blob.core.windows.net") ||
    url.username ||
    url.password ||
    !result.blobName.startsWith(`groups/${groupId}/`) ||
    result.blobName.split("/").includes("..")
  )
    throw new Error("Invalid group upload");
  return result;
}

const spanishProvinces: Record<string, string> = {
  "01": "Alava",
  "02": "Albacete",
  "03": "Alicante",
  "04": "Almeria",
  "05": "Avila",
  "06": "Badajoz",
  "07": "Illes Balears",
  "08": "Barcelona",
  "09": "Burgos",
  "10": "Caceres",
  "11": "Cadiz",
  "12": "Castellon",
  "13": "Ciudad Real",
  "14": "Cordoba",
  "15": "A Coruna",
  "16": "Cuenca",
  "17": "Girona",
  "18": "Granada",
  "19": "Guadalajara",
  "20": "Gipuzkoa",
  "21": "Huelva",
  "22": "Huesca",
  "23": "Jaen",
  "24": "Leon",
  "25": "Lleida",
  "26": "La Rioja",
  "27": "Lugo",
  "28": "Madrid",
  "29": "Malaga",
  "30": "Murcia",
  "31": "Navarra",
  "32": "Ourense",
  "33": "Asturias",
  "34": "Palencia",
  "35": "Las Palmas",
  "36": "Pontevedra",
  "37": "Salamanca",
  "38": "Santa Cruz de Tenerife",
  "39": "Cantabria",
  "40": "Segovia",
  "41": "Sevilla",
  "42": "Soria",
  "43": "Tarragona",
  "44": "Teruel",
  "45": "Toledo",
  "46": "Valencia",
  "47": "Valladolid",
  "48": "Bizkaia",
  "49": "Zamora",
  "50": "Zaragoza",
  "51": "Ceuta",
  "52": "Melilla",
};
export function postalAutofill(postal: string, country: string) {
  const normalizedCountry = country
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const digits = postal.replace(/[^0-9]/g, "");
  if (
    (normalizedCountry && !["espana", "spain"].includes(normalizedCountry)) ||
    digits.length !== 5
  )
    return {};
  const province = spanishProvinces[digits.slice(0, 2)];
  return province
    ? {
        addressProvince: province,
        ...(!country.trim() ? { addressCountry: "España" } : {}),
      }
    : {};
}
