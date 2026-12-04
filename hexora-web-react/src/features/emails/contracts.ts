import { z } from "zod";

const address = z
  .union([
    z.string(),
    z.object({
      address: z.string().optional(),
      email: z.string().optional(),
      name: z.string().nullish(),
    }),
  ])
  .transform((v) =>
    typeof v === "string"
      ? v
      : [v.name, v.address ?? v.email].filter(Boolean).join(" · "),
  );
const addresses = z
  .union([z.array(address), address])
  .nullish()
  .transform((v) => (Array.isArray(v) ? v.join(", ") : (v ?? "")));
export const messageSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    messageId: z.string().optional(),
    groupId: z.string().optional(),
    subject: z.string().nullish(),
    from: address.nullish(),
    from_address: address.nullish(),
    fromAddress: address.nullish(),
    to: addresses,
    to_address: addresses,
    reply_to: z.string().nullish(),
    folder: z.string().optional(),
    attachments: z
      .array(
        z.object({
          id: z.string().min(1),
          filename: z.string(),
          size: z.number().nonnegative().optional(),
          content_type: z.string().nullish(),
        }),
      )
      .default([]),
    date: z.string().nullish(),
    received_at: z.string().nullish(),
    sent_at: z.string().nullish(),
    createdAt: z.string().nullish(),
    snippet: z.string().nullish(),
    preview: z.string().nullish(),
    text_body: z.string().nullish(),
    textBody: z.string().nullish(),
    html_body: z.string().nullish(),
    htmlBody: z.string().nullish(),
    unread: z.boolean().optional(),
    isUnread: z.boolean().optional(),
    is_unread: z.boolean().optional(),
    read: z.boolean().optional(),
  })
  .transform((v) => ({
    id: v.id || v._id || v.messageId || "",
    groupId: v.groupId,
    subject: v.subject ?? "",
    from: v.from ?? v.from_address ?? v.fromAddress ?? "",
    to: v.to || v.to_address,
    replyTo: v.reply_to || "",
    folder: v.folder,
    attachments: v.attachments,
    html: v.html_body || v.htmlBody || "",
    date: v.date ?? v.received_at ?? v.sent_at ?? v.createdAt,
    snippet: v.snippet ?? v.preview ?? "",
    text: v.text_body ?? v.textBody ?? "",
    htmlOnly: !!(v.html_body || v.htmlBody) && !(v.text_body || v.textBody),
    unread:
      v.unread ??
      v.isUnread ??
      v.is_unread ??
      (v.read === undefined ? false : !v.read),
  }));

export function parseMessage(raw: unknown, groupId: string) {
  const message = messageSchema.parse(raw);
  if (
    !message.id ||
    (message.groupId !== undefined && message.groupId !== groupId)
  )
    throw new Error("Invalid mail scope or identity");
  return message;
}
export function parseMailPage(raw: unknown, groupId: string) {
  if (Array.isArray(raw))
    return {
      items: raw.map((v) => parseMessage(v, groupId)),
      nextCursor: null,
    };
  const root = z.record(z.string(), z.unknown()).parse(raw);
  const items = z
    .array(z.unknown())
    .parse(root.items ?? root.messages ?? root.results ?? root.data);
  const cursor = z
    .string()
    .nullish()
    .parse(
      root.nextCursor ??
        root.next_cursor ??
        root.cursor ??
        root.next ??
        root.nextPageCursor,
    );
  return {
    items: items.map((v) => parseMessage(v, groupId)),
    nextCursor: cursor || null,
  };
}

export const threadSchema = z.object({
  threadKey: z.string().min(1),
  latestMessageId: z.string().min(1),
  latestDate: z.string().nullish(),
  subject: z.string().nullish(),
  participants: z.array(z.string()),
  unreadCount: z.number().int().nonnegative(),
  messageCount: z.number().int().positive(),
  important: z.boolean().optional(),
});
export const threadsSchema = z.object({
  results: z.array(threadSchema),
  nextCursor: z.string().nullable(),
});
export function parseThread(value: unknown, groupId: string, key: string) {
  const data = z
    .object({ threadKey: z.string(), messages: z.array(z.unknown()) })
    .parse(value);
  if (data.threadKey !== key) throw new Error("Thread scope mismatch");
  return data.messages.map((v) => parseMessage(v, groupId));
}
export const accountSchema = z.object({
  configured: z.boolean(),
  groupId: z.string(),
  emailAddress: z.string().optional(),
  displayName: z.string().optional(),
  imapHost: z.string().optional(),
  imapPort: z.number().int().optional(),
  imapSecure: z.boolean().optional(),
  imapUser: z.string().optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.number().int().optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().optional(),
});
export function parseAccount(value: unknown, groupId: string) {
  const data = accountSchema.parse(value);
  if (data.groupId !== groupId) throw new Error("Mailbox scope mismatch");
  return data;
}
export const stationerySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  subject: z.string().nullish(),
  text: z.string().nullish(),
  html: z.string().nullish(),
  isDefault: z.boolean(),
  documentType: z.enum(["invoice", "receipt", "presupuesto"]).nullish(),
  documentMode: z.enum(["single", "multiple"]).nullish(),
  locale: z.enum(["en", "es"]).nullish(),
  category: z.string().nullish(),
  isSystemDefault: z.boolean().optional(),
});
export const stationeryListSchema = z.object({
  items: z.array(stationerySchema),
  systemDefault: stationerySchema.nullish(),
});
export const outgoingAttachmentSchema = z.object({
  storageKey: z.string(),
  filename: z.string(),
  contentType: z.string(),
  size: z.number().nonnegative(),
});
export function recipients(value: string, required = false) {
  const items = value
    .split(/[;,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    (required && !items.length) ||
    items.some((s) => !z.email().safeParse(s).success)
  )
    throw new Error("Invalid recipients");
  return [...new Set(items)];
}
export function mailHtmlDocument(html: string, remoteImages = false) {
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:${remoteImages ? " https:" : ""}; form-action 'none'; base-uri 'none'"><style>body{font:15px system-ui;overflow-wrap:anywhere;margin:12px}img,table{max-width:100%}pre{white-space:pre-wrap}</style></head><body>${html}</body></html>`;
}
export function storageUploadUrl(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".blob.core.windows.net") ||
    url.username ||
    url.password
  )
    throw new Error("Untrusted storage URL");
  return url.href;
}
export type MailMessage = ReturnType<typeof parseMessage>;
