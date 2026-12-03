import { z } from "zod";
const instant = z.string().datetime({ offset: true });
export const eventSchema = z
  .object({
    id: z.string().min(1).optional(),
    _id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    title: z.string(),
    startDate: instant,
    endDate: instant,
    description: z.string().nullish(),
    note: z.string().nullish(),
    type: z.string().optional(),
    clientId: z.string().nullish(),
    primaryServiceId: z.string().nullish(),
    visitServices: z
      .array(
        z.object({
          serviceId: z.string(),
          plannedMinutes: z.number().nullish(),
        }),
      )
      .optional(),
    status: z.string().nullish(),
    isDone: z.boolean().optional(),
    allDay: z.boolean().optional(),
    ownerId: z.string().nullish(),
    recipients: z.array(z.string()).optional(),
    localization: z.string().nullish(),
    reminderTime: z.number().nullish(),
    completionPhotos: z
      .array(
        z.object({ blobName: z.string(), photoType: z.string().optional() }),
      )
      .optional(),
    recurrenceRule: z.unknown().optional(),
    completionRequirements: z
      .object({
        minPhotos: z.number().optional(),
        requirePhotos: z.boolean().optional(),
        requireBeforeAfterPhotos: z.boolean().optional(),
      })
      .nullish(),
  })
  .refine(
    (v) =>
      !!(v.id || v._id) && Date.parse(v.endDate) >= Date.parse(v.startDate),
  )
  .transform((v) => ({ ...v, id: v.id || v._id! }));
export function parseAgenda(data: unknown, groupId: string) {
  const page = z
    .object({
      items: z.array(eventSchema),
      total: z.number().int().nonnegative(),
      hasMore: z.boolean(),
    })
    .parse(data);
  if (page.items.some((v) => v.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return page;
}
export function monthRange(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const [year, value] = month.split("-").map(Number);
  if (year < 1000 || year > 9998) return null;
  return {
    from: new Date(year, value - 1, 1).toISOString(),
    to: new Date(year, value, 1).toISOString(),
  };
}
export function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(year, value - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export type CalendarEvent = z.infer<typeof eventSchema>;
export function parseEvent(data: unknown, groupId: string) {
  const event = eventSchema.parse(data);
  if (event.groupId !== groupId) throw new Error("Business scope mismatch");
  return event;
}
export function parseTasks(data: unknown, groupId: string) {
  return z
    .array(eventSchema)
    .parse(data)
    .map((event) => parseEvent(event, groupId));
}
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function validDate(value: string) {
  return (
    Number(value.slice(0, 4)) >= 1000 &&
    Number(value.slice(0, 4)) <= 9998 &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    localDate(new Date(`${value}T12:00:00`)) === value
  );
}
export function calendarDays(value: string, view: string) {
  if (!validDate(value)) throw new Error("Invalid date");
  const start = new Date(`${value}T00:00:00`);
  if (view === "month") start.setDate(1);
  if (view === "month" || view === "week")
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from(
    { length: view === "month" ? 42 : view === "week" ? 7 : 1 },
    (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      return date;
    },
  );
}
export function visibleRange(value: string, view: string) {
  if (!["month", "week", "day"].includes(view))
    return monthRange(value.slice(0, 7))!;
  const days = calendarDays(value, view);
  const end = new Date(days[days.length - 1]);
  end.setDate(end.getDate() + 1);
  return { from: days[0].toISOString(), to: end.toISOString() };
}
export function overlapsDay(event: CalendarEvent, day: Date) {
  const end = new Date(day);
  end.setDate(end.getDate() + 1);
  return (
    Date.parse(event.startDate) < end.getTime() &&
    (Date.parse(event.endDate) > day.getTime() ||
      (event.startDate === event.endDate &&
        Date.parse(event.startDate) >= day.getTime()))
  );
}
export function timedLayout(events: CalendarEvent[], day: Date) {
  const next = new Date(day);
  next.setDate(next.getDate() + 1);
  const minute = (iso: string) => {
    const d = new Date(iso);
    return d.getHours() * 60 + d.getMinutes();
  };
  const items = events
    .filter((e) => !e.allDay && overlapsDay(e, day))
    .map((event) => ({
      event,
      start:
        Date.parse(event.startDate) < day.getTime()
          ? 0
          : minute(event.startDate),
      end:
        Date.parse(event.endDate) >= next.getTime()
          ? 1440
          : minute(event.endDate),
      lane: 0,
      lanes: 1,
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let group: typeof items = [];
  let ends: number[] = [];
  let groupEnd = 0;
  function flush() {
    for (const item of group) item.lanes = ends.length;
    group = [];
    ends = [];
  }
  for (const item of items) {
    if (item.start >= groupEnd) flush();
    let lane = ends.findIndex((end) => end <= item.start);
    if (lane < 0) lane = ends.length;
    item.lane = lane;
    ends[lane] = Math.max(item.end, item.start + 30);
    groupEnd = Math.max(...ends);
    group.push(item);
  }
  flush();
  return items;
}

export function hasCompletionEvidence(event: CalendarEvent) {
  const requirement = event.completionRequirements;
  if (!requirement?.requirePhotos && !requirement?.requireBeforeAfterPhotos)
    return true;
  const photos = event.completionPhotos ?? [];
  return (
    photos.length >= (requirement.minPhotos ?? 1) &&
    (!requirement.requireBeforeAfterPhotos ||
      (photos.some((p) => p.photoType === "before") &&
        photos.some((p) => p.photoType === "after")))
  );
}

/** ISO week number, calculated from civil dates without DST-sensitive durations. */
export function isoWeek(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const first = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - first.getTime()) / 86400000 + 1) / 7);
}
