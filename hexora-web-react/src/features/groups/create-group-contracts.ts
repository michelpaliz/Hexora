import { z } from "zod";

export const sectors = [
  [
    "gardening_maintenance",
    "Jardinería y mantenimiento",
    "Gardening and maintenance",
  ],
  [
    "construction_renovation",
    "Construcción y reformas",
    "Construction and renovation",
  ],
  ["cleaning_services", "Limpieza y servicios", "Cleaning and services"],
  ["professional_services", "Servicios profesionales", "Professional services"],
  ["retail", "Comercio", "Retail"],
  ["hospitality", "Hostelería y restauración", "Hospitality and food service"],
  ["technology", "Tecnología", "Technology"],
  ["real_estate", "Gestión inmobiliaria", "Real estate management"],
  ["other", "Otra actividad", "Other"],
] as const;
export const groupAnswersSchema = z.object({
  name: z.string().max(200),
  description: z.string().max(4000),
  sector: z.string(),
  activities: z.string().max(1000),
  legalName: z.string().max(200),
  taxId: z.string().max(80),
  addressStreet: z.string().max(300),
  addressCity: z.string().max(120),
  addressProvince: z.string().max(120),
  addressPostalCode: z.string().max(30),
  addressCountry: z.string().max(120),
  email: z.string().max(254),
  website: z.string().max(500),
  currency: z.enum(["EUR", "USD", "GBP"]),
  vatRate: z.enum(["0", "4", "10", "21"]),
  language: z.enum(["es", "en"]),
  invitations: z
    .array(
      z.object({
        email: z.string().max(254),
        role: z.enum(["member", "co-admin", "admin"]),
      }),
    )
    .max(25),
});
export type GroupAnswers = z.infer<typeof groupAnswersSchema>;
export const emptyGroupAnswers = (locale: "en" | "es"): GroupAnswers => ({
  name: "",
  description: "",
  sector: "",
  activities: "",
  legalName: "",
  taxId: "",
  addressStreet: "",
  addressCity: "",
  addressProvince: "",
  addressPostalCode: "",
  addressCountry: locale === "es" ? "España" : "Spain",
  email: "",
  website: "",
  currency: "EUR",
  vatRate: "21",
  language: locale,
  invitations: [],
});
export function validInvitations(answers: GroupAnswers) {
  const emails = answers.invitations.map((invite) =>
    invite.email.trim().toLowerCase(),
  );
  return (
    emails.every((email) => z.email().safeParse(email).success) &&
    new Set(emails).size === emails.length
  );
}
export function groupCreationPayload(values: GroupAnswers, ownerId: string) {
  const v = groupAnswersSchema.parse(values);
  const required = [
    v.name,
    v.legalName,
    v.taxId,
    v.addressStreet,
    v.addressCity,
    v.addressPostalCode,
    v.addressCountry,
  ];
  if (
    !ownerId ||
    required.some((value) => !value.trim()) ||
    !validInvitations(v)
  )
    throw Error("Invalid group fields");
  if (v.sector && !sectors.some((s) => s[0] === v.sector))
    throw Error("Invalid sector");
  if (v.email && !z.email().safeParse(v.email.trim()).success)
    throw Error("Invalid email");
  const activities = [
    ...new Set(
      v.activities
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
    ),
  ];
  if (activities.length > 12 || activities.some((a) => a.length > 80))
    throw Error("Invalid activities");
  return {
    name: v.name.trim(),
    description: v.description.trim(),
    ownerId,
    userIds: [ownerId],
    userRoles: { [ownerId]: "owner" },
    businessSector: v.sector || null,
    businessActivities: activities,
    defaultInvoiceLanguage: v.language,
    createdTime: new Date().toISOString(),
    photoUrl: "",
    billingProfile: {
      legalName: v.legalName.trim(),
      taxId: v.taxId.trim(),
      addressStreet: v.addressStreet.trim(),
      addressCity: v.addressCity.trim(),
      addressProvince: v.addressProvince.trim(),
      addressPostalCode: v.addressPostalCode.trim(),
      addressCountry: v.addressCountry.trim(),
      email: v.email.trim(),
      website: v.website.trim(),
      currency: v.currency,
      vatRate: Number(v.vatRate),
      language: v.language,
    },
    ...(v.invitations.length
      ? {
          invitations: v.invitations.map((i) => ({
            ...i,
            email: i.email.trim().toLowerCase(),
          })),
        }
      : {}),
  };
}
