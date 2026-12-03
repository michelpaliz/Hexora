import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { overlapsDay } from "./contracts";

/** A local-only overlay. It never participates in saved event queries or actions. */
export function CalendarDraftEvent({
  day,
  timed = false,
  allDayOnly = false,
}: {
  day: Date;
  timed?: boolean;
  allDayOnly?: boolean;
}) {
  const draft = useWorkspace((s) => s.calendarDraft);
  const { locale, t } = useLocale();
  if (!draft || draft.loading === "true") return null;
  const start = new Date(draft.startDate),
    end = new Date(draft.endDate);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start)
    return null;
  if (
    !overlapsDay(
      {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      } as Parameters<typeof overlapsDay>[0],
      day,
    )
  )
    return null;
  const midnight = new Date(day);
  midnight.setHours(0, 0, 0, 0);
  const startMinute = Math.max(
    0,
    (start.getTime() - midnight.getTime()) / 60000,
  );
  const endMinute = Math.min(
    1440,
    (end.getTime() - midnight.getTime()) / 60000,
  );
  const allDay = draft.allDay === "true";
  if ((allDayOnly && !allDay) || (timed && allDay)) return null;
  return (
    <div
      className={`calendar-draft-event ${timed ? "calendar-draft-timed" : ""}`}
      style={
        timed
          ? {
              top: startMinute * 1.25,
              minHeight: 36,
              height: Math.max(30, endMinute - startMinute) * 1.25,
            }
          : undefined
      }
    >
      <strong>{draft.title || t("calNew")}</strong>
      <span>
        {locale === "es" ? "Sin guardar" : "Unsaved"} ·{" "}
        {allDay
          ? t("calAllDay")
          : `${start.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}–${end.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`}
      </span>
    </div>
  );
}
