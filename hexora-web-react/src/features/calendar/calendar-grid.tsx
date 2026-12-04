import { CalendarDraftEvent } from "./calendar-draft-event";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale } from "@/i18n";
import {
  calendarDays,
  localDate,
  overlapsDay,
  timedLayout,
  type CalendarEvent,
} from "./contracts";

const minuteHeight = 1.25;
export default function CalendarGrid({
  date,
  view,
  events,
  eventButton,
  onDate,
  onCreate,
  forecast,
}: {
  date: string;
  view: "month" | "week" | "day";
  events: CalendarEvent[];
  eventButton: (event: CalendarEvent) => ReactNode;
  onDate: (date: string) => void;
  onCreate?: (date: string, hour: number) => void;
  forecast: (day: Date) => ReactNode;
}) {
  const { t, locale } = useLocale();
  const [now, setNow] = useState(() => new Date());
  const scroll = useRef<HTMLDivElement>(null);
  const days = calendarDays(date, view);
  const timed = view !== "month";
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!timed || !scroll.current) return;
    const current = new Date();
    const hasToday = calendarDays(date, view).some(
      (day) => localDate(day) === localDate(current),
    );
    scroll.current.scrollTop = Math.max(
      0,
      (hasToday
        ? current.getHours() * 60 + current.getMinutes() - 120
        : 8 * 60) * minuteHeight,
    );
  }, [date, view, timed]);
  const heading = (day: Date) => (
    <div
      className="calendar-day-heading"
      data-today={localDate(day) === localDate(now) || undefined}
      data-selected={(view !== "day" && localDate(day) === date) || undefined}
    >
      <button
        className="calendar-day-label"
        onClick={() => onDate(localDate(day))}
        aria-label={new Intl.DateTimeFormat(locale, {
          dateStyle: "full",
        }).format(day)}
        aria-current={localDate(day) === localDate(now) ? "date" : undefined}
      >
        <span>
          {new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day)}
        </span>
        <strong>{day.getDate()}</strong>
      </button>
      {forecast(day)}
    </div>
  );
  if (!timed)
    return (
      <div
        className="calendar-grid-scroll"
        role="region"
        aria-label={t("calMonth")}
        tabIndex={0}
      >
        <div className="calendar-grid calendar-month">
          {days.map((day) => (
            <div
              key={localDate(day)}
              className="calendar-cell"
              data-outside={
                localDate(day).slice(0, 7) !== date.slice(0, 7) || undefined
              }
              data-today={localDate(day) === localDate(now) || undefined}
            >
              {heading(day)}
              <CalendarDraftEvent day={day} />
              {events
                .filter((event) => overlapsDay(event, day))
                .map(eventButton)}
            </div>
          ))}
        </div>
      </div>
    );
  const hasAllDay = events.some(
    (event) => event.allDay && days.some((day) => overlapsDay(event, day)),
  );
  return (
    <div
      className="calendar-grid-scroll calendar-time-scroll"
      ref={scroll}
      role="region"
      aria-label={t(view === "week" ? "calWeek" : "calDay")}
      tabIndex={0}
    >
      <div
        className={`calendar-time-grid calendar-${view}`}
        style={{
          // Narrow containers shrink the gutter and let all seven days fit (CSS variables).
          gridTemplateColumns: `var(--cal-gutter, 64px) repeat(${days.length}, minmax(var(--cal-col-min, ${view === "day" ? "180" : "100"}px), 1fr))`,
        }}
      >
        <div className="calendar-time-corner" />
        {days.map((day) => (
          <div className="calendar-column-heading" key={localDate(day)}>
            {heading(day)}
            <CalendarDraftEvent day={day} allDayOnly />
          </div>
        ))}
        {hasAllDay && (
          <>
            <div className="calendar-all-day-label">{t("calAllDay")}</div>
            {days.map((day) => (
              <div className="calendar-all-day" key={`all-${localDate(day)}`}>
                {events
                  .filter((event) => event.allDay && overlapsDay(event, day))
                  .map(eventButton)}
              </div>
            ))}
          </>
        )}
        <div className="calendar-time-gutter">
          {Array.from({ length: 24 }, (_, hour) => (
            <span key={hour} style={{ top: hour * 60 * minuteHeight }}>
              {String(hour).padStart(2, "0")}
              <span className="calendar-gutter-minutes">:00</span>
            </span>
          ))}
        </div>
        {days.map((day) => (
          <div
            className="calendar-cell calendar-time-column"
            key={`time-${localDate(day)}`}
            data-today={localDate(day) === localDate(now) || undefined}
          >
            <div className="calendar-timeline">
              {Array.from({ length: 24 }, (_, hour) =>
                onCreate ? (
                  <button
                    type="button"
                    className="calendar-hour calendar-slot"
                    key={hour}
                    style={{ top: hour * 60 * minuteHeight }}
                    aria-label={`${t("calNew")}: ${localDate(day)} ${String(hour).padStart(2, "0")}:00`}
                    onClick={() => onCreate(localDate(day), hour)}
                  />
                ) : (
                  <div
                    className="calendar-hour"
                    key={hour}
                    style={{ top: hour * 60 * minuteHeight }}
                  />
                ),
              )}
              {timedLayout(events, day).map(
                ({ event, start, end, lane, lanes }) => (
                  <div
                    key={event.id}
                    className="calendar-timed-event"
                    style={{
                      top: start * minuteHeight,
                      height:
                        Math.min(1440 - start, Math.max(30, end - start)) *
                        minuteHeight,
                      left: `${(lane / lanes) * 100}%`,
                      width: `${100 / lanes}%`,
                    }}
                  >
                    {eventButton(event)}
                  </div>
                ),
              )}
              <CalendarDraftEvent day={day} timed />
              {localDate(day) === localDate(now) && (
                <div
                  className="calendar-now"
                  role="img"
                  aria-label={`${t("calCurrentTime")}: ${new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(now)}`}
                  style={{
                    top:
                      (now.getHours() * 60 + now.getMinutes()) * minuteHeight,
                  }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
