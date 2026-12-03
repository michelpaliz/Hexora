import { expect, it } from "vitest";
import { parseMessages } from "../src/features/chat/contracts";
it("rejects foreign conversation messages and missing pagination cursors", () => {
  const message = {
    id: "m",
    conversationId: "other",
    senderId: "u",
    senderName: "Member",
    body: "private",
    createdAt: "2026-12-02T12:00:00Z",
    isDeleted: false,
  };
  expect(() =>
    parseMessages(
      { messages: [message], hasMore: false, nextCursor: null },
      "c",
    ),
  ).toThrow("Conversation scope mismatch");
  expect(() =>
    parseMessages({ messages: [], hasMore: true, nextCursor: null }, "c"),
  ).toThrow("Missing cursor");
});
