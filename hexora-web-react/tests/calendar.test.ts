import { describe, expect, it } from "vitest";
import {
  monthRange,
  parseAgenda,
  shiftMonth,
} from "../src/features/calendar/contracts";
const event = {
  id: "base-2026-03-01",
  _id: "base",
  groupId: "g1",
  title: "Visit",
  startDate: "2026-03-01T10:00:00Z",
  endDate: "2026-03-01T11:00:00Z",
};
const page = { items: [event], total: 1, hasMore: false };
describe("calendar wire contract", () => {
  it("preserves server occurrence IDs instead of collapsing a recurring series", () => {
    expect(parseAgenda(page, "g1").items[0].id).toBe(event.id);
  });
  it("rejects other businesses and malformed dates or ranges", () => {
    expect(() => parseAgenda(page, "g2")).toThrow();
    for (const patch of [
      { startDate: "bad" },
      { endDate: "2026-02-01T10:00:00Z" },
      { groupId: undefined },
    ]) {
      expect(() =>
        parseAgenda({ ...page, items: [{ ...event, ...patch }] }, "g1"),
      ).toThrow();
    }
  });
  it("builds exclusive local month boundaries and handles year transitions", () => {
    const range = monthRange("2026-03")!;
    expect(new Date(range.from).getDate()).toBe(1);
    expect(new Date(range.from).getMonth()).toBe(2);
    expect(new Date(range.to).getMonth()).toBe(3);
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthRange("2026-13")).toBeNull();
    expect(monthRange("")).toBeNull();
  });
});

import {
  calendarDays,
  visibleRange,
  overlapsDay,
  timedLayout,
  parseTasks,
} from "../src/features/calendar/contracts";
import { checkedPayload } from "../src/features/calendar/planning-contracts";
describe("calendar views and proposals", () => {
  it("uses Monday weeks, includes adjacent month days and rejects impossible dates", () => {
    const days = calendarDays("2026-03-01", "month");
    expect(days).toHaveLength(42);
    expect(days[0].getDay()).toBe(1);
    expect(days[0].getMonth()).toBe(1);
    expect(calendarDays("2026-12-02", "week")).toHaveLength(7);
    expect(() => calendarDays("2026-02-31", "day")).toThrow();
    const range = visibleRange("2026-03-29", "day");
    expect(new Date(range.to).getDate()).toBe(30);
  });
  it("excludes midnight endings from the following day and separates overlapping events", () => {
    const day = new Date(2026, 2, 1);
    const make = (id: string, start: number, end: number) => ({
      ...event,
      id,
      startDate: new Date(2026, 2, 1, start).toISOString(),
      endDate: new Date(2026, 2, 1, end).toISOString(),
    });
    expect(overlapsDay(make("a", 0, 24), new Date(2026, 2, 2))).toBe(false);
    const layout = timedLayout(
      [make("a", 9, 11), make("b", 10, 12), make("c", 12, 13)],
      day,
    );
    expect(layout.map((v) => [v.lane, v.lanes])).toEqual([
      [0, 2],
      [1, 2],
      [0, 1],
    ]);
  });
  it("rejects cross-business tasks and proposal writes", () => {
    expect(() => parseTasks([event], "g2")).toThrow();
    expect(() => checkedPayload(event, "g2")).toThrow();
    expect(() =>
      checkedPayload({ ...event, endDate: event.startDate }, "g1"),
    ).toThrow();
    expect(
      checkedPayload({ ...event, operation: "update_event" }, "g1").operation,
    ).toBe("update_event");
  });
});

import { isoWeek } from "../src/features/calendar/contracts";
it("uses ISO week numbers across year boundaries", () => {
  expect(isoWeek("2026-12-02")).toBe(49);
  expect(isoWeek("2021-01-01")).toBe(53);
  expect(isoWeek("2021-01-04")).toBe(1);
  expect(isoWeek("2025-12-29")).toBe(1);
});
