import { z } from "zod";

export const membersSchema = z.object({ members: z.array(z.object({
  id: z.string().min(1),
  photoUrl: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  profilePhotoUrl: z.string().nullish(),
  photo: z.string().nullish(),
}).transform(member => ({ id: member.id,
  photoUrl: member.photoUrl ?? member.avatarUrl ?? member.profilePhotoUrl ?? member.photo,
}))) });

export const messageSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  senderId: z.string(),
  senderName: z.string(),
  body: z.string(),
  createdAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  isDeleted: z.boolean(),
  attachment: z.unknown().optional(),
  businessRecord: z.unknown().optional(),
  bankTransaction: z.unknown().optional(),
  review: z.unknown().optional(),
  replyTo: z.unknown().optional(),
});
export const conversationsSchema = z.object({
  conversations: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      type: z.string(),
      unreadCount: z.number().int().nonnegative().optional(),
    }),
  ),
});
export function parseMessages(data: unknown, conversationId: string) {
  const page = z
    .object({
      messages: z.array(messageSchema),
      hasMore: z.boolean(),
      nextCursor: z.string().min(1).nullable(),
    })
    .parse(data);
  if (
    page.messages.some((message) => message.conversationId !== conversationId)
  )
    throw new Error("Conversation scope mismatch");
  if (page.hasMore && !page.nextCursor) throw new Error("Missing cursor");
  return page;
}
