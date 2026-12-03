import { z } from "zod";
const id = z.string().min(1);
export const topicOffsetSchema = z.object({
  offsetDate: z.number(),
  offsetMessageId: id,
  offsetMessageThreadId: id,
});
export type TopicOffset = z.infer<typeof topicOffsetSchema>;
const topicSchema = z.object({
  forumTopicId: id,
  chatId: id.nullish(),
  name: z.string().nullish(),
  isClosed: z.boolean().default(false),
  isHidden: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  isGeneral: z.boolean().default(false),
  unreadCount: z.number().int().nonnegative().default(0),
});
export function parseTopics(value: unknown, chatId: string) {
  const data = z
    .object({
      chatId: id,
      isForum: z.boolean(),
      topics: z.array(topicSchema),
      totalCount: z.number().int().nonnegative(),
      nextOffset: topicOffsetSchema.nullable(),
    })
    .parse(value);
  if (
    data.chatId !== chatId ||
    data.topics.some((t) => t.chatId && t.chatId !== chatId)
  )
    throw new Error("Topic scope mismatch");
  return data;
}
const count = z.number().int().nonnegative();
const exportSchema = z.object({
  id: id.optional(),
  _id: id.optional(),
  userId: id,
  telegramAccountId: id,
  chatId: id,
  status: z.enum([
    "queued",
    "running",
    "cancel_requested",
    "cancelled",
    "completed",
    "failed",
  ]),
  exportFormat: z.enum(["json", "jsonl"]),
  progress: z
    .object({
      messagesScanned: count.default(0),
      messagesExported: count.default(0),
      filesDownloaded: count.default(0),
      filesFailed: count.default(0),
    })
    .default({
      messagesScanned: 0,
      messagesExported: 0,
      filesDownloaded: 0,
      filesFailed: 0,
    }),
  error: z.object({ message: z.string().nullish() }).nullish(),
  output: z.object({ archiveName: z.string().nullish() }).nullish(),
});
export function parseExport(
  value: unknown,
  userId: string,
  accountId: string,
  chatId: string,
  expectedId?: string,
) {
  const data = z.object({ export: exportSchema }).parse(value).export;
  const jobId = data.id || data._id;
  if (
    !jobId ||
    (expectedId && jobId !== expectedId) ||
    data.userId !== userId ||
    data.telegramAccountId !== accountId ||
    data.chatId !== chatId
  )
    throw new Error("Export scope mismatch");
  return { ...data, id: jobId };
}
export const exportRunning = (status?: string) =>
  !!status && ["queued", "running", "cancel_requested"].includes(status);
export function exportPayload(
  values: Record<string, string>,
  accountId: string,
  chatId: string,
) {
  const limit = Number(values.limit || "10000");
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new Error("Invalid limit");
  const date = (value: string | undefined, end: boolean) => {
    if (!value) return undefined;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
    )
      throw new Error("Invalid date");
    return new Date(
      `${value}T${end ? "23:59:59.999" : "00:00:00"}`,
    ).toISOString();
  };
  if (values.from && values.to && values.from > values.to)
    throw new Error("Invalid range");
  return {
    accountId,
    chatId,
    exportFormat: values.format === "jsonl" ? "jsonl" : "json",
    messageLimit: limit,
    dateFrom: date(values.from, false),
    dateTo: date(values.to, true),
    mediaOnly: values.media === "true",
    documentsOnly: values.documents === "true",
    downloadFiles: values.files !== "false",
  };
}

export function topicReference(value: unknown): string | undefined {
  const parsed = z.object({ forumTopicId: id }).safeParse(value);
  return parsed.success ? parsed.data.forumTopicId : undefined;
}

export const topicName = (
  topic: { name?: string | null; isGeneral?: boolean; forumTopicId: string },
  untitled: string,
) => topic.name?.trim() || (topic.isGeneral ? "General" : untitled);

/** Matches Flutter's per-send limit; the server enforces its own limits as well. */
export const maxTelegramAttachments = 10;
export const maxTelegramFileBytes = 25 * 1024 * 1024;

type SendAttachment =
  | { kind: "file"; file: File }
  | { kind: "quotation"; id: string };
/**
 * Builds the existing Telegram send request. Plain text uses /messages; one
 * upload uses the single `file` field (some gateways reject a one-item batch);
 * several uploads or quotations use `files` plus JSON `presupuestoIds`.
 */
export function telegramSendRequest({
  accountId,
  chatId,
  topicId,
  text,
  replyToMessageId,
  attachments,
}: {
  accountId: string;
  chatId: string;
  topicId?: string;
  text: string;
  replyToMessageId?: string;
  attachments: SendAttachment[];
}): { path: string; body: unknown } {
  const base = `/telegram/chats/${encodeURIComponent(chatId)}`;
  const caption = text.trim();
  if (!attachments.length)
    return {
      path: `${base}/messages`,
      body: {
        accountId,
        text: caption,
        ...(replyToMessageId ? { replyToMessageId } : {}),
        ...(topicId ? { forumTopicId: topicId } : {}),
      },
    };
  const data = new FormData();
  data.set("accountId", accountId);
  if (caption) data.set("caption", caption);
  if (replyToMessageId) data.set("replyToMessageId", replyToMessageId);
  if (topicId) data.set("forumTopicId", topicId);
  const files = attachments.flatMap((a) => (a.kind === "file" ? [a.file] : []));
  const quotations = attachments.flatMap((a) =>
    a.kind === "quotation" ? [a.id] : [],
  );
  if (files.length === 1 && !quotations.length) data.set("file", files[0]);
  else {
    files.forEach((file) => data.append("files", file));
    if (quotations.length) data.set("presupuestoIds", JSON.stringify(quotations));
  }
  return { path: `${base}/documents`, body: data };
}
