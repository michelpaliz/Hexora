import { z } from "zod";
const identity = z
  .object({ id: z.string().optional(), _id: z.string().optional() })
  .refine((v) => !!(v.id || v._id));
export const categories = {
  contract: ["Contract", "Contrato"],
  loan: ["Loan", "Préstamo"],
  insurance: ["Insurance", "Seguro"],
  legal: ["Legal", "Legal"],
  tax: ["Tax", "Fiscal"],
  property: ["Property", "Propiedad"],
  other: ["Other", "Otro"],
} as const;
export const documentStatuses = {
  pending_review: ["Pending review", "Pendiente de revisión"],
  reviewed: ["Reviewed", "Revisado"],
  archived: ["Archived", "Archivado"],
} as const;
export const privateDocumentSchema = identity.safeExtend({
  groupId: z.string(),
  title: z.string().nullish(),
  fileName: z.string(),
  category: z.string().default("other"),
  status: z.string().default("pending_review"),
  notes: z.string().nullish(),
  expiryDate: z.string().nullish(),
  createdAt: z.string().nullish(),
  mimeType: z.string().nullish(),
  fileSizeBytes: z.number().nullish(),
  tags: z.array(z.string()).default([]),
  counterparties: z.array(z.string()).default([]),
});
export type PrivateDocument = z.infer<typeof privateDocumentSchema>;
export function parsePrivateDocuments(raw: unknown, groupId: string) {
  const rows = z
    .union([
      z.array(privateDocumentSchema),
      z
        .object({ items: z.array(privateDocumentSchema) })
        .transform((v) => v.items),
      z
        .object({ documents: z.array(privateDocumentSchema) })
        .transform((v) => v.documents),
    ])
    .parse(raw);
  if (rows.some((v) => v.groupId !== groupId))
    throw new Error("Business mismatch");
  return rows;
}
export function parsePrivateDocument(
  raw: unknown,
  groupId: string,
  id?: string,
) {
  const d = z.object({ document: privateDocumentSchema }).parse(raw).document;
  if (d.groupId !== groupId || (id && (d.id || d._id) !== id))
    throw new Error("Document mismatch");
  return d;
}
export const memberSchema = identity.safeExtend({
  name: z.string().nullish(),
  userName: z.string().nullish(),
  email: z.string().nullish(),
  photoUrl: z.string().nullish(),
});
export const membersMetaSchema = z.object({
  groupId: z.string(),
  userIds: z.array(z.string()),
  userRoles: z.record(z.string(), z.string()),
});
const invitationSchema = identity.safeExtend({
  groupId: z.string(),
  email: z.string().nullish(),
  userId: z.string().nullish(),
  role: z.string(),
  status: z.string(),
  sendingDate: z.string().nullish(),
  expiresAt: z.string().nullish(),
  attempts: z.number().optional(),
  meta: z.object({ deliveryStatus: z.string().nullish() }).nullish(),
});
export function parseInvitations(raw: unknown, groupId: string) {
  const rows = z
    .union([
      z.array(invitationSchema),
      z
        .object({ invitations: z.array(invitationSchema) })
        .transform((v) => v.invitations),
    ])
    .parse(raw);
  if (rows.some((v) => v.groupId !== groupId))
    throw new Error("Business mismatch");
  return rows;
}
export const roleRanks: Record<string, number> = {
  owner: 3,
  admin: 2,
  "co-admin": 1,
  member: 0,
};
export function canManageMember(
  actor: string,
  target: string,
  actorId: string,
  targetId: string,
  ownerId?: string | null,
) {
  return (
    actorId !== targetId &&
    targetId !== ownerId &&
    actor in roleRanks &&
    target in roleRanks &&
    roleRanks[actor] > roleRanks[target]
  );
}
export function assignableRoles(actor: string) {
  return ["member", "co-admin", "admin"].filter(
    (role) => roleRanks[role] < (roleRanks[actor] ?? -1),
  );
}
export function validatePrivateFile(file: File) {
  if (!/\.(pdf|jpg|jpeg|jpe|png|webp)$/i.test(file.name))
    throw new Error("FILE_TYPE");
  if (!file.size || file.size > 20 * 1024 * 1024) throw new Error("FILE_SIZE");
}
