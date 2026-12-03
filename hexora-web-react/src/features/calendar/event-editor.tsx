import { confirmMessage } from "@/components/confirmation";
import { InformationChip } from "@/components/information-chip";
import { checkedPayload, planningKey, type Plan } from "./planning-contracts";
import {
  CalendarDays,
  Maximize2,
  Minimize2,
  X,
  Clock,
  Check,
  Plus,
} from "lucide-react";
import { useCalendarOptions } from "./calendar-options";
import { entityId } from "@/services/contracts";
import { useEffect, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { api, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { parseEvent, localDate, validDate } from "./contracts";
import { useCalendarAccess, useCalendarMutation } from "./use-calendar";
const localTime = (iso: string) => {
  const d = new Date(iso);
  return `${localDate(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
function recurrenceSummary(rule: unknown, locale: string) {
  if (!rule || typeof rule !== "object") return "";
  const r = rule as Record<string, unknown>;
  const names: Record<string, string> =
    locale === "es"
      ? {
          Daily: "Diariamente",
          Weekly: "Semanalmente",
          Monthly: "Mensualmente",
          Yearly: "Anualmente",
        }
      : {
          Daily: "Daily",
          Weekly: "Weekly",
          Monthly: "Monthly",
          Yearly: "Yearly",
        };
  const kind = String(r.recurrenceType ?? r.name ?? "");
  const parts = [names[kind] || kind];
  if (typeof r.repeatInterval === "number" && r.repeatInterval > 1)
    parts.push(
      `${locale === "es" ? "Intervalo" : "Interval"}: ${r.repeatInterval}`,
    );
  if (Array.isArray(r.daysOfWeek)) {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    parts.push(
      r.daysOfWeek
        .map((day) => {
          const index = days.indexOf(String(day));
          return index < 0
            ? String(day)
            : new Intl.DateTimeFormat(locale, { weekday: "short" }).format(
                new Date(2026, 10, 1 + index),
              );
        })
        .join(", "),
    );
  }
  if (
    typeof r.untilDate === "string" &&
    Number.isFinite(Date.parse(r.untilDate))
  )
    parts.push(
      `${locale === "es" ? "Hasta" : "Until"}: ${new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(r.untilDate))}`,
    );
  return parts.filter(Boolean).join(" · ");
}
export default function EventEditor({ onSaved }: { onSaved: () => void }) {
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [expanded, setExpanded] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [customReminder, setCustomReminder] = useState(false);
  const [review, setReview] = useState(false);
  const [peopleSearch, setPeopleSearch] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement;
    panel.current?.focus({ preventScroll: true });
    return () => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const host = panel.current?.closest(".calendar-main");
    if (!host) return;
    const measure = () => {
      setOverlay(host.getBoundingClientRect().width <= 1000);
      if (panel.current)
        panel.current.style.setProperty(
          "--event-editor-height",
          `${Math.max(260, window.innerHeight - Math.max(12, panel.current.getBoundingClientRect().top) - 12)}px`,
        );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [expanded]);
  useEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    const scroll = dialog.querySelector(".event-editor-scroll");
    const top = scroll?.scrollTop ?? 0;
    const focused = document.activeElement as HTMLElement;
    const workspace = dialog.closest(".workspace-content");
    const workspaceTop = workspace?.scrollTop ?? 0;
    if (dialog.open) dialog.close();
    if (overlay || expanded) dialog.showModal();
    else dialog.show();
    if (dialog.contains(focused)) focused.focus({ preventScroll: true });
    if (scroll) scroll.scrollTop = top;
    if (workspace) workspace.scrollTop = workspaceTop;
  }, [overlay, expanded]);
  const { groupId, scope, canEdit, canPlan } = useCalendarAccess();
  const draft = useWorkspace((s) => s.calendarDraft),
    setDraft = useWorkspace((s) => s.setCalendarDraft);
  const options = useCalendarOptions();
  const queryClient = useQueryClient();
  const mutation = useCalendarMutation(() => {
    if (useWorkspace.getState().scope === scope) {
      const current = useWorkspace.getState().calendarDraft;
      if (current?.aiPayload) {
        queryClient.setQueryData(
          planningKey(scope, current.aiDate, current.aiContext === "map" ? "map" : "calendar"),
          (
            old:
              | {
                  plan: Plan;
                  applied: number[];
                  uncertain: boolean;
                  request: string;
                }
              | undefined,
          ) =>
            old
              ? {
                  ...old,
                  applied: [...old.applied, Number(current.aiIndex)],
                  uncertain: false,
                }
              : old,
        );
      }
      setDraft(null);
      onSaved();
    }
  });
  const [invalid, setInvalid] = useState(false);
  const [validationError, setValidationError] = useState("");
  useEffect(() => {
    if (!mutation.isError || useWorkspace.getState().scope !== scope) return;
    const error = mutation.error;
    const uncertain = !(error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408);
    const current = useWorkspace.getState().calendarDraft;
    if (uncertain && current) setDraft({ ...current, uncertain: "true" });
  }, [mutation.isError, mutation.error, scope, setDraft]);
  const original = useQuery({
    queryKey: ["business", scope, "calendarEvent", draft?.id],
    enabled: !!draft?.id && draft.loading === "true",
    queryFn: async ({ signal }) => {
      const event = parseEvent(
        await api.request(`/events/${encodeURIComponent(draft!.id)}`, {
          signal,
        }),
        groupId,
      );
      if ((event._id || event.id) !== draft!.id)
        throw new Error("Event mismatch");
      return event;
    },
  });
  useEffect(() => {
    if (draft?.loading !== "true" || !original.data) return;
    const e = original.data;
    setDraft({
      id: draft.id,
      task: draft.task,
      clientId: e.clientId ?? "",
      primaryServiceId: e.primaryServiceId ?? "",
      visitServices: JSON.stringify(e.visitServices ?? []),
      recipients: JSON.stringify(e.recipients ?? []),
      title: e.title,
      description: e.description ?? "",
      note: e.note ?? "",
      startDate: localTime(e.startDate),
      endDate: localTime(e.endDate),
      allDay: String(e.allDay ?? false),
      notifyOwner: "true",
      reminderTime: String(e.reminderTime ?? 0),
      localization: e.localization ?? "",
      type: e.type ?? "work_visit",
      repeat: "keep",
      series: String(!!e.recurrenceRule),
      recurrenceSummary: recurrenceSummary(e.recurrenceRule, locale),
      requirePhotos: String(
        !!(
          e.completionRequirements?.requirePhotos ||
          e.completionRequirements?.requireBeforeAfterPhotos
        ),
      ),
      requireBeforeAfterPhotos: String(
        e.completionRequirements?.requireBeforeAfterPhotos ?? false,
      ),
      minPhotos: String(e.completionRequirements?.minPhotos ?? 1),
    });
  }, [original.data, draft, setDraft]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);
  if (!draft || !canEdit) return null;
  const update = (patch: Record<string, string>) => {
    setInvalid(false);
    setValidationError("");
    setReview(false);
    setDraft({ ...draft, ...patch });
  };
  async function save() {
    if (
      !draft ||
      !canEdit ||
      mutation.isPending ||
      draft.uncertain === "true" ||
      useWorkspace.getState().scope !== scope
    )
      return;
    const start = new Date(draft.startDate),
      end = new Date(draft.endDate);
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      ((draft.task !== "true" || !!draft.id) && end <= start)
    ) {
      setInvalid(true);
      return;
    }
    if (!draft.id && draft.type === "work_visit" && (!draft.clientId || !draft.primaryServiceId)) {
      setValidationError(tr("Selecciona un cliente y un servicio para la visita.", "Select a customer and service for the visit."));
      setReview(false);
      return;
    }
    if (!draft.title.trim()) {
      setValidationError(tr("Introduce un título para el evento.", "Enter an event title."));
      setReview(false);
      return;
    }
    if (localTime(start.toISOString()) !== draft.startDate ||
        ((draft.task !== "true" || !!draft.id) && localTime(end.toISOString()) !== draft.endDate)) {
      setValidationError(tr("Este horario no existe en tu zona horaria. Selecciona otra hora.", "This local time does not exist in your time zone. Choose another time."));
      setReview(false);
      return;
    }
    if (draft.repeat && draft.repeat !== "keep" && draft.until &&
        (!validDate(draft.until) || draft.until < draft.startDate.slice(0, 10))) {
      setValidationError(tr("La repetición debe terminar en la fecha de inicio o después.", "Recurrence must end on or after the start date."));
      setReview(false);
      return;
    }
    const reminder = Number(draft.reminderTime);
    if (!draft.reminderTime?.trim() || !Number.isInteger(reminder) || reminder < 0 || reminder > 4320) {
      setValidationError(tr("El recordatorio debe ser un número entero entre 0 y 4320 minutos.", "Reminder must be a whole number between 0 and 4320 minutes."));
      setReview(false);
      return;
    }
    if ((draft.requirePhotos === "true" || draft.requireBeforeAfterPhotos === "true") &&
        (!Number.isInteger(Number(draft.minPhotos ?? 1)) || Number(draft.minPhotos ?? 1) < 1 || Number(draft.minPhotos ?? 1) > 20)) {
      setValidationError(tr("Indica entre 1 y 20 fotografías obligatorias.", "Choose between 1 and 20 required photos."));
      setReview(false);
      return;
    }
    setValidationError("");
    if (!review) {
      setReview(true);
      return;
    }
    if (!(await confirmMessage(t("calReview"), "continue"))) return;
    const body: Record<string, unknown> = {
      groupId,
      title: draft.title.trim(),
      description: draft.description,
      note: draft.note,
      localization: draft.localization,
      reminderTime: Number(draft.reminderTime),
      allDay: draft.allDay === "true",
    };
    if (
      draft.requirePhotos !== undefined ||
      draft.requireBeforeAfterPhotos !== undefined
    )
      body.completionRequirements = {
        requirePhotos:
          draft.requirePhotos === "true" ||
          draft.requireBeforeAfterPhotos === "true",
        requireBeforeAfterPhotos: draft.requireBeforeAfterPhotos === "true",
        minPhotos: Number(draft.minPhotos ?? 1),
      };
    if (!draft.id) {
      body.notifyOwner = draft.notifyOwner === "true";
      body.eventColorIndex = draft.aiPayload
        ? (JSON.parse(draft.aiPayload).eventColorIndex ?? 0)
        : 0;
    }
    if (draft.recipients !== undefined)
      body.recipients = JSON.parse(draft.recipients);
    if (draft.clientId !== undefined) body.clientId = draft.clientId || null;
    if (draft.primaryServiceId === "" && draft.id) body.primaryServiceId = null;
    if (draft.primaryServiceId) {
      body.primaryServiceId = draft.primaryServiceId;
      const services: { serviceId: string; plannedMinutes?: number }[] =
        JSON.parse(draft.visitServices ?? "[]");
      if (!services.some((s) => s.serviceId === draft.primaryServiceId))
        services.push({
          serviceId: draft.primaryServiceId,
          plannedMinutes: Math.max(
            1,
            Math.round((end.getTime() - start.getTime()) / 60000),
          ),
        });
      body.visitServices = services;
    }
    if (draft.task === "true" && !draft.id) body.dueAt = start.toISOString();
    else {
      body.startDate = start.toISOString();
      body.endDate = end.toISOString();
      if (!draft.id) body.type = draft.type;
    }
    if (draft.repeat && draft.repeat !== "keep") {
      const names = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];
      body.recurrenceRule = {
        name: draft.repeat,
        recurrenceType: draft.repeat,
        repeatInterval: 1,
        daysOfWeek: [names[start.getDay()]],
        dayOfMonth: start.getDate(),
        month: start.getMonth() + 1,
        ...(draft.until
          ? { untilDate: new Date(`${draft.until}T23:59:59`).toISOString() }
          : {}),
      };
    }
    if (draft.aiPayload) {
      if (!canPlan) return;
      const key = planningKey(scope, draft.aiDate, draft.aiContext === "map" ? "map" : "calendar");
      const state = queryClient.getQueryData<{
        uncertain: boolean;
        applied: number[];
      }>(key);
      if (
        !state ||
        state.uncertain ||
        state.applied.includes(Number(draft.aiIndex))
      )
        return;
      const payload = checkedPayload(JSON.parse(draft.aiPayload), groupId);
      queryClient.setQueryData(key, { ...state, uncertain: true });
      mutation.mutate({
        path: "/insights/chat/events/confirm",
        method: "POST",
        body: {
          groupId,
          locale,
          confirm: true,
          eventPayload: { ...payload, ...body },
        },
      });
      return;
    }
    mutation.mutate({
      path: draft.id
        ? `/events/${encodeURIComponent(draft.id)}`
        : draft.task === "true"
          ? "/events/tasks"
          : "/events",
      method: draft.id ? "PUT" : "POST",
      body,
    });
  }
  const ids: string[] = JSON.parse(draft.recipients ?? "[]");
  const title = t(
    draft.id ? "calEdit" : draft.task === "true" ? "calNewTask" : "calNew",
  );
  const close = async () => {
    if (!mutation.isPending && (await confirmMessage(t("calDiscard"), "discard"))) setDraft(null);
  };
  const duration = Math.round(
    (Date.parse(draft.endDate) - Date.parse(draft.startDate)) / 60000,
  );
  const durationLabel =
    Number.isFinite(duration) && duration > 0
      ? `${tr("Duración", "Duration")}: ${Math.floor(duration / 60) ? `${Math.floor(duration / 60)} h ` : ""}${duration % 60 ? `${duration % 60} min` : ""}`
      : "";
  const personName = (id: string) => {
    const user = options.data?.users.find((u) => entityId(u) === id);
    return user?.name || user?.userName || id;
  };
  const repeatNames = [
    ["Daily", "calDaily"],
    ["Weekly", "calWeekly"],
    ["Monthly", "calMonthly"],
    ["Yearly", "calYearly"],
  ] as const;
  const repeatLabel =
    draft.repeat === "keep"
      ? t("calKeepRepeat")
      : repeatNames.find(([v]) => v === draft.repeat)?.[1];
  const check = (key: string, label: string, disabled = false) => (
    <label className="event-check">
      <input
        type="checkbox"
        disabled={disabled}
        checked={draft[key] === "true"}
        onChange={(e) =>
          update({
            [key]: String(e.target.checked),
            ...(key === "requireBeforeAfterPhotos" && e.target.checked
              ? { requirePhotos: "true" }
              : {}),
          })
        }
      />
      {label}
    </label>
  );
  const schedule = (key: "startDate" | "endDate", label: string) => (
    <label>
      {label}
      <span className="event-schedule-input">
        <CalendarDays size={16} />
        <input
          aria-label={label}
          type={draft.allDay === "true" ? "date" : "datetime-local"}
          required
          value={
            draft.allDay === "true" ? draft[key]?.slice(0, 10) : draft[key]
          }
          onChange={(e) =>
            update({
              [key]:
                draft.allDay === "true"
                  ? `${e.target.value}T${draft[key]?.slice(11) || "09:00"}`
                  : e.target.value,
            })
          }
        />
      </span>
    </label>
  );
  return (
    <dialog
      ref={panel}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      tabIndex={-1}
      className="calendar-event-editor"
      data-expanded={expanded || undefined}
      role={overlay || expanded ? "dialog" : "complementary"}
      aria-modal={overlay || expanded || undefined}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        if (e.key === "Tab" && (expanded || overlay)) {
          const controls = panel.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary",
          );
          const visible = Array.from(controls ?? []).filter(
            (el) => el.getClientRects().length,
          );
          if (e.shiftKey && document.activeElement === visible[0]) {
            e.preventDefault();
            visible.at(-1)?.focus();
          }
          if (!e.shiftKey && document.activeElement === visible.at(-1)) {
            e.preventDefault();
            visible[0]?.focus();
          }
        }
      }}
    >
      <header className="event-editor-header">
        <CalendarDays size={20} />
        <h2>{title}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={tr(
            expanded ? "Contraer editor" : "Ampliar editor",
            expanded ? "Collapse editor" : "Expand editor",
          )}
          aria-label={tr(
            expanded ? "Contraer editor" : "Ampliar editor",
            expanded ? "Collapse editor" : "Expand editor",
          )}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={mutation.isPending}
          title={tr("Cerrar editor", "Close editor")}
          aria-label={tr("Cerrar editor", "Close editor")}
          onClick={close}
        >
          <X size={18} />
        </Button>
      </header>
      {draft.loading === "true" ? (
        <State error={original.isError}>
          {t(original.isError ? "error" : "loading")}
          {original.isError && (
            <Button onClick={() => void original.refetch()}>
              {t("retry")}
            </Button>
          )}
        </State>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          onInvalid={(e) => {
            const section = (e.target as HTMLElement).closest("details");
            if (section) section.open = true;
          }}
        >
          <div className="event-editor-scroll">
            <div className="event-info">
              <InformationChip>
                {tr("Evento sin guardar", "Unsaved event")}
              </InformationChip>
              {durationLabel && (
                <InformationChip>
                  <Clock size={14} />
                  {durationLabel}
                </InformationChip>
              )}
            </div>
            {draft.series === "true" && <p>{t("calSeries")}</p>}
            <fieldset
              disabled={mutation.isPending}
              className="event-fields"
              hidden={review}
            >
              <section>
                <h3>{tr("Información general", "General information")}</h3>
                <label>
                  {t("calTitle")}
                  <input
                    className="event-title-input"
                    required
                    maxLength={300}
                    value={draft.title}
                    onChange={(e) => update({ title: e.target.value })}
                  />
                </label>
                {!draft.id && draft.task !== "true" && (
                  <label>
                    {t("calType")}
                    <select
                      value={draft.type}
                      onChange={(e) => update({ type: e.target.value })}
                    >
                      <option value="work_visit">{t("calVisit")}</option>
                      <option value="simple">{t("calSimple")}</option>
                    </select>
                  </label>
                )}
                <details>
                  <summary>{t("description")}</summary>
                  <label>
                    {t("description")}
                    <textarea
                      rows={2}
                      value={draft.description}
                      onChange={(e) => update({ description: e.target.value })}
                    />
                  </label>
                </details>
              </section>
              <section>
                <h3>{tr("Fecha y horario", "Date and time")}</h3>
                {schedule(
                  "startDate",
                  t(draft.task === "true" ? "calDue" : "start"),
                )}
                {(draft.task !== "true" || draft.id) &&
                  schedule("endDate", t("end"))}
                {check("allDay", t("calAllDay"))}
                {draft.task !== "true" && (
                  <>
                    <label>
                      {t("calRepeat")}
                      <select
                        value={draft.repeat}
                        onChange={(e) => update({ repeat: e.target.value })}
                      >
                        {draft.id || draft.aiPayload ? (
                          <option value="keep">{t("calKeepRepeat")}</option>
                        ) : (
                          <option value="">{t("calNoRepeat")}</option>
                        )}
                        {repeatNames.map(([v, k]) => (
                          <option key={v} value={v}>
                            {t(k)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {draft.repeat && draft.repeat !== "keep" && (
                      <label>
                        {t("calUntil")}
                        <input
                          type="date"
                          min={draft.startDate.slice(0, 10)}
                          value={draft.until ?? ""}
                          onChange={(e) => update({ until: e.target.value })}
                        />
                      </label>
                    )}
                  </>
                )}
              </section>
              <section>
                <h3>{tr("Cliente y servicio", "Customer and service")}</h3>
                {draft.type === "work_visit" && options.data && (
                  <>
                    {options.data.clients.length > 10 && (
                      <input
                        type="search"
                        aria-label={tr("Buscar cliente", "Search customers")}
                        placeholder={tr("Buscar cliente", "Search customers")}
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                      />
                    )}
                    <label>
                      {t("clients")}
                      <select
                        required={!draft.id}
                        value={draft.clientId ?? ""}
                        onChange={(e) => update({ clientId: e.target.value })}
                      >
                        <option value="">—</option>
                        {draft.clientId && !options.data.clients.some(c => c.id === draft.clientId) && <option value={draft.clientId}>{tr("Cliente guardado no disponible", "Saved customer unavailable")} · {draft.clientId}</option>}
                        {options.data.clients
                          .filter(
                            (c) =>
                              c.id === draft.clientId ||
                              c.name
                                .toLocaleLowerCase(locale)
                                .includes(
                                  clientSearch.toLocaleLowerCase(locale),
                                ),
                          )
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    {options.data.services.length > 10 && (
                      <input
                        type="search"
                        aria-label={tr("Buscar servicio", "Search services")}
                        placeholder={tr("Buscar servicio", "Search services")}
                        value={serviceSearch}
                        onChange={(e) => setServiceSearch(e.target.value)}
                      />
                    )}
                    <label>
                      {t("services")}
                      <select
                        required={!draft.id}
                        value={draft.primaryServiceId ?? ""}
                        onChange={(e) =>
                          update({ primaryServiceId: e.target.value })
                        }
                      >
                        <option value="">—</option>
                        {draft.primaryServiceId && !options.data.services.some(c => c.id === draft.primaryServiceId) && <option value={draft.primaryServiceId}>{tr("Servicio guardado no disponible", "Saved service unavailable")} · {draft.primaryServiceId}</option>}
                        {options.data.services
                          .filter(
                            (c) =>
                              c.id === draft.primaryServiceId ||
                              c.name
                                .toLocaleLowerCase(locale)
                                .includes(
                                  serviceSearch.toLocaleLowerCase(locale),
                                ),
                          )
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  </>
                )}
                <label>
                  {t("calLocation")}
                  <input
                    value={draft.localization}
                    onChange={(e) => update({ localization: e.target.value })}
                  />
                </label>
              </section>
              <section>
                <h3>
                  {t("calAssignees")} · {ids.length}
                </h3>
                <div className="event-participant-chips">
                  {ids.map((id) => (
                    <span key={id}>
                      <b aria-hidden="true">
                        {personName(id).slice(0, 2).toUpperCase()}
                      </b>
                      {personName(id)}
                      <Check size={14} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title={`${tr("Quitar", "Remove")} ${personName(id)}`}
                        aria-label={`${tr("Quitar", "Remove")} ${personName(id)}`}
                        onClick={() =>
                          update({
                            recipients: JSON.stringify(
                              ids.filter((v) => v !== id),
                            ),
                          })
                        }
                      >
                        <X size={14} />
                      </Button>
                    </span>
                  ))}
                </div>
                <details className="event-participant-picker">
                  <summary>
                    <Plus size={16} />
                    {tr("Añadir participantes", "Add participants")}
                  </summary>
                  <input
                    type="search"
                    aria-label={tr(
                      "Buscar participantes",
                      "Search participants",
                    )}
                    placeholder={tr(
                      "Buscar participantes",
                      "Search participants",
                    )}
                    value={peopleSearch}
                    onChange={(e) => setPeopleSearch(e.target.value)}
                  />
                  <div className="event-participant-options">
                    {options.data?.users
                      .filter((u) =>
                        (u.name || u.userName || "")
                          .toLocaleLowerCase(locale)
                          .includes(peopleSearch.toLocaleLowerCase(locale)),
                      )
                      .map((user) => {
                        const id = entityId(user);
                        return (
                          <label className="event-check" key={id}>
                            <input
                              type="checkbox"
                              checked={ids.includes(id)}
                              onChange={(e) =>
                                update({
                                  recipients: JSON.stringify(
                                    e.target.checked
                                      ? [...ids, id]
                                      : ids.filter((v) => v !== id),
                                  ),
                                })
                              }
                            />
                            {personName(id)}
                          </label>
                        );
                      })}
                  </div>
                </details>
              </section>
              <section>
                <h3>{tr("Configuración adicional", "Additional settings")}</h3>
                <details>
                  <summary>
                    {t("calNote")}
                    {draft.note && <span> · {tr("Añadida", "Added")}</span>}
                  </summary>
                  <label>
                    {t("calNote")}
                    <textarea
                      rows={2}
                      value={draft.note}
                      onChange={(e) => update({ note: e.target.value })}
                    />
                  </label>
                </details>
                <details>
                  <summary>
                    {tr(
                      "Recordatorio y notificaciones",
                      "Reminders and notifications",
                    )}
                    <span>
                      {" "}
                      · {draft.reminderTime} min
                      {!draft.id && draft.notifyOwner === "true"
                        ? ` · ${t("calNotify")}`
                        : ""}
                    </span>
                  </summary>
                  <label>
                    {t("calReminder")}
                    <select
                      value={
                        !customReminder &&
                        ["0", "5", "15", "30", "60", "1440"].includes(
                          draft.reminderTime,
                        )
                          ? draft.reminderTime
                          : "custom"
                      }
                      onChange={(e) => {
                        setCustomReminder(e.target.value === "custom");
                        if (e.target.value !== "custom")
                          update({ reminderTime: e.target.value });
                      }}
                    >
                      {[0, 5, 15, 30, 60, 1440].map((v) => (
                        <option key={v} value={v}>
                          {v} min
                        </option>
                      ))}
                      <option value="custom">
                        {tr("Personalizado", "Custom")}
                      </option>
                    </select>
                  </label>
                  {(customReminder ||
                    !["0", "5", "15", "30", "60", "1440"].includes(
                      draft.reminderTime,
                    )) && (
                    <label>
                      {tr("Minutos personalizados", "Custom minutes")}
                      <input
                        type="number"
                        min="0"
                        max="4320"
                        required
                        value={draft.reminderTime}
                        onChange={(e) =>
                          update({ reminderTime: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {!draft.id && check("notifyOwner", t("calNotify"))}
                  <p className="event-help">{t("calReview")}</p>
                </details>
                {draft.task !== "true" && (
                  <details>
                    <summary>
                      {t("calPhotos")}
                      {(draft.requirePhotos === "true" ||
                        draft.requireBeforeAfterPhotos === "true") && (
                        <span>
                          {" "}
                          · {t("calRequirePhotos")}
                          {draft.requireBeforeAfterPhotos === "true"
                            ? ` · ${t("calRequireBeforeAfter")}`
                            : ""}
                        </span>
                      )}
                    </summary>
                    {check(
                      "requirePhotos",
                      t("calRequirePhotos"),
                      draft.requireBeforeAfterPhotos === "true",
                    )}
                    <p className="event-help">
                      {tr(
                        "El trabajador deberá adjuntar fotografías para completar el trabajo.",
                        "The worker must attach photos to complete the work.",
                      )}
                    </p>
                    {check(
                      "requireBeforeAfterPhotos",
                      t("calRequireBeforeAfter"),
                    )}
                    <p className="event-help">
                      {tr(
                        "Se solicitarán fotografías antes y después de realizar el servicio. Esta opción requiere fotos obligatorias.",
                        "Before and after service photos will be required. This option also requires completion photos.",
                      )}
                    </p>
                    {(draft.requirePhotos === "true" ||
                      draft.requireBeforeAfterPhotos === "true") && (
                      <label>
                        {t("calMinimumPhotos")}
                        <input
                          type="number"
                          required
                          min="1"
                          max="20"
                          value={draft.minPhotos ?? "1"}
                          onChange={(e) =>
                            update({ minPhotos: e.target.value })
                          }
                        />
                      </label>
                    )}
                  </details>
                )}
              </section>
            </fieldset>
            {review && (
              <section
                className="event-review"
                aria-label={tr("Revisar evento", "Review event")}
              >
                <h3>{tr("Revisar evento", "Review event")}</h3>
                <dl>
                  {[
                    [t("calTitle"), draft.title],
                    [
                      t("calType"),
                      t(draft.type === "work_visit" ? "calVisit" : "calSimple"),
                    ],
                    [t("start"), draft.startDate.replace("T", " ")],
                    [t("end"), draft.endDate.replace("T", " ")],
                    [
                      t("calAllDay"),
                      draft.allDay === "true"
                        ? tr("Sí", "Yes")
                        : tr("No", "No"),
                    ],
                    [
                      t("clients"),
                      options.data?.clients.find((c) => c.id === draft.clientId)
                        ?.name || draft.clientId,
                    ],
                    [
                      t("services"),
                      options.data?.services.find(
                        (c) => c.id === draft.primaryServiceId,
                      )?.name || draft.primaryServiceId,
                    ],
                    [t("calLocation"), draft.localization],
                    [t("calAssignees"), ids.map(personName).join(", ")],
                    [
                      t("calRepeat"),
                      draft.repeat === "keep"
                        ? draft.recurrenceSummary || t("calKeepRepeat")
                        : repeatLabel
                          ? t(repeatLabel as (typeof repeatNames)[number][1]) +
                            (draft.until ? ` · ${draft.until}` : "")
                          : t("calNoRepeat"),
                    ],
                    [t("calReminder"), `${draft.reminderTime} min`],
                    ...(!draft.id
                      ? [
                          [
                            t("calNotify"),
                            draft.notifyOwner === "true"
                              ? tr("Sí", "Yes")
                              : tr("No", "No"),
                          ],
                        ]
                      : []),
                    [
                      t("calPhotos"),
                      draft.requireBeforeAfterPhotos === "true"
                        ? t("calRequireBeforeAfter")
                        : draft.requirePhotos === "true"
                          ? `${t("calRequirePhotos")} · ${draft.minPhotos ?? 1}`
                          : tr("Opcionales", "Optional"),
                    ],
                    [t("description"), draft.description],
                    [t("calNote"), draft.note],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
                </dl>
                <p className="event-help">{t("calReview")}</p>
              </section>
            )}
            {options.isError && (
              <p role="alert">
                {t("error")}{" "}
                <Button type="button" onClick={() => void options.refetch()}>
                  {t("retry")}
                </Button>
              </p>
            )}
            {validationError && <p role="alert">{validationError}</p>}
            {invalid && <p role="alert">{t("calInvalidDates")}</p>}
            {draft.uncertain === "true" && <p role="alert">{tr("El guardado no se pudo confirmar. Cierra el editor y actualiza el calendario para comprobar si se guardó antes de crear otro evento. No vuelvas a enviarlo sin revisarlo.", "The save could not be confirmed. Close the editor and refresh the calendar to check whether it saved before creating another event. Review the result before submitting again.")}</p>}
            {mutation.isError && draft.uncertain !== "true" && (
              <p role="alert">
                {draft.aiPayload
                  ? tr(
                      "No se pudo confirmar el resultado. Comprueba el calendario antes de intentar crear otro evento.",
                      "The result could not be confirmed. Check the calendar before attempting another event.",
                    )
                  : mutation.error instanceof ApiError
                    ? mutation.error.message
                    : t("calFailed")}
              </p>
            )}
          </div>
          <footer className="event-editor-footer">
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              onClick={review ? () => setReview(false) : close}
            >
              {review
                ? tr("Volver a editar", "Back to editing")
                : t("calCancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                mutation.isPending ||
                draft.uncertain === "true" ||
                !draft.title.trim() ||
                (!draft.id &&
                  draft.type === "work_visit" &&
                  (!draft.clientId || !draft.primaryServiceId))
              }
            >
              {mutation.isPending
                ? t("loading")
                : review
                  ? tr("Confirmar y guardar", "Confirm and save")
                  : t("calSave")}
            </Button>
          </footer>
        </form>
      )}
    </dialog>
  );
}
