/** Presentation helpers for Business Chat; they never alter message data. */
export const GROUP_WINDOW_MS = 5 * 60_000;

type Row = { id: string; senderId: string; createdAt: string };
export type LaidOutMessage<T extends Row> = {
  message: T;
  /** Local calendar day key when a date separator precedes this message. */
  day?: string;
  startsGroup: boolean;
  endsGroup: boolean;
};

function dayKey(value: string) {
  const d = new Date(value);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Groups consecutive messages from the same sender on the same local day
 * within a short interval; separators start a new group.
 */
export function layoutMessages<T extends Row>(
  rows: T[],
  windowMs = GROUP_WINDOW_MS,
): LaidOutMessage<T>[] {
  const items = rows.map((message, index) => {
    const previous = rows[index - 1];
    const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
    const continues =
      !!previous &&
      !newDay &&
      previous.senderId === message.senderId &&
      Date.parse(message.createdAt) - Date.parse(previous.createdAt) <= windowMs &&
      Date.parse(message.createdAt) >= Date.parse(previous.createdAt);
    return {
      message,
      day: newDay ? dayKey(message.createdAt) : undefined,
      startsGroup: !continues,
      endsGroup: true,
    };
  });
  for (let i = 0; i < items.length - 1; i++)
    items[i].endsGroup = items[i + 1].startsGroup;
  return items;
}

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today"/"Yesterday" via Intl, otherwise a locale-aware date. */
export function dayLabel(value: string, locale: string, now = new Date()) {
  const date = new Date(value);
  const diff = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (diff === 0 || diff === 1) {
    const text = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-diff, "day");
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  }
  return new Intl.DateTimeFormat(locale, {
    weekday: diff < 7 && diff > 0 ? "long" : undefined,
    day: "numeric",
    month: "long",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  }).format(date);
}

/** Compact conversation-list timestamp: time today, short date otherwise. */
export function listTime(value: string, locale: string, now = new Date()) {
  const date = new Date(value);
  if (startOfDay(date) === startOfDay(now))
    return new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(date);
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "2-digit",
  }).format(date);
}
