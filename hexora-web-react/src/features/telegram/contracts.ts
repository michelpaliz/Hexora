import { z } from "zod";
const id = z.string().min(1);
const accountSchema = z.object({
  id,
  userId: id,
  accountLabel: z.string().nullish(),
  firstName: z.string().nullish(),
  username: z.string().nullish(),
  telegramUserId: z.union([z.string(), z.number()]).nullish(),
  status: z.string(),
  session: z.object({ isAuthorized: z.boolean().optional() }).nullish(),
});
export function parseAccounts(value: unknown, userId: string) {
  const data = z.object({ accounts: z.array(accountSchema) }).parse(value);
  if (data.accounts.some((a) => a.userId !== userId))
    throw new Error("Account owner mismatch");
  return data.accounts;
}
export const accountName = (a: z.infer<typeof accountSchema>) =>
  a.accountLabel || a.username || a.firstName || a.id;
export const accountReady = (a: z.infer<typeof accountSchema>) =>
  a.status === "active" && a.session?.isAuthorized === true;
// A removed saved selection must not strand the user on an inactive account.
export function selectAccount(
  accounts: ReturnType<typeof parseAccounts>,
  savedId: string,
) {
  return (
    accounts.find((a) => a.id === savedId) ||
    accounts.find(accountReady) ||
    accounts[0]
  );
}
const chatSchema = z.object({
  chatId: id,
  telegramAccountId: id,
  userId: id,
  title: z.string().nullish(),
  type: z.string().nullish(),
  unreadCount: z.number().int().nonnegative().nullish(),
  lastMessageAt: z.string().datetime({ offset: true }).nullish(),
  isAccessible: z.boolean(),
  forum: z.object({ isForum: z.boolean().optional() }).nullish(),
  listState: z.object({ isArchived: z.boolean().optional() }).nullish(),
});
export type TelegramChat = z.infer<typeof chatSchema>;
export const chatCategory = (chat: TelegramChat) =>
  chat.type === "channel"
    ? "channels"
    : chat.type === "private" || chat.type === "secret"
      ? "private"
      : chat.type === "group" ||
          chat.type === "basicgroup" ||
          chat.type === "supergroup" ||
          chat.forum?.isForum
        ? "groups"
        : "all";
export function parseChats(value: unknown, userId: string, accountId: string) {
  const data = z.object({ chats: z.array(chatSchema) }).parse(value);
  if (
    data.chats.some(
      (c) => c.userId !== userId || c.telegramAccountId !== accountId,
    )
  )
    throw new Error("Chat scope mismatch");
  return data.chats.filter((c) => c.isAccessible);
}
const looseId = z
  .union([z.string(), z.number()])
  .transform((v) => String(v))
  .nullish();
const fileSchema = z.object({
  fileName: z.string().nullish(),
  displayName: z.string().nullish(),
  mimeType: z.string().nullish(),
  size: z.number().nullish(),
  isPdf: z.boolean().nullish(),
});
const messageSchema = z.object({
  messageId: id,
  timestamp: z.string().datetime({ offset: true }).nullish(),
  editTimestamp: z.string().datetime({ offset: true }).nullish().catch(null),
  sender: z
    .object({
      id: looseId,
      type: z.string().nullish(),
      displayName: z.string().nullish(),
      username: z.string().nullish(),
    })
    .nullish(),
  text: z.string().nullish(),
  caption: z.string().nullish(),
  displayText: z.string().nullish(),
  messageType: z.string().nullish(),
  media: z
    .object({
      type: z.string().nullish(),
      fileName: z.string().nullish(),
      displayName: z.string().nullish(),
      mimeType: z.string().nullish(),
      fileSize: z.number().nullish(),
      isPdf: z.boolean().nullish(),
      files: z.array(fileSchema).nullish().catch(null),
    })
    .nullish(),
  attachments: z.array(fileSchema).nullish().catch(null),
  replyTo: z.unknown().optional(),
  forwardInfo: z.unknown().optional(),
  topic: z.unknown().optional(),
});
export type TelegramMessage = z.infer<typeof messageSchema>;

const replySchema = z.object({
  messageId: looseId,
  displayName: z.string().nullish(),
  textPreview: z.string().nullish(),
});
/** Reply metadata is optional decoration; malformed values never hide a message. */
export function replyInfo(message: TelegramMessage) {
  if (!message.replyTo) return undefined;
  const parsed = replySchema.safeParse(message.replyTo);
  return parsed.success ? parsed.data : undefined;
}
const forwardSchema = z.object({
  sourceName: z.string().nullish(),
  authorName: z.string().nullish(),
});
export function forwardName(message: TelegramMessage) {
  const parsed = forwardSchema.safeParse(message.forwardInfo);
  return parsed.success
    ? parsed.data.sourceName?.trim() || parsed.data.authorName?.trim() || ""
    : "";
}
export const messageText = (m: TelegramMessage) =>
  m.displayText?.trim() || m.text?.trim() || m.caption?.trim() || "";
export const senderLabel = (m: TelegramMessage) =>
  m.sender?.displayName?.trim() ||
  (m.sender?.username?.trim() ? `@${m.sender.username.trim()}` : "") ||
  m.sender?.id ||
  "";
/** Telegram ids may arrive as "123", "user123" or "-100123"; compare digits. */
export const normalizeTelegramId = (raw: unknown) =>
  String(raw ?? "").replace(/[^0-9]/g, "") || undefined;
/** Only the connected account's own user sender is outgoing; chat/channel senders never are. */
export function isOwnMessage(m: TelegramMessage, ownUserId: unknown) {
  const own = normalizeTelegramId(ownUserId);
  if (!own || !m.sender) return false;
  const type = (m.sender.type || "").toLowerCase();
  if (type.includes("chat") || type.includes("channel")) return false;
  return normalizeTelegramId(m.sender.id) === own;
}
const senderKey = (m: TelegramMessage) =>
  m.sender?.id ? `id:${m.sender.id}` : `label:${senderLabel(m)}`;
/** Same sender within five minutes and not forwarded: only the repeated name/avatar is hidden. */
export function sharesRun(previous: TelegramMessage, current: TelegramMessage) {
  if (current.forwardInfo) return false;
  if (senderKey(previous) !== senderKey(current)) return false;
  if (!previous.timestamp || !current.timestamp) return false;
  return (
    Math.abs(Date.parse(current.timestamp) - Date.parse(previous.timestamp)) <
    5 * 60_000
  );
}
export type DocumentKindLabel =
  | "pdf"
  | "photo"
  | "video"
  | "audio"
  | "sticker"
  | "document"
  | "media";
/** Attachment metadata from the message. Message-provided URLs are never used. */
export function documentInfo(m: TelegramMessage) {
  const file = m.attachments?.[0] ?? m.media?.files?.[0];
  if (!m.media && !file) return undefined;
  const name =
    file?.displayName?.trim() ||
    file?.fileName?.trim() ||
    m.media?.displayName?.trim() ||
    m.media?.fileName?.trim() ||
    "";
  const mimeType = (file?.mimeType || m.media?.mimeType || "").trim();
  const size = file?.size ?? m.media?.fileSize ?? undefined;
  const type = (m.media?.type || m.messageType || "").toLowerCase();
  const isPdf =
    !!file?.isPdf ||
    !!m.media?.isPdf ||
    mimeType.toLowerCase() === "application/pdf" ||
    name.toLowerCase().endsWith(".pdf");
  const kind: DocumentKindLabel = isPdf
    ? "pdf"
    : type.includes("photo") || type.includes("image")
      ? "photo"
      : type.includes("video")
        ? "video"
        : type.includes("audio") || type.includes("voice")
          ? "audio"
          : type.includes("sticker")
            ? "sticker"
            : type.includes("document") || type.includes("file") || mimeType
              ? "document"
              : "media";
  // Without file metadata, text-only messages do not render a media card.
  if (!name && !mimeType && size == null && messageText(m)) return undefined;
  // The backend document endpoint serves Telegram documents only.
  const downloadable = type.includes("document");
  return { name, mimeType, size, isPdf, kind, downloadable };
}
export function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
/** Messages newer than the newest loaded one, deduplicated and chronological. */
export function parseNewer(value: unknown) {
  const data = z.object({ messages: z.array(messageSchema) }).parse(value);
  return [...new Map(data.messages.map((m) => [m.messageId, m])).values()].sort(
    (a, b) =>
      Date.parse(a.timestamp || "") - Date.parse(b.timestamp || "") || 0,
  );
}
export function parseHistory(value: unknown) {
  const data = z
    .object({
      messages: z.array(messageSchema),
      paging: z.object({
        beforeMessageId: id.nullable(),
        hasMoreHistory: z.boolean(),
      }),
    })
    .parse(value);
  if (data.paging.hasMoreHistory && !data.paging.beforeMessageId)
    throw new Error("Missing history cursor");
  return {
    ...data,
    messages: [
      ...new Map(data.messages.map((m) => [m.messageId, m])).values(),
    ].reverse(),
  };
}
export const documentPath = (
  accountId: string,
  chatId: string,
  messageId: string,
) =>
  `/telegram/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/document?${new URLSearchParams({ accountId })}`;
