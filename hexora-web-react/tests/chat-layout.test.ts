import { describe, it, expect } from "vitest";
import {
  dayLabel,
  layoutMessages,
  listTime,
} from "../src/features/chat/message-layout";
import { conversationsSchema } from "../src/features/chat/contracts";

const at = (day: number, h: number, m: number) =>
  new Date(2026, 11, day, h, m).toISOString();
const msg = (id: string, senderId: string, createdAt: string) => ({
  id,
  senderId,
  createdAt,
});

describe("business chat message layout", () => {
  it("groups same-sender messages within five minutes on the same day", () => {
    const items = layoutMessages([
      msg("a", "u1", at(1, 10, 0)),
      msg("b", "u1", at(1, 10, 4)),
      msg("c", "u1", at(1, 10, 10)), // gap > 5 min starts a new group
      msg("d", "u2", at(1, 10, 11)), // sender change
      msg("e", "u2", at(2, 9, 0)), // new day: separator + new group
    ]);
    expect(items.map((i) => [i.message.id, i.startsGroup, i.endsGroup, !!i.day])).toEqual([
      ["a", true, false, true],
      ["b", false, true, false],
      ["c", true, true, false],
      ["d", true, true, false],
      ["e", true, true, true],
    ]);
  });
  it("never groups out-of-order timestamps", () => {
    const items = layoutMessages([
      msg("a", "u1", at(1, 10, 5)),
      msg("b", "u1", at(1, 10, 1)),
    ]);
    expect(items[1].startsGroup).toBe(true);
  });
  it("labels today and yesterday with Intl and other days with dates", () => {
    const now = new Date(2026, 11, 3, 12);
    expect(dayLabel(at(3, 9, 0), "en", now)).toBe("Today");
    expect(dayLabel(at(2, 9, 0), "es", now)).toBe("Ayer");
    expect(dayLabel(at(1, 9, 0), "en", now)).toMatch(/December 1/);
    expect(dayLabel(new Date(2025, 0, 5).toISOString(), "en", now)).toMatch(/2025/);
    expect(listTime(at(3, 9, 5), "en-GB", now)).toBe("09:05");
    expect(listTime(at(1, 9, 5), "en-GB", now)).toBe("1 Dec");
  });
  it("keeps conversations when a preview is malformed and parses valid previews", () => {
    const parsed = conversationsSchema.parse({
      conversations: [
        { id: "c1", title: "General", type: "general", lastMessage: { body: "Hi", createdAt: "2026-12-01T10:00:00Z", senderName: "Maria" } },
        { id: "c2", title: "Team", type: "custom", lastMessage: { createdAt: "not a date" } },
        { id: "c3", title: "Ops", type: "custom" },
      ],
    });
    expect(parsed.conversations).toHaveLength(3);
    expect(parsed.conversations[0].lastMessage?.body).toBe("Hi");
    expect(parsed.conversations[1].lastMessage).toBeUndefined();
  });
});
