import { expect, it } from "vitest";
import {
  exportPayload,
  exportRunning,
  parseExport,
  parseTopics,
} from "../src/features/telegram/action-contracts";
it("validates export filters and inclusive local dates without inventing formats", () => {
  const body = exportPayload(
    {
      from: "2026-12-01",
      to: "2026-12-02",
      limit: "1000",
      format: "jsonl",
      files: "false",
    },
    "a",
    "c",
  );
  expect(body).toMatchObject({
    accountId: "a",
    chatId: "c",
    messageLimit: 1000,
    exportFormat: "jsonl",
    downloadFiles: false,
  });
  expect(new Date(body.dateTo!).getHours()).toBe(23);
  expect(() => exportPayload({ limit: "1.5" }, "a", "c")).toThrow();
  expect(() => exportPayload({ from: "2026-02-31" }, "a", "c")).toThrow();
  expect(() =>
    exportPayload({ from: "2026-12-03", to: "2026-12-02" }, "a", "c"),
  ).toThrow();
});
it("unwraps server jobs and rejects foreign owners, chats, accounts and identifiers", () => {
  const value = {
    export: {
      _id: "e",
      userId: "u",
      telegramAccountId: "a",
      chatId: "c",
      status: "cancel_requested",
      exportFormat: "json",
      progress: {
        messagesScanned: 12,
        messagesExported: 4,
        filesDownloaded: 1,
        filesFailed: 0,
      },
    },
  };
  expect(parseExport(value, "u", "a", "c", "e").id).toBe("e");
  for (const args of [
    ["other", "a", "c", "e"],
    ["u", "other", "c", "e"],
    ["u", "a", "other", "e"],
    ["u", "a", "c", "other"],
  ])
    expect(() =>
      parseExport(value, ...(args as [string, string, string, string])),
    ).toThrow();
  expect(exportRunning("cancel_requested")).toBe(true);
  expect(exportRunning("completed")).toBe(false);
});
it("validates topic scope, flags and continuation cursors", () => {
  const value = {
    chatId: "c",
    isForum: true,
    topics: [{ forumTopicId: "1", name: "General", isClosed: true }],
    totalCount: 2,
    nextOffset: {
      offsetDate: 12,
      offsetMessageId: "34",
      offsetMessageThreadId: "1",
    },
  };
  expect(parseTopics(value, "c").topics[0].isClosed).toBe(true);
  expect(() => parseTopics(value, "other")).toThrow();
  expect(() =>
    parseTopics(
      { ...value, topics: [{ forumTopicId: "1", chatId: "other" }] },
      "c",
    ),
  ).toThrow();
  expect(() => parseTopics({ ...value, nextOffset: {} }, "c")).toThrow();
});
