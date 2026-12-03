import { describe, it, expect } from "vitest";
import {
  parseNotifications,
  isImportant,
} from "../src/features/notifications/contracts";
import {
  notificationTitle,
  notificationMessage,
  notificationSummary,
} from "../src/features/notifications/presentation";
const item = {
  _id: "n1",
  recipientId: "u1",
  groupId: "g1",
  isRead: false,
  fallbackMessage: "Message",
};
describe("notifications contracts", () => {
  it("preserves unread state and missing dates", () => {
    const [result] = parseNotifications([item], "u1", "g1");
    expect(result.isRead).toBe(false);
    expect(result.timestamp).toBeUndefined();
  });
  it("rejects another recipient or business", () => {
    expect(() => parseNotifications([item], "u2", "g1")).toThrow();
    expect(() => parseNotifications([item], "u1", "g2")).toThrow();
    expect(() =>
      parseNotifications([{ ...item, args: { groupId: "g2" } }], "u1", "g1"),
    ).toThrow();
  });
  it("localizes recurring draft metadata without changing read state", () => {
    const [result] = parseNotifications(
      [
        {
          ...item,
          titleKey: "notification.recurringInvoice.draftCreated.title",
          args: {
            clientName: "Fercamar",
            seriesName: "Maintenance",
            amount: 0,
            currency: "EUR",
          },
        },
      ],
      "u1",
      "g1",
    );
    expect(notificationTitle(result, "es")).toBe(
      "Borrador de factura recurrente creado",
    );
    expect(notificationMessage(result, "es")).toContain("Fercamar");
    expect(notificationSummary(result, "es")).toContain("0,00");
    expect(result.isRead).toBe(false);
  });
  it("recognizes existing numeric and named high priorities", () => {
    expect(isImportant(2)).toBe(true);
    expect(isImportant("high")).toBe(true);
    expect(isImportant(1)).toBe(false);
  });
});
