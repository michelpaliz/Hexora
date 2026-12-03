import { z } from "zod";
const text = z.string().nullish();
export const clientSchema = z
  .object({
    _id: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    name: z.string(),
    isActive: z.boolean(),
    contact: z.object({ email: text, phone: text }).nullish(),
    billing: z
      .object({
        legalName: text,
        taxId: text,
        addressStreet: text,
        addressExtra: text,
        addressCity: text,
        addressProvince: text,
        addressPostalCode: text,
        addressCountry: text,
      })
      .nullish(),
  })
  .refine((v) => !!(v._id || v.id))
  .transform((v) => ({ ...v, id: v._id || v.id! }));
export function parseClients(data: unknown, groupId: string) {
  const clients = z.array(clientSchema).parse(data);
  if (clients.some((client) => client.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return clients;
}
