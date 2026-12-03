import type { Series } from "./contracts";

export function recurrenceFrequency(
  frequency: Series["frequency"],
  interval: number,
  locale: string,
) {
  const es = locale.startsWith("es");
  const units = {
    daily: ["día", "días", "day", "days"],
    weekly: ["semana", "semanas", "week", "weeks"],
    monthly: ["mes", "meses", "month", "months"],
    bimensual: ["mes", "meses", "month", "months"],
    trimestral: ["mes", "meses", "month", "months"],
    yearly: ["año", "años", "year", "years"],
  }[frequency];
  const count =
    interval *
    (frequency === "bimensual" ? 2 : frequency === "trimestral" ? 3 : 1);
  return count === 1
    ? `${es ? "Cada" : "Every"} ${units[es ? 0 : 2]}`
    : `${es ? "Cada" : "Every"} ${count} ${units[es ? 1 : 3]}`;
}

// Schedule dates are calendar dates; do not shift them across time zones.
export function recurrenceCalendarDate(
  value: string | null | undefined,
  locale: string,
) {
  if (!value) return "—";
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)))
    return "—";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}
