import { expect, it } from "vitest";
import {
  parseAccounts,
  parseChats,
  parseHistory,
  documentPath,
  accountReady,
} from "../src/features/telegram/contracts";
it("rejects accounts and chats belonging to another user or account", () => {
  const account = {
    id: "a1",
    userId: "u1",
    status: "active",
    session: { isAuthorized: true },
  };
  expect(accountReady(parseAccounts({ accounts: [account] }, "u1")[0])).toBe(
    true,
  );
  expect(accountReady({ ...account, session: null })).toBe(false);
  expect(() => parseAccounts({ accounts: [account] }, "u2")).toThrow();
  const chat = {
    chatId: "-123",
    userId: "u1",
    telegramAccountId: "a1",
    isAccessible: true,
  };
  expect(parseChats({ chats: [chat] }, "u1", "a1")).toHaveLength(1);
  expect(() => parseChats({ chats: [chat] }, "u1", "a2")).toThrow();
  expect(() => parseChats({ chats: [chat] }, "u2", "a1")).toThrow();
  expect(
    parseChats({ chats: [{ ...chat, isAccessible: false }] }, "u1", "a1"),
  ).toEqual([]);
});
it("preserves string IDs, chronological history, missing text and valid cursors", () => {
  const page = parseHistory({
    messages: [
      { messageId: "9007199254740993", messageType: "messagePhoto" },
      { messageId: "1", text: "older" },
    ],
    paging: { beforeMessageId: "1", hasMoreHistory: true },
  });
  expect(page.messages.map((m) => m.messageId)).toEqual([
    "1",
    "9007199254740993",
  ]);
  expect(page.messages[1].text).toBeUndefined();
  expect(() =>
    parseHistory({
      messages: [],
      paging: { beforeMessageId: null, hasMoreHistory: true },
    }),
  ).toThrow();
  expect(() =>
    parseHistory({
      messages: [{ messageId: "1", timestamp: "bad" }],
      paging: { beforeMessageId: null, hasMoreHistory: false },
    }),
  ).toThrow();
});
it("constructs same-origin document paths from scope instead of remote download URLs", () => {
  expect(documentPath("a1", "-123", "9007199254740993")).toBe(
    "/telegram/chats/-123/messages/9007199254740993/document?accountId=a1",
  );
  expect(documentPath("a&b", "a/b", "x?y")).toContain(
    "a%2Fb/messages/x%3Fy/document?accountId=a%26b",
  );
});

import { selectAccount } from "../src/features/telegram/contracts";
it("defaults to an authorized account and recovers a removed saved account", () => {
  const accounts = parseAccounts(
    {
      accounts: [
        { id: "old", userId: "u1", status: "disconnected", session: null },
        {
          id: "ready",
          userId: "u1",
          status: "active",
          session: { isAuthorized: true },
        },
      ],
    },
    "u1",
  );
  expect(selectAccount(accounts, "")?.id).toBe("ready");
  expect(selectAccount(accounts, "removed")?.id).toBe("ready");
  expect(selectAccount(accounts, "old")?.id).toBe("old");
  expect(selectAccount([], "removed")).toBeUndefined();
});
