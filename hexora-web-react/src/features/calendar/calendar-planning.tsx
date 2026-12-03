import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { api } from "@/services/api";

import { Button } from "@/components/ui/button";
import { EditingSurface } from "@/components/surfaces";
import { useCalendarAccess } from "./use-calendar";
import {
  checkedPayload,
  planningSchema,
  type Plan,
} from "./planning-contracts";
const MapCanvas = lazy(() => import("@/features/map/map-canvas"));
export default function CalendarPlanning({ date }: { date: string }) {
  const { t, locale } = useLocale();
  const editorOpen = useWorkspace((s) => !!s.calendarDraft);
  const { groupId, scope, canPlan } = useCalendarAccess();
  const client = useQueryClient();
  const prompt = useWorkspace((s) => s.calendarPrompt),
    setPrompt = useWorkspace((s) => s.setCalendarPrompt);
  const key = ["business", scope, "calendarPlanning", date];
  const saved = useQuery<{
    plan: Plan;
    applied: number[];
    uncertain: boolean;
    request: string;
  }>({
    queryKey: key,
    queryFn: () => ({
      plan: { message: "" },
      applied: [],
      uncertain: false,
      request: "",
    }),
    initialData: {
      plan: { message: "" },
      applied: [],
      uncertain: false,
      request: "",
    },
    enabled: false,
    gcTime: Infinity,
  });
  const { plan, applied, uncertain, request } = saved.data;
  const assistant = plan.eventAssistant;
  const items = assistant?.items ?? (assistant ? [assistant] : []);
  const [routeSelection, setRouteSelection] = useState<string | null>(null);
  const [pending, setPending] = useState(false),
    [error, setError] = useState(false);
  const flight = useRef<AbortController | null>(null);
  useEffect(() => () => flight.current?.abort(), []);
  async function generate() {
    if (!canPlan || !prompt.trim() || flight.current) return;
    const controller = new AbortController();
    flight.current = controller;
    setPending(true);
    setError(false);
    const timer = setTimeout(() => controller.abort(), 120000);
    try {
      const response = planningSchema.parse(
        await api.request("/insights/chat/events/preview", {
          method: "POST",
          signal: controller.signal,
          body: {
            groupId,
            locale,
            message: `Calendar context: selected date ${date}. Use this date only when the request does not specify another date. Request: ${prompt.trim()}`,
            requestHistory: assistant?.requestHistory ?? [],
            proposedClientIds: assistant?.proposedClientIds ?? [],
          },
        }),
      );
      client.setQueryData(key, {
        plan: response,
        applied: [],
        uncertain: false,
        request: prompt,
      });
      if (useWorkspace.getState().scope === scope) setPrompt("");
    } catch {
      setError(true);
    } finally {
      clearTimeout(timer);
      flight.current = null;
      setPending(false);
    }
  }
  function editProposal(index: number) {
    if (!canPlan || pending || uncertain || applied.includes(index)) return;
    if (
      useWorkspace.getState().calendarDraft &&
      !window.confirm(t("calDiscard"))
    )
      return;
    try {
      const payload = checkedPayload(
        items[index]?.preview?.eventPayload,
        groupId,
      );
      const local = (value: string) => {
        const date = new Date(value);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
      };
      const photos = payload.completionRequirements as
        | {
            requirePhotos?: boolean;
            requireBeforeAfterPhotos?: boolean;
            minPhotos?: number;
          }
        | undefined;
      useWorkspace.getState().setCalendarDraft({
        editorKey: crypto.randomUUID(),
        id: payload.operation === "update_event" ? String(payload.eventId) : "",
        task: "false",
        aiPayload: JSON.stringify(payload),
        aiDate: date,
        aiIndex: String(index),
        title: payload.title,
        startDate: local(payload.startDate),
        endDate: local(payload.endDate),
        description: String(payload.description ?? ""),
        note: String(payload.note ?? ""),
        localization: String(payload.localization ?? ""),
        type: String(payload.type ?? "work_visit"),
        clientId: String(payload.clientId ?? ""),
        primaryServiceId: String(payload.primaryServiceId ?? ""),
        recipients: JSON.stringify(payload.recipients ?? []),
        visitServices: JSON.stringify(payload.visitServices ?? []),
        allDay: String(payload.allDay ?? false),
        notifyOwner: String(payload.notifyOwner ?? true),
        reminderTime: String(payload.reminderTime ?? 0),
        repeat: "keep",
        series: String(!!payload.recurrenceRule),
        requirePhotos: String(photos?.requirePhotos ?? false),
        requireBeforeAfterPhotos: String(
          photos?.requireBeforeAfterPhotos ?? false,
        ),
        minPhotos: String(photos?.minPhotos ?? 1),
      });
    } catch {
      setError(true);
    }
  }
  async function apply(index: number) {
    if (!canPlan || flight.current || uncertain || applied.includes(index))
      return;
    const entry = items[index];
    if (!entry || !entry.canCreate) return;
    if (!window.confirm(t("calReview"))) return;
    const controller = new AbortController();
    flight.current = controller;
    setPending(true);
    setError(false);
    // Mark an in-flight write uncertain in the scoped cache. A remount must never offer a duplicate confirmation.
    client.setQueryData(key, { ...saved.data, uncertain: true });
    try {
      const eventPayload = checkedPayload(entry.preview?.eventPayload, groupId);
      const response = planningSchema.parse(
        await api.request("/insights/chat/events/confirm", {
          method: "POST",
          signal: controller.signal,
          body: { groupId, locale, confirm: true, eventPayload },
        }),
      );
      if (
        !["created", "updated"].includes(response.eventAssistant?.status ?? "")
      )
        throw new Error("Unconfirmed result");
      client.setQueryData(key, {
        ...saved.data,
        applied: [...applied, index],
        uncertain: false,
      });
      await client.invalidateQueries({
        queryKey: ["business", scope, "calendar"],
      });
    } catch {
      setError(true);
    } finally {
      flight.current = null;
      setPending(false);
    }
  }
  async function routeAction(confirm: boolean, nextItems = items) {
    if (!canPlan || flight.current || !assistant?.routeProposal || uncertain)
      return;
    if (confirm && !window.confirm(t("calReview"))) return;
    const controller = new AbortController();
    flight.current = controller;
    setPending(true);
    setError(false);
    if (confirm) client.setQueryData(key, { ...saved.data, uncertain: true });
    try {
      nextItems.forEach((item) =>
        checkedPayload(item.preview?.eventPayload, groupId),
      );
      const response = planningSchema.parse(
        await api.request(
          `/insights/chat/events/route${confirm ? "/confirm" : ""}`,
          {
            method: "POST",
            signal: controller.signal,
            body: {
              groupId,
              locale,
              items: nextItems,
              revision: assistant.routeProposal.revision + (confirm ? 0 : 1),
              ...(confirm ? { confirm: true } : {}),
            },
          },
        ),
      );
      if (confirm) {
        if (response.eventAssistant?.status !== "created")
          throw new Error("Unconfirmed result");
        client.setQueryData(key, {
          ...saved.data,
          applied: items.map((_, index) => index),
          uncertain: false,
        });
        await client.invalidateQueries({
          queryKey: ["business", scope, "calendar"],
        });
      } else
        client.setQueryData(key, {
          ...saved.data,
          plan: response,
          applied: [],
          uncertain: false,
        });
    } catch {
      setError(true);
    } finally {
      flight.current = null;
      setPending(false);
    }
  }
  if (!canPlan) return null;
  return (
    <section className="ai-chat">
      <h2>{t("calPlan")}</h2>
      <p>{t("calPlanningIntro")}</p>
      <p>
        {t("calDate")}: {date}
      </p>
      {request && (
        <div className="chat-message" data-own="true">
          {request}
        </div>
      )}
      {plan.message && (
        <div className="chat-message">
          <strong>{t("aiChat")}</strong>
          <p>{plan.message}</p>
        </div>
      )}
      {items.map((entry, index) => {
        const p = entry.preview;
        if (!p) return null;
        return (
          <div key={index} className="calendar-proposal">
            <EditingSurface>
              <h3>{p.title || t("calProposal")}</h3>
              <p>
                {t(
                  applied.includes(index)
                    ? "calApplied"
                    : entry.canCreate
                      ? "calProposal"
                      : "calClarify",
                )}
              </p>
              <dl>
                {(
                  [
                    ["start", p.startDate],
                    ["end", p.endDate],
                    ["description", p.description],
                    ["calLocation", p.localization],
                    ["clients", p.clientName],
                    ["services", p.serviceName],
                    ["calAssignees", p.teamNames?.join(", ")],
                  ] as const
                ).map(
                  ([label, value]) =>
                    value && (
                      <div key={label}>
                        <dt>{t(label)}</dt>
                        <dd>
                          {["start", "end"].includes(label) &&
                          Number.isFinite(Date.parse(value))
                            ? new Intl.DateTimeFormat(locale, {
                                dateStyle: "full",
                                timeStyle: "short",
                              }).format(new Date(value))
                            : value}
                        </dd>
                      </div>
                    ),
                )}
              </dl>
              {p.assumptions?.map((value, i) => (
                <p key={i}>{value}</p>
              ))}
              {p.clarificationQuestion && <p>{p.clarificationQuestion}</p>}
              {p.allDay && <p>{t("calAllDay")}</p>}
              {p.completionRequirements?.requirePhotos && (
                <p>
                  {t("calRequirePhotos")}:{" "}
                  {p.completionRequirements.minPhotos ?? 1}
                </p>
              )}
              {p.completionRequirements?.requireBeforeAfterPhotos && (
                <p>{t("calRequireBeforeAfter")}</p>
              )}
              {!!p.recurrenceRule && <p>{t("calSeries")}</p>}
              {entry.canCreate &&
                !applied.includes(index) &&
                (!assistant?.routeProposal ? (
                  <>
                    {" "}
                    <Button
                      variant="secondary"
                      disabled={pending || uncertain || editorOpen}
                      onClick={() => editProposal(index)}
                    >
                      {locale === "es" ? "Editar propuesta" : "Edit proposal"}
                    </Button>
                    <Button
                      disabled={pending || uncertain || editorOpen}
                      onClick={() => void apply(index)}
                    >
                      {t("calApply")}
                    </Button>
                  </>
                ) : null)}
            </EditingSurface>
          </div>
        );
      })}
      {assistant?.routeProposal && (
        <EditingSurface>
          <h3>{t("calRoute")}</h3>
          {!!assistant.routeProposal.stops?.length && (
            <Suspense fallback={<p>{t("loading")}</p>}>
              <MapCanvas
                locations={assistant.routeProposal.stops.map((stop, index) => ({
                  id: String(index),
                  name: `${index + 1}. ${stop.clientName}`,
                  longitude: stop.coordinates[0],
                  latitude: stop.coordinates[1],
                }))}
                selected={routeSelection}
                onSelect={setRouteSelection}
                fit={assistant.routeProposal.revision}
                route={assistant.routeProposal.geometry}
              />
            </Suspense>
          )}
          <ol>
            {items.map((entry, index) => (
              <li key={index}>
                {entry.preview?.title}
                <Button
                  variant="ghost"
                  disabled={
                    pending || uncertain || index === 0 || applied.length > 0
                  }
                  onClick={() => {
                    const next = [...items];
                    [next[index - 1], next[index]] = [
                      next[index],
                      next[index - 1],
                    ];
                    void routeAction(false, next);
                  }}
                >
                  {t("calEarlier")}
                </Button>
                <Button
                  variant="ghost"
                  disabled={
                    pending ||
                    uncertain ||
                    index === items.length - 1 ||
                    applied.length > 0
                  }
                  onClick={() => {
                    const next = [...items];
                    [next[index], next[index + 1]] = [
                      next[index + 1],
                      next[index],
                    ];
                    void routeAction(false, next);
                  }}
                >
                  {t("calLater")}
                </Button>
              </li>
            ))}
          </ol>
          {assistant.routeProposal.legs?.map((leg, index) => (
            <p key={index}>
              {index + 1} → {index + 2}:{" "}
              {new Intl.NumberFormat(locale, {
                maximumFractionDigits: 1,
              }).format(leg.distanceMeters / 1000)}{" "}
              km · {Math.ceil(leg.durationSeconds / 60)} min
            </p>
          ))}
          {assistant.routeProposal.status !== "ready" && (
            <p role="status">{t("calRouteUnavailable")}</p>
          )}
          {!applied.length && (
            <div className="calendar-actions">
              <Button
                variant="secondary"
                disabled={pending || uncertain || editorOpen}
                onClick={() => void routeAction(false)}
              >
                {t("calRecalculate")}
              </Button>
              <Button
                disabled={
                  pending ||
                  uncertain ||
                  assistant.routeProposal.status !== "ready"
                }
                onClick={() => void routeAction(true)}
              >
                {t("calApply")}
              </Button>
            </div>
          )}
        </EditingSurface>
      )}
      {uncertain && (
        <p role="alert">
          {t("calFailed")} {t("calRetryPreview")}
        </p>
      )}
      {error && <p role="alert">{t("error")}</p>}
      {pending && <p role="status">{t("aiThinking")}</p>}
      <form
        className="ai-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void generate();
        }}
      >
        <textarea
          aria-label={t("aiQuestion")}
          maxLength={4000}
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={pending}
        />
        <Button
          type="submit"
          disabled={pending || !prompt.trim() || editorOpen}
        >
          {t("calGenerate")}
        </Button>
      </form>
    </section>
  );
}
