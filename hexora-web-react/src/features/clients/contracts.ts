import { z } from "zod";
const text = z.string().nullish();
export const clientSchema = z
  .object({
    _id: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    name: z.string(),
    isActive: z.boolean(),
    pdfAlias: text,
    pdfPrefix: text,
    customerType: text,
    propertyType: text,
    propertyRelationship: text,
    entityType: text,
    propertyKind: text,
    documentTypes: z.array(z.enum(["invoice", "receipt"])).nullish(),
    updatedAt: text,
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
        email: text,
        phone: text,
        documentType: z.enum(["invoice", "receipt"]).nullish(),
      })
      .nullish(),
  })
  .refine((v) => !!(v._id || v.id))
  .transform((v) => ({ ...v, id: v._id || v.id! }));
export type Client = z.infer<typeof clientSchema>;
export function parseClient(data: unknown, groupId: string, id: string) {
  const client = clientSchema.parse(data);
  if (client.groupId !== groupId || client.id !== id)
    throw new Error("Client scope mismatch");
  return client;
}
export function parseClients(data: unknown, groupId: string) {
  const clients = z.array(clientSchema).parse(data);
  if (clients.some((client) => client.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return clients;
}
