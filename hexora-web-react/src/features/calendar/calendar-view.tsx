import { confirmMessage } from "@/components/confirmation";
import { newEventDraft } from "./new-event-draft";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import {
  RefreshCw as ToolbarRefreshIcon,
  Plus as ToolbarPlusIcon,
} from "lucide-react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  Columns3,
  List,
  Rows3,
  Infinity as AllUsers,
} from "lucide-react";
import { lazy, Suspense, useState, useRef, useEffect } from "react";
import { useBusiness } from "@/app/business-context";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { weatherSchema } from "@/components/workspace-bottom-bar";
import { flutterUrl, useSession } from "@/app/session";
import { Button } from "@/components/ui/button";
import { State, EditingSurface } from "@/components/surfaces";
import { ApiError } from "@/services/api";
import {
  calendarDays,
  localDate,
  visibleRange,
  hasCompletionEvidence,
  validDate,
  shiftMonth,
  type CalendarEvent,
} from "./contracts";
import {
  useCalendarAccess,
  useCalendarEvents,
  useTasks,
  useCalendarMutation,
} from "./use-calendar";
import "./calendar.css";
import CalendarGrid from "./calendar-grid";
import { useCalendarMembers } from "./calendar-options";
import { entityId } from "@/services/contracts";
import { isoWeek } from "./contracts";
const EventEvidence = lazy(() => import("./event-evidence"));
const BusinessHours = lazy(() => import("./business-hours"));
const EventEditor = lazy(() => import("./event-editor"));
const CalendarPlanning = lazy(() => import("./calendar-planning"));
const views = {
  day: "calDay",
  week: "calWeek",
  month: "calMonth",
  agenda: "calAgenda",
  upcoming: "calUpcoming",
  completed: "calCompleted",
  tasks: "calTasks",
  planning: "calPlan",
  hours: "calHours",
} as const;
export default function CalendarView() {
  const { canRead } = useBusiness();
  const { t } = useLocale();
  return canRead ? <CalendarWorkspace /> : <State>{t("denied")}</State>;
}
function CalendarWorkspace() {
  const { t, locale } = useLocale();
  const access = useCalendarAccess();
  const { user } = useSession();
  const filters = useWorkspace((s) => s.calendarFilters),
    setFilters = useWorkspace((s) => s.setCalendarFilters);
  const draft = useWorkspace((s) =>
      s.calendarDraft
        ? s.calendarDraft.editorKey || s.calendarDraft.id || "new"
        : null,
    ),
    setDraft = useWorkspace((s) => s.setCalendarDraft);
  const weather = useQuery({
    queryKey: ["business", access.scope, "calendarWeather", user.location],
    enabled: !!user.location && filters.weather !== false,
    queryFn: async ({ signal }) =>
      weatherSchema.parse(
        await api.request(
          `/weather/${encodeURIComponent(user.location!)}?days=14`,
          { signal },
        ),
      ),
    staleTime: 600000,
  });
  const members = useCalendarMembers();
  const view = filters.view ?? "week",
    date =
      filters.date ??
      (filters.month === localDate().slice(0, 7)
        ? localDate()
        : `${filters.month}-01`);
  const [selectedRecord, setSelected] = useState<CalendarEvent | null>(null);
  const range = visibleRange(date, view),
    events = useCalendarEvents(
      range,
      view !== "tasks" && view !== "planning" && view !== "hours",
    );
  const tasks = useTasks(
    filters.status ?? "pending",
    filters.mine ?? false,
    view === "tasks",
  );
  const mutation = useCalendarMutation();
  const query = view === "tasks" ? tasks : events;
  const detailRef = useRef<HTMLElement>(null);
  const eventTrigger = useRef<HTMLButtonElement>(null);
  const closeDetails = () => {
    setSelected(null);
    requestAnimationFrame(() => {
      if (eventTrigger.current?.isConnected) eventTrigger.current.focus();
    });
  };
  useEffect(() => {
    if (selectedRecord) detailRef.current?.focus();
  }, [selectedRecord]);
  const selected =
    query.data?.find((event) => event.id === selectedRecord?.id) ?? null;
  const format = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  const update = (patch: Partial<typeof filters>) => {
    setSelected(null);
    setFilters({ ...patch, page: 0 });
  };
  const chooseDate = (value: string) => {
    if (validDate(value)) update({ date: value, month: value.slice(0, 7) });
  };
  function move(delta: number) {
    if (view === "month" || !["week", "day"].includes(view))
      chooseDate(`${shiftMonth(date.slice(0, 7), delta)}-01`);
    else {
      const d = new Date(`${date}T12:00:00`);
      d.setDate(d.getDate() + delta * (view === "week" ? 7 : 1));
      chooseDate(localDate(d));
    }
  }
  const rows = (query.data ?? []).filter((event) => {
    const done = event.isDone === true;
    return (
      (!(view === "completed") || done) &&
      (!(view === "upcoming") ||
        (!done && Date.parse(event.endDate) >= Date.now())) &&
      (!(filters.mine ? access.userId : filters.assignee) ||
        event.ownerId === (filters.mine ? access.userId : filters.assignee) ||
        event.recipients?.includes(
          (filters.mine ? access.userId : filters.assignee)!,
        )) &&
      `${event.title} ${event.description ?? ""} ${event.note ?? ""}`
        .toLocaleLowerCase(locale)
        .includes((filters.search ?? "").toLocaleLowerCase(locale))
    );
  });
  const shownPage = Math.max(0, Math.min(filters.page, Math.max(0, Math.ceil(rows.length / 50) - 1)));
  if (access.accessLoading) return <State>{t("loading")}</State>;
  if (access.accessError) return <State error>{t("error")}<Button onClick={() => void access.retryAccess()}>{t("retry")}</Button></State>;
  async function create(task = false, selectedDate = date, hour = 9) {
    if (!access.canEdit || mutation.isPending || (draft && !(await confirmMessage(t("calDiscard"), "discard"))))
      return;
    setDraft(newEventDraft(selectedDate, task, hour));
  }
  const eventButton = (event: CalendarEvent) => (
    <button
      key={event.id}
      className="calendar-event"
      aria-pressed={selected?.id === event.id}
      onClick={async (e) => {
        eventTrigger.current = e.currentTarget;
        if (draft) {
          if (mutation.isPending || !(await confirmMessage(t("calDiscard"), "discard"))) return;
          setDraft(null);
        }
        setSelected(event);
      }}
    >
      <span>
        {event.allDay
          ? t("calAllDay")
          : new Intl.DateTimeFormat(locale, {
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(event.startDate))}
      </span>{" "}
      {event.title || t("event")}
      {event.isDone ? " ✓" : ""}
    </button>
  );
  return (
    <section className="workspace-fill calendar-workspace">
      <div className="page-heading">
        <div className="calendar-heading-title">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("calTools")}
            title={t("calTools")}
            aria-expanded={filters.toolsOpen ?? false}
            onClick={() => setFilters({ toolsOpen: !filters.toolsOpen })}
          >
            <PanelLeft size={20} />
          </Button>
          <h1>{t("calendar")}</h1>
        </div>
      </div>
      <div
        className={`calendar-layout ${filters.toolsOpen ? "calendar-tools-open" : ""}`}
      >
        <aside hidden={!filters.toolsOpen} className="calendar-navigation">
          <div className="calendar-mini">
            <strong>
              {new Intl.DateTimeFormat(locale, {
                month: "long",
                year: "numeric",
              }).format(new Date(`${date}T12:00:00`))}
            </strong>
            <div className="calendar-mini-grid">
              {calendarDays(date, "month")
                .slice(0, 7)
                .map((day) => (
                  <span key={localDate(day)}>
                    {new Intl.DateTimeFormat(locale, {
                      weekday: "narrow",
                    }).format(day)}
                  </span>
                ))}
              {calendarDays(date, "month").map((day) => (
                <button
                  key={localDate(day)}
                  aria-label={new Intl.DateTimeFormat(locale, {
                    dateStyle: "full",
                  }).format(day)}
                  aria-pressed={localDate(day) === date}
                  data-outside={
                    day.getMonth() !==
                      new Date(`${date}T12:00:00`).getMonth() || undefined
                  }
                  onClick={() => chooseDate(localDate(day))}
                >
                  {day.getDate()}
                </button>
              ))}
            </div>
          </div>
          <nav className="calendar-secondary-nav" aria-label={t("calTools")}>
            {Object.entries(views)
              .filter(
                ([id]) =>
                  !["day", "week", "month", "agenda"].includes(id) &&
                  (id !== "planning" || access.canPlan),
              )
              .map(([id, label]) => (
                <Button
                  key={id}
                  variant="ghost"
                  aria-pressed={view === id}
                  onClick={() => update({ view: id })}
                >
                  {t(label)}
                </Button>
              ))}
          </nav>
        </aside>
        <div className="calendar-main">
          <CompactPageToolbar
            activeFilterCount={
              Number(!!filters.search) +
              Number(!!filters.mine || !!filters.assignee) +
              Number(
                view === "tasks" && (filters.status ?? "pending") !== "pending",
              ) +
              Number(filters.weather === false)
            }
            filterMode="menu"
            tabs={
              <>
                <nav className="calendar-tabs" aria-label={t("calendar")}>
                  {Object.entries(views)
                    .filter(([id]) =>
                      ["day", "week", "month", "agenda"].includes(id),
                    )
                    .map(([id, label]) => (
                      <Button
                        variant="ghost"
                        key={id}
                        aria-label={t(label)}
                        title={t(label)}
                        aria-pressed={view === id}
                        onClick={() => update({ view: id })}
                      >
                        {id === "day" ? (
                          <Rows3 size={17} />
                        ) : id === "week" ? (
                          <Columns3 size={17} />
                        ) : id === "month" ? (
                          <CalendarDays size={17} />
                        ) : (
                          <List size={17} />
                        )}
                        <span className="toolbar-action-label">{t(label)}</span>
                      </Button>
                    ))}
                </nav>
              </>
            }
            search={
              <>
                {!["planning", "hours"].includes(view) && (
                  <input
                    type="search"
                    className="calendar-search"
                    aria-label={t("calSearch")}
                    placeholder={t("calSearch")}
                    value={filters.search ?? ""}
                    onChange={(e) => update({ search: e.target.value })}
                  />
                )}
              </>
            }
            filters={
              <>
                {!["planning", "hours"].includes(view) && (
                  <label>
                    <input
                      type="checkbox"
                      checked={filters.mine ?? false}
                      onChange={(e) =>
                        update({ mine: e.target.checked, assignee: undefined })
                      }
                    />
                    {t("calMine")}
                  </label>
                )}
                {view === "tasks" && (
                  <select
                    aria-label={t("status")}
                    value={filters.status ?? "pending"}
                    onChange={(e) => update({ status: e.target.value })}
                  >
                    <option value="pending">{t("calPending")}</option>
                    <option value="done">{t("calDone")}</option>
                    <option value="all">{t("all")}</option>
                  </select>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={filters.weather !== false}
                    onChange={(e) => setFilters({ weather: e.target.checked })}
                  />
                  {t("forecast")}
                </label>
                {filters.weather !== false && !user.location && (
                  <span className="calendar-timezone">
                    {t("weatherNoLocation")}
                  </span>
                )}
                {filters.weather !== false && weather.isError && (
                  <span role="status">
                    {t("weatherUnavailable")}{" "}
                    <Button
                      variant="ghost"
                      onClick={() => void weather.refetch()}
                    >
                      {t("retry")}
                    </Button>
                  </span>
                )}
                <p className="calendar-timezone">
                  {t("calTimeZone")}:{" "}
                  {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </p>
                <div
                  className="calendar-member-filters"
                  role="group"
                  aria-label={t("calAssignees")}
                >
                  <button
                    type="button"
                    className="calendar-member"
                    aria-label={t("all")}
                    title={t("all")}
                    aria-pressed={!filters.assignee && !filters.mine}
                    onClick={() => update({ assignee: undefined, mine: false })}
                  >
                    <AllUsers size={20} />
                  </button>
                  {members.data?.map((member) => {
                    const id = entityId(member),
                      name = member.name || member.userName;
                    return (
                      <button
                        type="button"
                        key={id}
                        className="calendar-member"
                        aria-label={name}
                        title={name}
                        aria-pressed={
                          (filters.mine ? access.userId : filters.assignee) ===
                          id
                        }
                        onClick={() => update({ assignee: id, mine: false })}
                      >
                        <span aria-hidden="true">
                          {name.slice(0, 2).toLocaleUpperCase(locale)}
                        </span>
                      </button>
                    );
                  })}
                  {members.isError && (
                    <Button
                      variant="ghost"
                      onClick={() => void members.refetch()}
                    >
                      {t("calRetryMembers")}
                    </Button>
                  )}
                </div>
              </>
            }
            actions={
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("previous")}
                  title={t("previous")}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </Button>
                <label className="calendar-date-picker">
                  <strong>
                    {new Intl.DateTimeFormat(locale, {
                      month: "long",
                      year: "numeric",
                    }).format(new Date(`${date}T12:00:00`))}
                  </strong>
                  <input
                    type="date"
                    aria-label={t("calDate")}
                    value={date}
                    onChange={(e) => chooseDate(e.target.value)}
                  />
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("next")}
                  title={t("next")}
                  onClick={() => move(1)}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </Button>
                {view === "week" && (
                  <span className="calendar-week-number">
                    {t("calWeek")} {isoWeek(date)}
                  </span>
                )}
                <Button
                  className="calendar-today-button"
                  variant="secondary"
                  onClick={() => chooseDate(localDate())}
                >
                  {t("calToday")}
                </Button>
                {!["hours", "planning"].includes(view) && (
                  <Button
                    size="icon"
                    aria-label={t("refresh")}
                    title={t("refresh")}
                    variant="ghost"
                    disabled={query.isFetching}
                    onClick={() => void query.refetch()}
                  >
                    <ToolbarRefreshIcon size={17} />
                  </Button>
                )}
              </>
            }
            primary={
              <>
                {access.canEdit && (
                  <>
                    <Button onClick={() => create(view === "tasks")}>
                      <ToolbarPlusIcon size={17} aria-hidden="true" />
                      {t(view === "tasks" ? "calNewTask" : "calNew")}
                    </Button>
                    {view !== "tasks" && (
                      <Button variant="secondary" onClick={() => create(true)}>
                        {t("calNewTask")}
                      </Button>
                    )}
                  </>
                )}
              </>
            }
          />

          <div
            className={`calendar-editor-layout ${draft ? "has-event-editor" : ""}`}
          >
            <div className="calendar-editor-main">
              {view === "hours" ? (
                <Suspense fallback={<State>{t("loading")}</State>}>
                  <BusinessHours key={access.scope} />
                </Suspense>
              ) : view === "planning" ? (
                access.canPlan ? (
                  <Suspense fallback={<State>{t("loading")}</State>}>
                    <CalendarPlanning key={`${access.scope}:${date}`} date={date} />
                  </Suspense>
                ) : <State>{t("denied")}</State>
              ) : (
                <div
                  className={`calendar-body ${selected && !draft && !query.isError ? "calendar-with-details" : ""}`}
                >
                  <div className="calendar-results">
                    {query.isPending ? (
                      <State>{t("calLoadingAll")}</State>
                    ) : query.isError ? (
                      <State error>
                        {t(
                          query.error.message === "CALENDAR_LIMIT"
                            ? "calLimit"
                            : query.error instanceof ApiError &&
                                query.error.status === 403
                              ? "denied"
                              : "error",
                        )}
                        <Button onClick={() => void query.refetch()}>
                          {t("retry")}
                        </Button>
                      </State>
                    ) : ["month", "week", "day"].includes(view) ? (
                      <CalendarGrid
                        date={date}
                        view={view as "month" | "week" | "day"}
                        events={rows}
                        eventButton={eventButton}
                        onDate={(value) =>
                          update({
                            date: value,
                            month: value.slice(0, 7),
                            view: "day",
                          })
                        }
                        onCreate={
                          access.canEdit
                            ? (day, hour) => create(false, day, hour)
                            : undefined
                        }
                        forecast={(day) =>
                          filters.weather !== false &&
                          weather.data?.forecast
                            .filter(
                              (f) => f.date.slice(0, 10) === localDate(day),
                            )
                            .map((f) => (
                              <p
                                className="calendar-weather"
                                key={f.date}
                                title={`${weather.data?.location}: ${f.skyDescription}`}
                              >
                                {f.minTemp}–{f.maxTemp} °C
                              </p>
                            ))
                        }
                      />
                    ) : !rows.length ? (
                      <State>
                        {t(
                          view === "tasks" ? "calEmptyTasks" : "calendarEmpty",
                        )}
                      </State>
                    ) : (
                      <>
                        <ul className="calendar-list">
                          {rows
                            .slice(shownPage * 50, (shownPage + 1) * 50)
                            .map((event) => (
                              <li key={event.id}>
                                {eventButton(event)}
                                <span>
                                  {format(event.startDate)} —{" "}
                                  {format(event.endDate)}
                                </span>
                              </li>
                            ))}
                        </ul>
                        <div className="pagination">
                          <span>
                            {rows.length} · {t("page")} {shownPage + 1}
                          </span>
                          <Button
                            variant="ghost"
                            disabled={!shownPage}
                            onClick={() =>
                              setFilters({ page: shownPage - 1 })
                            }
                          >
                            {t("previous")}
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={(shownPage + 1) * 50 >= rows.length}
                            onClick={() =>
                              setFilters({ page: shownPage + 1 })
                            }
                          >
                            {t("next")}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                  {selected && !draft && !query.isError && (
                    <aside
                      className="calendar-detail"
                      ref={detailRef}
                      tabIndex={-1}
                      aria-label={t("calDetails")}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") closeDetails();
                      }}
                    >
                      <EditingSurface>
                        <div className="page-heading">
                          <h2>{selected.title}</h2>
                          <Button variant="ghost" onClick={closeDetails}>
                            {t("closeDetail")}
                          </Button>
                        </div>
                        <dl>
                          <dt>{t("start")}</dt>
                          <dd>{format(selected.startDate)}</dd>
                          <dt>{t("end")}</dt>
                          <dd>{format(selected.endDate)}</dd>
                          <dt>{t("description")}</dt>
                          <dd>
                            {selected.description || selected.note || "—"}
                          </dd>
                          <dt>{t("calLocation")}</dt>
                          <dd>{selected.localization || "—"}</dd>
                        </dl>
                        {!!selected.recurrenceRule && <p>{t("calSeries")}</p>}
                        {access.canEdit && (
                          <div className="calendar-actions">
                            <Button
                              onClick={async () => {
                                if (draft && !(await confirmMessage(t("calDiscard"), "discard")))
                                  return;
                                setDraft({
                                  id: selected._id || selected.id,
                                  task: String(
                                    selected.type === "simple" &&
                                      view === "tasks",
                                  ),
                                  loading: "true",
                                });
                              }}
                            >
                              {t(
                                selected.recurrenceRule
                                  ? "calSeriesEdit"
                                  : "calEdit",
                              )}
                            </Button>
                            {!selected.recurrenceRule &&
                              (selected.isDone ||
                                hasCompletionEvidence(selected)) && (
                                <Button
                                  variant="secondary"
                                  disabled={mutation.isPending}
                                  onClick={async () => {
                                    if ((await confirmMessage(t("calReview"), "continue")))
                                      mutation.mutate(
                                        {
                                          path: `/events/${encodeURIComponent(selected._id || selected.id)}/done`,
                                          method: selected.isDone
                                            ? "REOPEN"
                                            : "PATCH",
                                          body: { isDone: !selected.isDone },
                                        },
                                        { onSuccess: () => setSelected(null) },
                                      );
                                  }}
                                >
                                  {t(
                                    selected.isDone
                                      ? "calReopen"
                                      : "calComplete",
                                  )}
                                </Button>
                              )}
                            <Button
                              variant="ghost"
                              disabled={mutation.isPending}
                              onClick={async () => {
                                if (
                                  (await confirmMessage(`${selected.recurrenceRule ? t("calSeries") + "\n" : ""}${t("calConfirmDelete")}`, "delete"))
                                )
                                  mutation.mutate(
                                    {
                                      path: `/events/${encodeURIComponent(selected._id || selected.id)}`,
                                      method: "DELETE",
                                    },
                                    { onSuccess: () => setSelected(null) },
                                  );
                              }}
                            >
                              {t("calDelete")}
                            </Button>
                          </div>
                        )}
                        {!hasCompletionEvidence(selected) && (
                          <p>{t("calEvidence")}</p>
                        )}
                        <Suspense fallback={<p>{t("loading")}</p>}>
                          <EventEvidence key={selected.id} event={selected} />
                        </Suspense>
                        {mutation.isError && (
                          <p role="alert">{t("calFailed")}</p>
                        )}
                      </EditingSurface>
                    </aside>
                  )}
                </div>
              )}
            </div>
            {draft && (
              <Suspense fallback={<State>{t("loading")}</State>}>
                <EventEditor key={draft} onSaved={() => setSelected(null)} />
              </Suspense>
            )}
          </div>
          <details className="calendar-advanced">
            <summary>{t("calAdvanced")}</summary>
            <a href={flutterUrl}>{t("legacy")} ↗</a>
          </details>
        </div>
      </div>
    </section>
  );
}
