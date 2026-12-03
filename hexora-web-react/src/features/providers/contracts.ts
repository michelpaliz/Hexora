import { z } from "zod";

export const providerSchema = z
  .object({
    _id: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    groupId: z.string().min(1).optional(),
    name: z.string().min(1),
    notes: z.string().nullish(),
    taxId: z.string().nullish(),
    email: z.string().nullish(),
    phone: z.string().nullish(),
    address: z
      .object({
        extra: z.string().nullish(),
        province: z.string().nullish(),
        street: z.string().nullish(),
        addressStreet: z.string().nullish(),
        city: z.string().nullish(),
        addressCity: z.string().nullish(),
        postalCode: z.string().nullish(),
        addressPostalCode: z.string().nullish(),
        country: z.string().nullish(),
        addressCountry: z.string().nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .refine((value) => !!(value.id || value._id))
  .transform((value) => ({ ...value, id: value._id || value.id! }));

const providersResponseSchema = z.union([
  z.array(providerSchema),
  z
    .object({
      providers: z.array(providerSchema).optional(),
      data: z.array(providerSchema).optional(),
      items: z.array(providerSchema).optional(),
      results: z.array(providerSchema).optional(),
    })
    .refine((value) => Object.values(value).some(Array.isArray)),
]);

export type Provider = z.infer<typeof providerSchema>;

export function parseProviders(data: unknown, groupId: string) {
  const parsed = providersResponseSchema.parse(data);
  const items = Array.isArray(parsed)
    ? parsed
    : parsed.providers ?? parsed.data ?? parsed.items ?? parsed.results ?? [];
  if (items.some((provider) => provider.groupId && provider.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export function providerAddress(provider: Provider) {
  const address = provider.address;
  if (!address) return "—";
  return [
    address.street ?? address.addressStreet,
    address.extra,
    address.province,
    address.postalCode ?? address.addressPostalCode,
    address.city ?? address.addressCity,
    address.country ?? address.addressCountry,
  ].filter(Boolean).join(", ") || "—";
}

export function providerPayload(values: Record<string, string>) {
  const name = values.name?.trim();
  if (!name) throw new Error("Name required");
  const email = values.email?.trim().toLowerCase() || "";
  if (email && !z.string().email().safeParse(email).success) throw new Error("Invalid email");
  return { name, taxId: values.taxId?.trim() || null, email: email || null,
    phone: values.phone?.trim() || null, notes: values.notes?.trim() || null,
    address: Object.fromEntries(["street", "extra", "city", "province", "postalCode", "country"].map(key => [key, values[key]?.trim() || ""])) };
}
