import { z } from "zod";
const notification = z.object({
  _id: z.string().min(1),
  recipientId: z.string().min(1),
  groupId: z.string().min(1),
  fallbackTitle: z.string().nullish(),
  fallbackMessage: z.string().nullish(),
  timestamp: z.string().nullish(),
  isRead: z.boolean(),
  priority: z.union([z.number(), z.string()]).nullish(),
  titleKey: z.string().nullish(),
  args: z
    .object({
      groupId: z.string().nullish(),
      clientName: z.string().nullish(),
      documentId: z.string().nullish(),
      invoiceId: z.string().nullish(),
      documentType: z.string().nullish(),
      documentNumber: z.string().nullish(),
      seriesId: z.string().nullish(),
      seriesName: z.string().nullish(),
      senderName: z.string().nullish(),
      status: z.string().nullish(),
      amount: z.number().finite().nullish(),
      totalAmount: z.number().finite().nullish(),
      currency: z.string().nullish(),
      issueDate: z.string().nullish(),
      issuedAt: z.string().nullish(),
      count: z.number().nullish(),
    })
    .nullish(),
});
export function parseNotifications(
  data: unknown,
  userId: string,
  groupId: string,
) {
  const items = z.array(notification).parse(data);
  if (
    items.some(
      (item) =>
        item.recipientId !== userId ||
        item.groupId !== groupId ||
        (!!item.args?.groupId && item.args.groupId !== groupId),
    )
  )
    throw new Error("Notification scope mismatch");
  return items;
}
export const isImportant = (priority: number | string | null | undefined) =>
  priority === 2 || priority === "high";
export type ActivityNotification = z.infer<typeof notification>;
