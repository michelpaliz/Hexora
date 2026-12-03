import { confirmMessage } from "@/components/confirmation";
import { useAppendMotion } from "@/components/motion/motion";
import { useNavigate } from "react-router-dom";
import { Sparkles, Plus } from "lucide-react";
import { HexoraChatComposer } from "@/components/chat/hexora-chat-composer";
import { AssistantText } from "@/components/chat/assistant-text";
import "./contextual-planning.css";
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
  planningKey, planningMessage, emptyPlanningSession, type PlanningSession, type PlanningContext,
} from "./planning-contracts";
const MapCanvas = lazy(() => import("@/features/map/map-canvas"));
export default function CalendarPlanning({ date, context = "calendar", location }: {
  date: string; context?: PlanningContext; location?: {id:string; name:string; label?:string|null};
}) {
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const navigate = useNavigate();
  const editorOpen = useWorkspace((s) => !!s.calendarDraft);
  const { groupId, scope, canPlan } = useCalendarAccess();
  const client = useQueryClient();
  const calendarPrompt = useWorkspace(s => s.calendarPrompt);
  const mapPrompt = useWorkspace(s => s.mapPlanning.prompt);
  const prompt = context === "map" ? mapPrompt : calendarPrompt;
  const setPrompt = (value: string) => context === "map"
    ? useWorkspace.getState().setMapPlanning({prompt:value}) : useWorkspace.getState().setCalendarPrompt(value);
  const key = planningKey(scope, date, context);
  const saved = useQuery<PlanningSession>({queryKey:key, queryFn:emptyPlanningSession,
    initialData:emptyPlanningSession, enabled:false, gcTime:Infinity});
  const { plan, applied, uncertain } = saved.data;
  const turns = saved.data.turns ?? [];
  const messageList = useRef<HTMLDivElement>(null);
  useAppendMotion(messageList, turns.map((_, i) => String(i)), `${scope}:${context}:${date}`);
  const bottom = useRef<HTMLDivElement>(null);
  const assistant = plan.eventAssistant;
  const items = assistant?.items ?? (assistant ? [assistant] : []);
  const [routeSelection, setRouteSelection] = useState<string | null>(null);
  const [pending, setPending] = useState(false),
    [error, setError] = useState(false);
  const flight = useRef<AbortController | null>(null);
  useEffect(() => {
    setPending(false); setError(false);
    return () => { flight.current?.abort(); flight.current = null; };
  }, [scope, date, context]);
  useEffect(() => { bottom.current?.scrollIntoView({block:"nearest"}); }, [turns.length]);
  async function reset() {
    if (pending || editorOpen) return;
    if (uncertain && !(await confirmMessage(tr("El guardado anterior puede haberse completado. Revisa primero el calendario para evitar duplicados. ¿Ya lo has revisado y quieres iniciar otra conversación?", "The previous save may have completed. Check the calendar first to avoid duplicates. Have you checked it and want to start another conversation?"), "save"))) return;
    if (!uncertain && (turns.length || prompt.trim()) && !(await confirmMessage(tr("¿Iniciar una nueva conversación? Se borrarán los mensajes temporales y la propuesta sin guardar.", "Start a new conversation? Temporary messages and the unsaved proposal will be cleared."), "save"))) return;
    client.setQueryData(key, emptyPlanningSession()); setPrompt(""); setError(false);
  }
  async function generate() {
    if (!canPlan || !prompt.trim() || prompt.trim().length > 4000 || flight.current || uncertain || editorOpen) return;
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
            message: planningMessage(prompt, date, context, location),
            requestHistory: assistant?.requestHistory ?? [],
            proposedClientIds: assistant?.proposedClientIds ?? [],
          },
        }),
      );
      if (controller.signal.aborted || useWorkspace.getState().scope !== scope) return;
      client.setQueryData(key, {
        ...saved.data,
        turns: [...turns, {role:"user",content:prompt.trim()}, {role:"assistant",content:response.message}].slice(-80),
        plan: response,
        applied: [],
        uncertain: false,
        request: prompt,
      });
      if (useWorkspace.getState().scope === scope) setPrompt("");
    } catch {
      if (flight.current === controller) setError(true);
    } finally {
      clearTimeout(timer);
      if (flight.current === controller) { flight.current = null; setPending(false); }
    }
  }
  async function editProposal(index: number) {
    if (!canPlan || pending || uncertain || applied.includes(index)) return;
    if (
      useWorkspace.getState().calendarDraft &&
      !(await confirmMessage(t("calDiscard"), "discard"))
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
        aiContext: context,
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
      if (context === "map") void navigate("/calendar");
    } catch {
      setError(true);
    }
  }
  async function apply(index: number) {
    if (!canPlan || flight.current || uncertain || editorOpen || applied.includes(index))
      return;
    const entry = items[index];
    if (!entry || !entry.canCreate) return;
    if (!(await confirmMessage(t("calReview"), "continue"))) return;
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
      if (controller.signal.aborted || useWorkspace.getState().scope !== scope) return;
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
      if (flight.current === controller) setError(true);
    } finally {
      if (flight.current === controller) { flight.current = null; setPending(false); }
    }
  }
  async function routeAction(confirm: boolean, nextItems = items) {
    if (!canPlan || flight.current || !assistant?.routeProposal || uncertain || editorOpen || applied.length > 0)
      return;
    if (confirm && !(await confirmMessage(t("calReview"), "continue"))) return;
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
      if (controller.signal.aborted || useWorkspace.getState().scope !== scope) return;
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
      if (flight.current === controller) setError(true);
    } finally {
      if (flight.current === controller) { flight.current = null; setPending(false); }
    }
  }
  if (!canPlan) return null;
  return (
    <section className="ai-chat contextual-planning">
      <header className="contextual-planning-header">
        <Sparkles size={18} aria-hidden="true" /><h2>{t("calPlan")}</h2>
        <span>{date}{location ? ` · ${location.name}` : ""}</span>
        <Button size="icon" variant="ghost" disabled={pending || editorOpen} title={tr("Nueva conversación", "New conversation")} aria-label={tr("Nueva conversación", "New conversation")} onClick={reset}><Plus size={18}/></Button>
      </header>
      <div className="contextual-planning-layout">
        <div className="contextual-planning-conversation">
          <div ref={messageList} className="contextual-planning-messages" role="log" aria-label={tr("Conversación de planificación", "Planning conversation")} aria-live="polite">
            {!turns.length && <div className="contextual-planning-empty"><Sparkles size={24} aria-hidden="true"/><h3>{tr(context === "map" ? "Planifica visitas y rutas" : "Planifica tu calendario", context === "map" ? "Plan visits and routes" : "Plan your calendar")}</h3><p>{t("calPlanningIntro")}</p>
              <Button variant="secondary" onClick={() => setPrompt(tr(context === "map" ? "Organiza las visitas de los clientes para la fecha seleccionada y prepara una ruta." : "Planifica las visitas pendientes para la fecha seleccionada.", context === "map" ? "Organize client visits for the selected date and prepare a route." : "Plan pending visits for the selected date."))}>{tr("Empezar una planificación", "Start planning")}</Button>
            </div>}
            {turns.map((turn,index) => <div key={index} data-motion-message={String(index)} className="chat-message" data-own={turn.role === "user" || undefined}><strong>{turn.role === "user" ? tr("Tú", "You") : t("aiChat")}</strong><AssistantText text={turn.content}/></div>)}
            {pending && <p role="status">{t("aiThinking")}</p>}
            {error && <p role="alert">{t("error")}</p>}
            {uncertain && <p role="alert">{t("calFailed")} {t("calRetryPreview")}</p>}
            <div ref={bottom}/>
          </div>
          <HexoraChatComposer voice voiceContext={`${context}:${date}`} value={prompt} onChange={setPrompt} onSend={() => void generate()} disabled={pending || uncertain || editorOpen} label={t("aiQuestion")} sendLabel={t("calGenerate")} description={tr("Conversación temporal. Las propuestas solo se guardan al confirmar.", "Temporary conversation. Proposals are saved only after confirmation.")}/>
        </div>
        <aside className="contextual-planning-proposals" aria-label={t("calProposal")}>
          {!items.length && <p className="contextual-planning-placeholder">{tr("Las propuestas aparecerán aquí para revisarlas antes de guardar.", "Proposals will appear here for review before saving.")}</p>}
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
        </aside>
      </div>
    </section>
  );
}
