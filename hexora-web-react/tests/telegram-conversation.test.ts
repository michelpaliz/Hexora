import { describe, expect, it } from "vitest";
import {
  documentInfo,
  isOwnMessage,
  parseHistory,
  parseNewer,
  replyInfo,
  sharesRun,
} from "../src/features/telegram/contracts";
import {
  telegramSendRequest,
  topicName,
} from "../src/features/telegram/action-contracts";

const message = (patch: Record<string, unknown> = {}) =>
  parseHistory({
    messages: [
      {
        messageId: "1",
        timestamp: "2026-12-01T10:00:00Z",
        sender: { id: "user42", type: "user", displayName: "Ana" },
        text: "Hola",
        messageType: "messageText",
        ...patch,
      },
    ],
    paging: { beforeMessageId: null, hasMoreHistory: false },
  }).messages[0];

describe("Telegram conversation contracts", () => {
  it("treats only the connected user's sender id as outgoing", () => {
    expect(isOwnMessage(message(), "42")).toBe(true);
    expect(isOwnMessage(message(), 43)).toBe(false);
    expect(isOwnMessage(message(), null)).toBe(false);
    expect(
      isOwnMessage(message({ sender: { id: "42", type: "chat" } }), "42"),
    ).toBe(false);
  });

  it("groups same-sender runs within five minutes, never forwards", () => {
    const a = message();
    expect(sharesRun(a, message({ messageId: "2", timestamp: "2026-12-01T10:04:00Z" }))).toBe(true);
    expect(sharesRun(a, message({ messageId: "2", timestamp: "2026-12-01T10:06:00Z" }))).toBe(false);
    expect(
      sharesRun(a, message({ messageId: "2", forwardInfo: { sourceName: "X" } })),
    ).toBe(false);
  });

  it("describes documents without trusting message URLs", () => {
    const doc = documentInfo(
      message({
        text: null,
        messageType: "messageDocument",
        media: { fileName: "worker-hours.pdf" },
        attachments: [{ downloadUrl: "https://untrusted.invalid/x" }],
      }),
    );
    expect(doc).toMatchObject({ name: "worker-hours.pdf", isPdf: true, kind: "pdf", downloadable: true });
    expect(JSON.stringify(doc)).not.toContain("untrusted");
    expect(documentInfo(message())).toBeUndefined();
  });

  it("keeps malformed optional metadata from hiding the message", () => {
    const m = message({ replyTo: "broken", editTimestamp: "not-a-date" });
    expect(replyInfo(m)).toBeUndefined();
    expect(m.editTimestamp).toBeNull();
    expect(replyInfo(message({ replyTo: { messageId: 7, displayName: "Ana" } }))).toMatchObject({ messageId: "7" });
  });

  it("returns newer messages once, chronologically", () => {
    const rows = parseNewer({
      messages: [
        { messageId: "3", timestamp: "2026-12-01T10:03:00Z" },
        { messageId: "2", timestamp: "2026-12-01T10:02:00Z" },
        { messageId: "3", timestamp: "2026-12-01T10:03:00Z" },
      ],
    });
    expect(rows.map((m) => m.messageId)).toEqual(["2", "3"]);
  });

  it("names untitled and general topics", () => {
    expect(topicName({ forumTopicId: "1", name: "", isGeneral: true }, "Untitled")).toBe("General");
    expect(topicName({ forumTopicId: "2", name: null }, "Untitled")).toBe("Untitled");
  });
});

describe("telegramSendRequest", () => {
  const base = { accountId: "a1", chatId: "-1", text: " hi " };
  it("sends text as JSON with optional reply and topic", () => {
    expect(telegramSendRequest({ ...base, attachments: [] })).toEqual({
      path: "/telegram/chats/-1/messages",
      body: { accountId: "a1", text: "hi" },
    });
    expect(
      telegramSendRequest({ ...base, topicId: "5", replyToMessageId: "9", attachments: [] }).body,
    ).toEqual({ accountId: "a1", text: "hi", replyToMessageId: "9", forumTopicId: "5" });
  });

  it("uses the single file field for one upload", () => {
    const file = new File(["%PDF-"], "a.pdf");
    const body = telegramSendRequest({ ...base, attachments: [{ kind: "file", file }] }).body as FormData;
    expect(body.get("file")).toBeInstanceOf(File);
    expect(body.getAll("files")).toEqual([]);
    expect(body.get("caption")).toBe("hi");
  });

  it("batches several uploads and quotations", () => {
    const body = telegramSendRequest({
      ...base,
      topicId: "5",
      attachments: [
        { kind: "file", file: new File(["a"], "a.pdf") },
        { kind: "quotation", id: "q1" },
      ],
    }).body as FormData;
    expect(body.get("file")).toBeNull();
    expect(body.getAll("files")).toHaveLength(1);
    expect(body.get("presupuestoIds")).toBe('["q1"]');
    expect(body.get("forumTopicId")).toBe("5");
  });
});
