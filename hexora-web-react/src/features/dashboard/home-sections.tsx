import { newEventDraft } from "@/features/calendar/new-event-draft";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Plus,
  FileText,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
  Clock,
  CloudSun,
  ListTodo,
  CalendarRange,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useQueries, useQuery, useIsMutating } from "@tanstack/react-query";
import { Help } from "@/components/ui/tooltip";
import {
  buildBuckets,
  coverage,
  isMonthKey,
  selectionTotals,
  yearsNeedingMonths,
  type Granularity,
  type PeriodSelection,
} from "./bank-dashboard-data";
import Decimal from "decimal.js";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { NavigationIcon } from "@/components/navigation-icon";
import { useWorkspace, type Destination } from "@/stores/workspace";
import {
  useCalendarAccess,
  useCalendarEvents,
} from "@/features/calendar/use-calendar";
import {
  calendarDays,
  localDate,
  overlapsDay,
  parseTasks,
} from "@/features/calendar/contracts";
import { fetchBankAnalytics } from "@/features/bank/analytics-data";
import { weatherSchema } from "@/components/workspace-bottom-bar";
import {
  monthPeriod,
  parseHomeDocuments,
  parseHomeFinance,
  safeTime,
  type recentInvoiceSchema,
} from "./home-data";
import "./home.css";
import { BankingOverview } from "./banking-overview";

type Open = (id: Destination) => void;
export function HomeSection({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={`home-${id}`} className="home-section">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
function useHome() {
  const { business, canRead, canReadWorkers } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  return {
    business,
    canRead,
    canReadWorkers,
    user,
    groupId,
    scope,
    locale,
    t,
    tr: (en: string, es: string) => (locale === "es" ? es : en),
  };
}
export function HomeAgenda({ onOpen, preview = false, onDetails }: { onOpen: Open; preview?: boolean; onDetails?: () => void }) {
  const { locale, t, tr, user, canRead, groupId, scope } = useHome();
  const { accessReady, canEdit } = useCalendarAccess();
  const draft = useWorkspace(s => s.calendarDraft);
  const writing = useIsMutating({ mutationKey: ["business", scope, "calendarWrite"] });
  const [allPending, setAllPending] = useState(false);
  const [day, setDay] = useState(localDate());
  const days = calendarDays(day, "week");
  const end = new Date(days[6]);
  end.setDate(end.getDate() + 90);
  const query = useCalendarEvents(
    { from: days[0].toISOString(), to: end.toISOString() },
    accessReady,
  );
  const tasks = useQuery({
    queryKey: ["business", scope, "homePendingEvents"],
    enabled: accessReady && !preview,
    queryFn: async ({ signal }) =>
      parseTasks(
        await api.request(`/events/group/${encodeURIComponent(groupId)}`, {
          signal,
        }),
        groupId,
      )
        .filter(
          (e) =>
            !e.isDone &&
            (canRead ||
              e.ownerId === entityId(user) ||
              e.recipients?.includes(entityId(user))),
        )
        .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate)),
    retry: false,
  });
  const visible = (query.data ?? []).filter(
    (e) =>
      canRead ||
      e.ownerId === entityId(user) ||
      e.recipients?.includes(entityId(user)),
  );
  const selected = visible.filter((e) =>
    overlapsDay(e, new Date(`${day}T00:00:00`)),
  );
  const upcomingAll = visible
    .filter(
      (e) =>
        !e.isDone &&
        Date.parse(e.startDate) > Date.now() &&
        !selected.some((item) => item.id === e.id),
    )
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
  const upcoming = upcomingAll.slice(0, 4);
  const today = new Date(`${localDate()}T00:00:00`);
  const todayCount = query.isSuccess && today >= days[0] && today < end ? visible.filter(e => overlapsDay(e, today)).length : undefined;
  const status = (e: typeof visible[number]) => e.isDone ? tr("Completed", "Completado") : e.status || tr("Pending", "Pendiente");
  const eventTime = (e: typeof visible[number]) => e.allDay ? tr("All day", "Todo el día") : new Intl.DateTimeFormat(locale, {hour:"2-digit", minute:"2-digit"}).format(new Date(e.startDate));
  const open = (view = "agenda", date = day) => {
    useWorkspace
      .getState()
      .setCalendarFilters({ date, month: date.slice(0, 7), view, page: 0 });
    onOpen("calendar");
  };
  if (preview) return <HomeSection id="agenda" title={tr("Today’s agenda", "Agenda de hoy")}
    action={<Button variant="ghost" onClick={onDetails}>{tr("View agenda", "Ver agenda")} →</Button>}>
    {query.isPending ? <State>{t("loading")}</State> : query.isError ? <State error>{t("error")}<Button onClick={() => void query.refetch()}>{t("retry")}</Button></State>
      : !selected.length ? <div className="home-day-empty"><CalendarCheck size={24} aria-hidden /><div><strong>{tr("Your day is clear", "Tu día está libre")}</strong><p>{tr("No events on this day.", "No hay eventos este día.")}</p><Button variant="ghost" onClick={() => open("day")}>{tr("Open calendar", "Abrir calendario")}</Button></div></div>
      : <ul className="home-items">{selected.slice(0, 3).map(e => <li key={e.id}><button onClick={() => open("day", localDate(new Date(e.startDate)))}>
        <strong>{e.title}<small>{e.isDone ? tr("Completed", "Completado") : tr("Scheduled", "Programado")}</small></strong><span>{e.allDay ? tr("All day", "Todo el día") : new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(e.startDate))}</span>
      </button></li>)}</ul>}
    {selected.length > 3 && <small>{tr("More events in Agenda", "Más eventos en Agenda")} · {selected.length}</small>}
  </HomeSection>;
  return (
    <HomeSection
      id="agenda"
      title={tr("Your workday", "Tu jornada")}
      action={
        <Button variant="ghost" onClick={() => open()}>
          <NavigationIcon destination="calendar" size={16} />
          {t("calendar")}
        </Button>
      }
    >
      <div className="home-operational-summary">
        {[{ label: tr("Today's events", "Eventos de hoy"), value: todayCount, icon: CalendarCheck },
          { label: tr("Upcoming events", "Próximos eventos"), value: query.isSuccess ? upcomingAll.length : undefined, icon: Clock },
          { label: tr("Pending tasks", "Tareas pendientes"), value: tasks.isSuccess ? tasks.data.length : undefined, icon: ListTodo }].map(({label,value,icon:Icon}) => <div key={label}><Icon size={18} aria-hidden /><span>{label}<strong title={value === undefined ? tr("Data unavailable or outside the loaded period", "Datos no disponibles o fuera del período cargado") : undefined}>{value ?? "—"}</strong></span></div>)}
      </div>
      <div className="home-week-controls">
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr("Previous week", "Semana anterior")}
          title={tr("Previous week", "Semana anterior")}
          onClick={() => {
            const d = new Date(`${day}T12:00:00`);
            d.setDate(d.getDate() - 7);
            setDay(localDate(d));
          }}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </Button>
        <label className="home-date-picker">
          <CalendarRange size={16} aria-hidden />
          <span>{new Intl.DateTimeFormat(locale, {month:"long", year:"numeric"}).format(new Date(`${day}T12:00:00`))}</span>
          <input
            aria-label={t("date")}
            onClick={event => { try { event.currentTarget.showPicker?.(); } catch { /* Native keyboard/input fallback. */ } }}
            type="date"
            value={day}
            onChange={(e) => e.target.value && setDay(e.target.value)}
          />
        </label>
        <Button variant="ghost" onClick={() => setDay(localDate())}>
          {tr("Today", "Hoy")}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr("Next week", "Semana siguiente")}
          title={tr("Next week", "Semana siguiente")}
          onClick={() => {
            const d = new Date(`${day}T12:00:00`);
            d.setDate(d.getDate() + 7);
            setDay(localDate(d));
          }}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </Button>
      </div>
      <div className="home-week">
        {days.map((d) => (
          <button
            key={localDate(d)}
            aria-current={localDate(d) === localDate() ? "date" : undefined}
            aria-pressed={day === localDate(d)}
            onClick={() => setDay(localDate(d))}
            aria-label={new Intl.DateTimeFormat(locale, {
              dateStyle: "full",
            }).format(d)}
          >
            <small>
              {new Intl.DateTimeFormat(locale, { weekday: "short" }).format(d)}
            </small>
            <strong>{d.getDate()}</strong>
            <span aria-hidden>
              {visible.some((e) => overlapsDay(e, d)) ? "•" : "\u00a0"}
            </span>
          </button>
        ))}
      </div>
      <div className="home-day-heading"><h3>{new Intl.DateTimeFormat(locale, {weekday:"long", day:"numeric", month:"short"}).format(new Date(`${day}T12:00:00`))}</h3>
        {canEdit && <Button disabled={writing > 0} onClick={() => {
          if (!useWorkspace.getState().calendarDraft) useWorkspace.getState().setCalendarDraft(newEventDraft(day));
          open("day");
        }}><Plus size={16} aria-hidden />{draft ? tr("Resume event", "Continuar evento") : tr("New event", "Nuevo evento")}</Button>}
      </div>
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : selected.length ? (
        <ul className="home-items home-day-events">
          {selected.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => open("day", localDate(new Date(e.startDate)))}
              >
                <span className="home-event-title"><strong>{e.title}</strong><small>{[e.localization, status(e)].filter(Boolean).join(" · ")}</small></span>
                <span>
                  {e.allDay
                    ? tr("All day", "Todo el día")
                    : new Intl.DateTimeFormat(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(e.startDate))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="home-day-empty">
          <CalendarCheck size={22} aria-hidden="true" />
          <p>{tr("No events on this day.", "No hay eventos este día.")}</p>
        </div>
      )}
      <h3 className="home-subheading">
        <ListTodo size={16} aria-hidden="true" />
        {tr("Pending tasks", "Tareas pendientes")}
        {tasks.isSuccess && (
          <span className="home-count">{tasks.data.length}</span>
        )}
      </h3>
      {tasks.isPending ? (
        <State>{t("loading")}</State>
      ) : tasks.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void tasks.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <>
          {!tasks.data?.length && (
            <p className="home-empty-copy">
              {tr("No pending tasks.", "No hay tareas pendientes.")}
            </p>
          )}
          <ul className="home-items">
            {tasks.data?.slice(0, allPending ? undefined : 4).map((e) => (
              <li key={e.id}>
                <button
                  onClick={() => open("day", localDate(new Date(e.startDate)))}
                >
                  <ListTodo size={18} aria-hidden />
                  <span className="home-event-title"><strong>{e.title}</strong><small>{status(e)}</small></span>
                  <time>
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: "medium",
                    }).format(new Date(e.startDate))}
                  </time>
                </button>
              </li>
            ))}
          </ul>
          {(tasks.data?.length ?? 0) > 4 && (
            <Button variant="ghost" onClick={() => setAllPending(!allPending)}>
              {allPending
                ? tr("Show fewer", "Ver menos")
                : tr("View all tasks", "Ver todas las tareas")}
            </Button>
          )}
        </>
      )}
      <h3 className="home-subheading">
        <Clock size={16} aria-hidden="true" />
        {tr("Upcoming events", "Próximos eventos")}
      </h3>
      <p className="home-loaded-range">{tr("Loaded period", "Período cargado")}: {new Intl.DateTimeFormat(locale, {dateStyle:"medium"}).format(days[0])} – {new Intl.DateTimeFormat(locale, {dateStyle:"medium"}).format(new Date(end.getTime() - 1))} · {tr("Showing up to 4 events", "Hasta 4 eventos visibles")}</p>
      {query.isSuccess && !upcoming.length && (
        <p className="home-empty-copy">
          {tr(
            "No other upcoming events in the loaded period.",
            "No hay más eventos próximos en el período cargado.",
          )}
        </p>
      )}
      {!query.isPending && !query.isError && (
        <ul className="home-items">
          {upcoming.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => open("day", localDate(new Date(e.startDate)))}
              >
                <span className="home-event-title"><strong>{e.title}</strong><small>{[e.localization, status(e)].filter(Boolean).join(" · ")}</small></span>
                <time>
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                  }).format(new Date(e.startDate))}<small>{eventTime(e)}</small>
                </time>
              </button>
            </li>
          ))}
        </ul>
      )}
    </HomeSection>
  );
}
export function HomeActivity({
  rows,
  onOpen,
  onDetails, loading = false, error = false, onRetry,
}: {
  rows: z.infer<typeof recentInvoiceSchema>[] | undefined;
  onOpen: Open;
  onDetails?: () => void;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  const { t, locale, tr } = useHome();
  return (
    <HomeSection
      id="activity"
      title={tr("Recent activity", "Actividad reciente")}
      action={
        <Button variant="ghost" onClick={onDetails ?? (() => onOpen("invoices"))}>
          {tr("View all", "Ver todo")}
        </Button>
      }
    >
      {loading ? <State>{t("loading")}</State> : error ? <State error>{t("error")}<Button onClick={onRetry}>{t("retry")}</Button></State> : rows === undefined ? (
        <p>
          {tr(
            "Activity is unavailable. Retry the invoice summary above.",
            "Actividad no disponible. Reintenta el resumen de facturas de arriba.",
          )}
        </p>
      ) : !rows.length ? (
        <p>
          {tr("No recent activity yet.", "Todavía no hay actividad reciente.")}
        </p>
      ) : (
        <ul className="home-items">
          {rows.map((r, i) => (
            <li key={r.id || r._id || i}>
              <button
                onClick={() => {
                  useWorkspace.getState().setFilters({
                    search: r.invoiceNumber || "",
                    status: "all",
                    payment: "all",
                    from: "",
                    to: "",
                  });
                  onOpen("invoices");
                }}
              >
                <FileText size={18} aria-hidden className="home-activity-icon" />
                <span className="home-activity-title">
                  <strong>{r.invoiceNumber || t("invoices")}</strong>
                  <small>{r.clientName || "—"}{r.status && <> · {r.status === "issued" ? tr("Issued", "Emitida") : r.status === "draft" ? tr("Draft", "Borrador") : r.status === "cancelled" ? tr("Cancelled", "Anulada") : r.status}</>}</small>
                </span>
                <time>
                  {safeTime(r.issueDate)
                    ? new Intl.DateTimeFormat(locale, {
                        dateStyle: "medium",
                      }).format(new Date(r.issueDate!))
                    : "—"}
                </time>
              </button>
            </li>
          ))}
        </ul>
      )}
    </HomeSection>
  );
}
export function HomeFinance({ onOpen, now }: { onOpen: Open; now: Date }) {
  const { groupId, scope, locale, tr, t, canRead } = useHome();
  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [scope]);
  const selected = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const period = monthPeriod(selected);
  const summaries = useQueries({ queries: [
    { key: "income", path: "/invoices/summary", status: "issued" },
    { key: "expenses", path: "/expenses/summary-totals", status: "" },
  ].map(({ key, path, status }) => ({
    queryKey: ["business", scope, "homeFinanceDetails", key, period],
    enabled: canRead && !!groupId,
    queryFn: async ({ signal }: { signal: AbortSignal }) => parseHomeFinance(
      await api.request(`${path}?${new URLSearchParams({ groupId, ...period, currency: "EUR", ...(status ? { status } : {}) })}`, { signal }), groupId),
    retry: false,
  })) });
  const [income, expense] = summaries;
  const issued = income.isError ? undefined : income.data;
  const spent = expense.isError ? undefined : expense.data;
  const busy = summaries.some(q => q.isFetching);
  const money = (value: number | undefined) => value === undefined ? "—" : new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(value);
  const refresh = () => { summaries.forEach(q => { void q.refetch(); }); };
  const metrics = [
    { label: tr("Issued invoices", "Facturación emitida"), value: issued?.total, detail: tr("Invoice totals, including tax", "Total de facturas, con impuestos"), destination: "invoices" },
    { label: tr("Recorded expenses", "Gastos registrados"), value: spent?.total, detail: tr("Expense totals, including tax", "Total de gastos, con impuestos"), destination: "expenses" },
    { label: tr("Difference", "Diferencia"), value: issued && spent ? new Decimal(issued.total).minus(spent.total).toNumber() : undefined, detail: tr("Issued invoices minus expenses", "Facturación emitida menos gastos"), destination: "incomeAnalysis" },
  ] as const;
  return (
    <HomeSection id="finance" title={tr("Financial overview", "Resumen financiero")} action={
      <Button variant="ghost" disabled={busy} onClick={refresh}><RefreshCw size={16} aria-hidden />{busy ? t("loading") : tr("Refresh", "Actualizar")}</Button>
    }>
      <div className="home-finance-period" aria-label={tr("Month selection", "Selección de mes")}>
        <Button variant="ghost" aria-label={tr("Previous month", "Mes anterior")} onClick={() => setOffset(v => v - 1)}><ChevronLeft size={18} /></Button>
        <strong aria-live="polite">{new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(selected)} · EUR</strong>
        <Button variant="ghost" aria-label={tr("Next month", "Mes siguiente")} onClick={() => setOffset(v => v + 1)}><ChevronRight size={18} /></Button>
        {offset !== 0 && <Button variant="ghost" onClick={() => setOffset(0)}>{tr("This month", "Este mes")}</Button>}
      </div>
      <div className="home-metrics home-finance-metrics" aria-busy={busy}>
        {metrics.map(metric => <button key={metric.destination} onClick={() => onOpen(metric.destination)}>
          <span>{metric.label}<ChevronRight size={16} aria-hidden /></span>
          <strong>{money(metric.value)}</strong><small>{metric.detail}</small>
        </button>)}
      </div>
      <p className="home-finance-caption">{tr("Based on document issue dates. These amounts do not represent collected cash or accounting profit. Only EUR documents are included.", "Según la fecha de emisión de los documentos. Estos importes no representan cobros ni beneficio contable. Solo se incluyen documentos en EUR.")}</p>
      <div className="home-finance-details">
        {[
          { title: tr("Invoice details", "Detalle de facturación"), query: income, data: issued, destination: "invoices" as const },
          { title: tr("Expense details", "Detalle de gastos"), query: expense, data: spent, destination: "expenses" as const },
        ].map(({ title, query, data, destination }) => <section key={destination} className="home-finance-card">
          <h3>{title}</h3>
          {query.isError ? <State error>{tr("Could not load this summary.", "No se pudo cargar este resumen.")} <Button onClick={() => void query.refetch()}>{t("retry")}</Button></State> : query.isPending ? <p role="status">{t("loading")}</p> : data && <>
            <dl>
              <div><dt>{tr("Documents", "Documentos")}</dt><dd>{new Intl.NumberFormat(locale).format(data.count)}</dd></div>
              <div><dt>{tr("Taxable base", "Base imponible")}</dt><dd>{money(data.subtotal)}</dd></div>
              <div><dt>{tr("Taxes", "Impuestos")}</dt><dd>{money(data.taxTotal)}</dd></div>
              <div><dt>{tr("Average per document", "Media por documento")}</dt><dd>{data.count ? money(new Decimal(data.total).div(data.count).toNumber()) : "—"}</dd></div>
            </dl>
            {data.count === 0 && <p>{tr("No documents in this month.", "No hay documentos en este mes.")}</p>}
            {data.mismatchCount > 0 && <p role="status">{tr("Documents with amount discrepancies to review", "Documentos con diferencias de importes para revisar")}: {data.mismatchCount}</p>}
          </>}
          <Button variant="ghost" onClick={() => onOpen(destination)}>{tr("View all documents", "Ver todos los documentos")}<ChevronRight size={16} aria-hidden /></Button>
        </section>)}
      </div>
      <nav className="home-finance-shortcuts" aria-label={tr("Finance shortcuts", "Accesos de finanzas")}>
        <Button variant="ghost" onClick={() => onOpen("incomeAnalysis")}>{tr("Income analysis", "Análisis de ingresos")}<ChevronRight size={16} aria-hidden /></Button>
        <Button variant="ghost" onClick={() => onOpen("receipts")}>{t("receipts")}<ChevronRight size={16} aria-hidden /></Button>
        <Button variant="ghost" onClick={() => onOpen("presupuestos")}>{tr("Quotations", "Presupuestos")}<ChevronRight size={16} aria-hidden /></Button>
      </nav>
    </HomeSection>
  );
}
export function HomeDocuments() {
  const { scope, groupId, locale, t, tr } = useHome();
  const [showAll, setShowAll] = useState(false);
  const query = useQuery({
    queryKey: ["business", scope, "homeDocuments"],
    queryFn: async ({ signal }) =>
      parseHomeDocuments(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/private-documents`,
          { signal },
        ),
        groupId,
        Number.MAX_SAFE_INTEGER,
      ),
    retry: false,
  });
  const categories: Record<string, [string, string]> = {
    contract: ["Contract", "Contrato"],
    loan: ["Loan", "Préstamo"],
    insurance: ["Insurance", "Seguro"],
    legal: ["Legal", "Legal"],
    tax: ["Tax", "Fiscal"],
    property: ["Property", "Propiedad"],
    other: ["Other", "Otro"],
  };
  return (
    <HomeSection
      id="documents"
      title={tr("Recent documents", "Documentos recientes")}
      action={
        <Button variant="ghost" onClick={() => setShowAll(!showAll)}>
          {showAll
            ? tr("Show fewer", "Ver menos")
            : tr("View all", "Ver todos")}
        </Button>
      }
    >
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : !query.data.length ? (
        <p>
          {tr("No recent documents yet.", "Aún no hay documentos recientes.")}
        </p>
      ) : (
        <ul className="home-items">
          {query.data.slice(0, showAll ? undefined : 3).map((d) => (
            <li key={d.id || d._id}>
              <div>
                <strong>{d.title || d.fileName}</strong>
                <small>
                  {categories[d.category || "other"]?.[
                    locale === "es" ? 1 : 0
                  ] || d.category}
                </small>
                <time>
                  {safeTime(d.createdAt)
                    ? new Intl.DateTimeFormat(locale, {
                        dateStyle: "medium",
                      }).format(new Date(d.createdAt!))
                    : "—"}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </HomeSection>
  );
}
export function HomeWorkInfo({ onOpen }: { onOpen: Open }) {
  const { groupId, scope, user, locale, t, tr } = useHome();
  const hours = useQuery({
    queryKey: ["business", scope, "calendarHours"],
    queryFn: async ({ signal }) => {
      const result = z
        .object({
          _id: z.string().optional(),
          id: z.string().optional(),
          features: z
            .object({
              businessHours: z
                .object({
                  start: z.string().nullish(),
                  end: z.string().nullish(),
                  timezone: z.string().optional(),
                })
                .nullish(),
            })
            .nullish(),
        })
        .parse(
          await api.request(`/groups/${encodeURIComponent(groupId)}`, {
            signal,
          }),
        );
      if (entityId(result) !== groupId) throw new Error("Business mismatch");
      return result;
    },
    retry: false,
  });
  const weather = useQuery({
    queryKey: ["business", scope, "weather", user.location?.trim()],
    enabled: !!user.location?.trim(),
    queryFn: async ({ signal }) =>
      weatherSchema.parse(
        await api.request(
          `/weather/${encodeURIComponent(user.location!.trim())}?days=1`,
          { signal },
        ),
      ),
    retry: false,
    staleTime: 600000,
  });
  const h = hours.data?.features?.businessHours;
  const forecast = weather.data?.forecast[0];
  return (
    <HomeSection
      id="work-info"
      title={tr("Working conditions", "Condiciones de trabajo")}
    >
      <div className="home-condition">
        <h3 className="home-subheading">
          <Clock size={18} aria-hidden="true" />
          {t("calHours")}
        </h3>
        {hours.isPending ? (
          <p role="status">{t("loading")}</p>
        ) : hours.isError ? (
          <State error>
            {t("error")}
            <Button onClick={() => void hours.refetch()}>{t("retry")}</Button>
          </State>
        ) : (
          <p>
            {h?.start && h.end
              ? <><strong className="home-working-hours">{h.start}–{h.end}</strong><small>{h.timezone || ""}</small></>
              : tr(
                  "Business hours are not configured.",
                  "El horario no está configurado.",
                )}
          </p>
        )}
        <Button
          variant="ghost"
          onClick={() => {
            useWorkspace.getState().setCalendarFilters({ view: "hours" });
            onOpen("calendar");
          }}
        >
          {tr("View working hours", "Ver horario laboral")}{" "}
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>
      <div className="home-condition">
        <h3 className="home-subheading">
          <CloudSun size={18} aria-hidden="true" />
          {tr("Weather", "Tiempo")}
        </h3>
        {!user.location?.trim() ? (
          <div><p>
            {tr(
              "Set your weather location in your profile.",
              "Configura la ubicación del tiempo en tu perfil.",
            )}
          </p><a href={`${flutterUrl.split("#")[0]}#/profile-details`}>{tr("Configure location", "Configurar ubicación")} ↗</a></div>
        ) : weather.isPending ? (
          <p role="status">{t("loading")}</p>
        ) : weather.isError ? (
          <State error>
            {t("error")}
            <Button onClick={() => void weather.refetch()}>{t("retry")}</Button>
          </State>
        ) : (
          <p>
            {weather.data?.location} · {forecast?.skyDescription} ·{" "}
            {forecast
              ? `${new Intl.NumberFormat(locale).format(forecast.minTemp)}–${new Intl.NumberFormat(locale).format(forecast.maxTemp)} °C`
              : "—"}
          </p>
        )}
      </div>
    </HomeSection>
  );
}
export function HomeTools({
  onOpen,
  canManage,
}: {
  onOpen: Open;
  canManage: boolean;
}) {
  const { canRead, t, tr } = useHome();
  // Curated defaults, not inferred usage; the complete registry stays in the menu.
  const destinations: Destination[] = [
    "calendar", "businessChat", "quickNotes", "telegram", "settings",
    ...(canRead ? ["clients" as const] : []),
  ];
  return (
    <HomeSection id="tools" title={tr("Your tools", "Tus herramientas")}>
      <p className="home-tools-hint">{tr("Everyday shortcuts. All modules are available in the menu.", "Accesos del día a día. Todos los módulos están disponibles en el menú.")}</p>
      <div className="dashboard-shortcuts">
        {destinations.map((id) => (
          <button
            className="dashboard-shortcut"
            key={id}
            onClick={() => onOpen(id)}
          >
            <NavigationIcon destination={id} />
            {t(id)}
          </button>
        ))}
      </div>
      <details>
        <summary>{tr("Home guide", "Guía de inicio")}</summary>
        <p>
          {tr(
            "Choose a business from the bar. Find and star favourites in the business selector. Open Settings to change language, appearance and navigation preferences.",
            "Elige una empresa desde la barra. Busca y marca favoritos en el selector de empresas. Abre Ajustes para cambiar idioma, apariencia y preferencias de navegación.",
          )}
        </p>
        <p>
          {tr(
            "Choose a day to see your agenda. Open a task in Calendar to review or complete it. Recent activity links to invoices; news and documents stay within this business workspace.",
            "Elige un día para consultar tu agenda. Abre una tarea en Calendario para revisarla o completarla. La actividad reciente enlaza a facturas; las novedades y documentos permanecen en este espacio de trabajo.",
          )}
        </p>
        {canManage && (
          <p>
            {tr(
              "Use the shortcuts to prepare documents and review the monthly and bank summaries.",
              "Usa los accesos rápidos para preparar documentos y revisar los resúmenes mensuales y bancarios.",
            )}
          </p>
        )}
      </details>
      <a href={`${flutterUrl.split("#")[0]}#/profile-details`}>
        {tr("My profile", "Mi perfil")} ↗
      </a>
    </HomeSection>
  );
}
export function HomeBanking({
  onOpen,
  onSelect,
  selected,
}: {
  onOpen: Open;
  onSelect: (value: string) => void;
  selected: string;
}) {
  const { scope, groupId, t, tr, locale } = useHome();
  const setBankFilters = useWorkspace((s) => s.setBankFilters);
  // Local view state: kept across refreshes; resets when Home is left.
  const [selection, setSelection] = useState<PeriodSelection>({ kind: "all" });
  const [granularity, setGranularity] = useState<Granularity>("year");
  const query = useQuery({
    queryKey: ["business", scope, "homeBanking"],
    queryFn: async ({ signal }) => {
      // Share the Bank screen's scoped validation, bounded concurrency and timeout.
      const result = await fetchBankAnalytics(groupId, "all", "", "", signal);
      return result.summary.years;
    },
    retry: false,
  });
  const rows = useMemo(
    () => [...(query.data ?? [])].sort((a, b) => a.year - b.year),
    [query.data],
  );
  const years = rows.map((r) => r.year);
  const manyYears = years.length > 10;
  const neededYears = yearsNeedingMonths(
    selection,
    manyYears && selection.kind === "all" ? "year" : granularity,
    years,
  );
  // Same key/function as the Bank analytics screen, so month detail is shared.
  const monthQueries = useQueries({
    queries: neededYears.map((year) => ({
      queryKey: ["business", scope, "bankAnalytics", "all", String(year), ""],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchBankAnalytics(groupId, "all", String(year), "", signal),
      enabled: query.isSuccess,
      retry: false,
    })),
  });
  const monthsError = monthQueries.some((q) => q.isError);
  const monthsPending = monthQueries.some((q) => q.isPending);
  const months = monthsError
    ? []
    : monthQueries.flatMap((q, i) =>
        (q.data?.summary.months ?? []).filter((m) => m.year === neededYears[i]),
      );
  const detailStatus: "ready" | "loading" | "error" = monthsError
    ? "error"
    : monthsPending
      ? "loading"
      : "ready";
  const span = coverage(rows, months);
  const totalsReady =
    selection.kind !== "range" || detailStatus === "ready";
  const totals = selectionTotals(selection, rows, months);
  const buckets =
    detailStatus === "ready"
      ? buildBuckets(selection, granularity, rows, months)
      : [];
  const yearRows =
    selection.kind === "all"
      ? buildBuckets(selection, "year", rows, months)
      : detailStatus === "ready"
        ? buildBuckets(selection, "year", rows, months)
        : [];
  const choosePeriod = (next: PeriodSelection) => {
    setSelection(next);
    if (next.kind === "all") setGranularity("year");
    else if (next.kind === "year") setGranularity("month");
    else {
      const [fy, fm] = next.from.split("-").map(Number),
        [ty, tm] = next.to.split("-").map(Number);
      setGranularity((ty - fy) * 12 + tm - fm > 24 ? "quarter" : "month");
    }
  };
  const lastYear = span.lastYear ?? new Date().getFullYear();
  const defaultRange = (): PeriodSelection => ({
    kind: "range",
    from: `${lastYear - 1}-01`,
    to: `${lastYear}-12`,
  });
  const rangeValid =
    selection.kind !== "range" ||
    (isMonthKey(selection.from) &&
      isMonthKey(selection.to) &&
      selection.from <= selection.to);
  const monthLabel = (key?: string) =>
    key
      ? new Intl.DateTimeFormat(locale, {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(`${key}-01T00:00:00Z`))
      : "";
  const coverageText =
    span.firstYear == null
      ? ""
      : `${tr("Imported statements", "Extractos importados")}: ${
          span.firstMonth && selection.kind !== "all"
            ? `${monthLabel(span.firstMonth)} – ${monthLabel(span.lastMonth)}`
            : span.firstYear === span.lastYear
              ? span.firstYear
              : `${span.firstYear}–${span.lastYear}`
        } · EUR`;
  const outsideCoverage =
    selection.kind === "range" &&
    rangeValid &&
    span.firstYear != null &&
    (selection.from < `${span.firstYear}-01` ||
      selection.to > `${span.lastYear}-12`);
  const currentYearPartial =
    span.lastYear === new Date().getFullYear() &&
    (selection.kind === "all" ||
      (selection.kind === "year" && selection.year === span.lastYear) ||
      (selection.kind === "range" && selection.to >= `${span.lastYear}-01`));
  const snapshotRows = (granularity === "year" || !buckets.length
    ? yearRows
    : buckets
  )
    .filter((b) => !b.missing)
    .slice(-36)
    .map((b) => ({
      period: b.key,
      income: b.income,
      expense: b.expense,
      net: b.net,
      count: b.count,
      ...(b.partial ? { incomplete: true } : {}),
    }));
  const snapshot =
    totalsReady && rangeValid
      ? JSON.stringify({
          groupId,
          source: "bank_statement_analytics",
          period:
            selection.kind === "all"
              ? "all_imported_statement_years"
              : selection,
          currency: "EUR",
          totals,
          rows: snapshotRows,
        })
      : "";
  useEffect(() => {
    // Keep an active assistant context aligned with the visible period.
    if (selected && snapshot && selected !== snapshot) onSelect(snapshot);
  }, [selected, snapshot, onSelect]);
  const refreshing = query.isFetching || monthQueries.some((q) => q.isFetching);
  const refresh = () => {
    void query.refetch();
    monthQueries.forEach((q) => void q.refetch());
  };
  const inspectYear = (year: number) => {
    setBankFilters({
      search: "",
      type: "all",
      from: `${year}-01-01`,
      to: `${year}-12-31`,
      page: 1,
      view: "transactions",
    });
    onOpen("bank");
  };
  const periodValue =
    selection.kind === "all"
      ? "all"
      : selection.kind === "year"
        ? String(selection.year)
        : "range";
  const toolbar = (
    <div
      className="bank-dashboard-toolbar"
      role="toolbar"
      aria-label={tr("Bank summary controls", "Controles del resumen bancario")}
    >
      <label className="bank-period">
        <CalendarRange size={15} aria-hidden="true" />
        <span className="sr-only">{tr("Period", "Periodo")}</span>
        <select
          value={periodValue}
          disabled={!rows.length}
          onChange={(e) => {
            const v = e.target.value;
            choosePeriod(
              v === "all"
                ? { kind: "all" }
                : v === "range"
                  ? defaultRange()
                  : { kind: "year", year: Number(v) },
            );
          }}
        >
          <option value="all">
            {tr("All imported years", "Todos los años importados")}
          </option>
          {[...years].reverse().map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
          <option value="range">
            {tr("Custom range…", "Rango personalizado…")}
          </option>
        </select>
      </label>
      {selection.kind === "range" && (
        <span className="bank-range">
          <input
            type="month"
            aria-label={tr("From month", "Desde (mes)")}
            value={selection.from}
            max={selection.to}
            onChange={(e) =>
              e.target.value &&
              choosePeriod({ ...selection, from: e.target.value })
            }
          />
          <span aria-hidden="true">–</span>
          <input
            type="month"
            aria-label={tr("To month", "Hasta (mes)")}
            value={selection.to}
            min={selection.from}
            onChange={(e) =>
              e.target.value &&
              choosePeriod({ ...selection, to: e.target.value })
            }
          />
        </span>
      )}
      <Help label={tr("Refresh", "Actualizar")}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr("Refresh", "Actualizar")}
          disabled={refreshing}
          onClick={refresh}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </Button>
      </Help>
      {rows.length > 0 && (
        <Button
          variant={selected ? "default" : "secondary"}
          aria-pressed={!!selected}
          disabled={!snapshot}
          onClick={() => onSelect(selected ? "" : snapshot)}
        >
          <Sparkles size={15} aria-hidden="true" />
          {selected
            ? tr(
                "Remove from assistant context",
                "Quitar del contexto del asistente",
              )
            : tr("Use in assistant", "Usar en el asistente")}
        </Button>
      )}
      <Help label={t("bank")}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("bank")}
          onClick={() => onOpen("bank")}
        >
          <NavigationIcon destination="bank" />
        </Button>
      </Help>
    </div>
  );
  return (
    <HomeSection
      id="bank"
      title={tr("Banking overview", "Resumen bancario")}
      action={toolbar}
    >
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {query.error instanceof ApiError && query.error.status === 403
            ? tr(
                "Banking access is unavailable for this business.",
                "El acceso bancario no está disponible para esta empresa.",
              )
            : tr(
                "The bank summary could not be loaded. Retry to load all imported statements.",
                "No se pudo cargar el resumen bancario. Reintenta para cargar todos los extractos importados.",
              )}
          <Button
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? t("loading") : t("retry")}
          </Button>
        </State>
      ) : !rows.length ? (
        <p>
          {tr(
            "No imported bank data yet.",
            "Aún no hay datos bancarios importados.",
          )}
        </p>
      ) : (
        <>
          <p className="bank-overview-scope">
            {coverageText}
            {currentYearPartial &&
              ` · ${tr("current year in progress", "año en curso incompleto")}`}
          </p>
          {!rangeValid ? (
            <p role="alert" className="bank-overview-warning">
              {tr(
                "The start month must be before the end month.",
                "El mes inicial debe ser anterior al mes final.",
              )}
            </p>
          ) : outsideCoverage ? (
            <p role="note" className="bank-overview-warning">
              {tr(
                "Part of this range has no imported statements. Those months are not counted as zero.",
                "Parte de este rango no tiene extractos importados. Esos meses no se cuentan como cero.",
              )}
            </p>
          ) : null}
          {rangeValid && (
            <BankingOverview
              totals={totals}
              totalsReady={totalsReady}
              buckets={buckets}
              yearRows={yearRows}
              chartStatus={detailStatus}
              granularity={granularity}
              granularities={[
                { value: "year" },
                { value: "quarter", disabled: manyYears && selection.kind === "all" },
                { value: "month", disabled: manyYears && selection.kind === "all" },
              ]}
              onGranularity={setGranularity}
              onRetry={() =>
                monthQueries.forEach((q) => q.isError && void q.refetch())
              }
              onInspectYear={inspectYear}
            />
          )}
        </>
      )}
    </HomeSection>
  );
}
