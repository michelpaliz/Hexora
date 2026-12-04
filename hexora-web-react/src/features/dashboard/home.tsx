import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw,
  FileText,
  CheckCircle,
  Clock,
  Users,
  Award,
  Sparkles,
  ChevronRight,
  CalendarDays,
  LayoutDashboard,
  Building2,
  Wallet,
  Activity,
  Newspaper,
} from "lucide-react";
import { useLocale } from "@/i18n";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { Button } from "@/components/ui/button";
import { NavigationIcon } from "@/components/navigation-icon";
import BusinessProfile from "./business-profile";
import { BusinessDocuments } from "./business-documents";
import { BusinessMembers } from "./business-members";
import { EditingSurface, State } from "@/components/surfaces";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { parseClients } from "@/features/clients/contracts";
import { subscriptionSchema } from "@/features/premium/contracts";
import { invoiceCounts } from "./contracts";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { recentInvoices } from "./home-data";
import {
  HomeAgenda,
  HomeActivity,
  HomeFinance,
  HomeWorkInfo,
  HomeTools,
  HomeBanking,
} from "./home-sections";
import { HomeNews } from "./home-news";
import { useWorkspace, type Destination } from "@/stores/workspace";

export default function Home({
  onOpen,
  canManage,
  canAi,
}: {
  onOpen: (id: Destination) => void;
  canManage: boolean;
  canAi: boolean;
}) {
  const { t, locale } = useLocale();
  const queryClient = useQueryClient();
  const { business, canRead } = useBusiness();
  const { canEdit: canAdmin, role } = useCalendarAccess();
  const { user } = useSession();
  const groupId = entityId(business);
  const scope = `${entityId(user)}:${groupId}`;
  const chartContext = useWorkspace((s) => s.homeChartContext);
  const setChartContext = useWorkspace((s) => s.setHomeChartContext);
  const savedTab = useWorkspace((s) => s.homeTab);
  const profileBusy = useWorkspace(
    (s) => ["businessProfile", "businessDocuments", "businessMembers"].some(key => !!s.incomeDrafts[key]?.busy),
  );
  const setTab = useWorkspace((s) => s.setHomeTab);
  const tabList = useRef<HTMLDivElement>(null);
  const tabs = [
    {
      id: "summary",
      label: locale === "es" ? "Resumen" : "Summary",
      icon: LayoutDashboard,
    },
    ...(canRead
      ? [
          {
            id: "business",
            label: locale === "es" ? "Empresa" : "Business",
            icon: Building2,
          },
        ]
      : []),
    { id: "agenda", label: "Agenda", icon: CalendarDays },
    ...(canAi ? [{ id: "assistant", label: t("aiChat"), icon: Sparkles }] : []),
    ...(canRead
      ? [
          {
            id: "finance",
            label: locale === "es" ? "Finanzas" : "Finance",
            icon: Wallet,
          },
          {
            id: "activity",
            label: locale === "es" ? "Actividad" : "Activity",
            icon: Activity,
          },
        ]
      : []),
    ...(canRead && canAdmin
      ? [
          {
            id: "members",
            label: locale === "es" ? "Miembros" : "Members",
            icon: Users,
          },
          {
            id: "documents",
            label: locale === "es" ? "Documentos" : "Documents",
            icon: FileText,
          },
        ]
      : []),
    {
      id: "news",
      label: locale === "es" ? "Novedades" : "What’s new",
      icon: Newspaper,
    },
  ];
  const activeTab = tabs.some((tab) => tab.id === savedTab)
    ? savedTab
    : "summary";
  useEffect(() => {
    const list = tabList.current;
    if (!list) return;
    const reveal = () => {
      const tab = list.querySelector('[aria-selected="true"]');
      if (!tab) return;
      const bounds = list.getBoundingClientRect(),
        selected = tab.getBoundingClientRect();
      if (selected.left < bounds.left)
        list.scrollLeft += selected.left - bounds.left;
      else if (selected.right > bounds.right)
        list.scrollLeft += selected.right - bounds.right;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeTab]);
  const aiDraft = useWorkspace((s) => s.aiDraft);
  const setAiDraft = useWorkspace((s) => s.setAiDraft);
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const assistantPrompt = [
    aiDraft.trim(),
    chartContext
      ? `${tr("Selected banking data", "Datos bancarios seleccionados")}: ${chartContext}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const invoices = useQuery({
    queryKey: ["business", scope, "homeInvoices"],
    enabled: canRead && (activeTab === "summary" || activeTab === "activity"),
    queryFn: async ({ signal }) => {
      const raw = await api.request(
        `/invoices/group/${encodeURIComponent(groupId)}`,
        { signal },
      );
      return {
        ...invoiceCounts(raw, groupId),
        recent: recentInvoices(raw, groupId),
      };
    },
    retry: false,
  });
  const clients = useQuery({
    queryKey: ["business", scope, "homeClientCount"],
    enabled: canRead && activeTab === "summary",
    queryFn: async ({ signal }) => {
      const ids = new Set<string>();
      for (let skip = 0; skip < 5000; skip += 200) {
        const rows = parseClients(
          await api.request(
            `/clients?groupId=${encodeURIComponent(groupId)}&active=true&limit=200&skip=${skip}`,
            { signal },
          ),
          groupId,
        );
        rows.forEach((row) => {
          if (row.isActive) ids.add(row.id);
        });
        if (rows.length < 200) return { count: ids.size, capped: false };
      }
      return { count: ids.size, capped: true };
    },
    retry: false,
  });
  const parsedPlan = subscriptionSchema.safeParse(business.subscription);
  const plan = parsedPlan.success ? parsedPlan.data : undefined;
  const planLabels = {
    active: "premiumActive",
    trial: "premiumTrial",
    past_due: "premiumPastDue",
    unpaid: "premiumUnpaid",
    cancelled: "premiumCancelled",
    expired: "premiumExpired",
  } as const;
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
      new Date(value),
    );
  const openInvoices = (payment = "all") => {
    useWorkspace.getState().setFilters({
      search: "",
      status: "all",
      payment,
      from: "",
      to: "",
    });
    onOpen("invoices");
  };
  const openClients = () => {
    useWorkspace
      .getState()
      .setClientFilters({ search: "", status: "true", page: 0 });
    onOpen("clients");
  };
  return (
    <section className={`business-home${["members", "documents"].includes(activeTab) ? " table-workspace-host" : ""}${activeTab === "news" ? " workspace-fill" : ""}`}>
      <div
        ref={tabList}
        className="home-tabs"
        role="tablist"
        aria-label={tr("Home sections", "Secciones de inicio")}
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            disabled={
              profileBusy && activeTab === "business" && id !== "business"
            }
            role="tab"
            id={`home-tab-${id}`}
            aria-selected={activeTab === id}
            aria-controls={`home-panel-${id}`}
            tabIndex={activeTab === id ? 0 : -1}
            onClick={() => setTab(id as typeof savedTab)}
            onKeyDown={(event) => {
              if (profileBusy) return;
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              const index = tabs.findIndex((tab) => tab.id === id);
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : (index +
                        (event.key === "ArrowRight" ? 1 : -1) +
                        tabs.length) %
                      tabs.length;
              setTab(tabs[next].id as typeof savedTab);
              tabList.current
                ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                [next]?.focus();
            }}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        className="table-workspace-body"
        id={`home-panel-${activeTab}`}
        aria-labelledby={`home-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === "summary" && (
          <>
            <header id="home-summary" className="dashboard-heading">
              <div>
                <h1>
                  {t(
                    now.getHours() < 12
                      ? "greetingMorning"
                      : now.getHours() < 20
                        ? "greetingAfternoon"
                        : "greetingEvening",
                  )}
                  , {user.name || user.userName}
                </h1>
                <p>{t("dashboardIntro")}</p>
              </div>
              <span className="dashboard-date">
                <CalendarDays size={16} aria-hidden />
                {new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(
                  now,
                )}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("refresh")}
                title={t("refresh")}
                onClick={() =>
                  void queryClient.invalidateQueries({
                    queryKey: ["business", scope],
                  })
                }
              >
                <RefreshCw size={18} aria-hidden />
              </Button>
            </header>
            {canRead && (
              <>
                <div className="dashboard-stats">
                  {[
                    {
                      label: t("invoices"),
                      icon: FileText,
                      value: invoices.isError
                        ? undefined
                        : invoices.data?.invoices,
                      action: () => openInvoices(),
                    },
                    {
                      label: tr("With payments", "Con pagos"),
                      hint: tr("Includes partial payments", "Incluye pagos parciales"),
                      icon: CheckCircle,
                      value: invoices.isError ? undefined : invoices.data?.paid,
                      action: () => openInvoices(),
                    },
                    {
                      label: t("dashboardPending"),
                      hint: tr("No recorded payments", "Sin pagos registrados"),
                      icon: Clock,
                      value: invoices.isError
                        ? undefined
                        : invoices.data?.pending,
                      action: () => openInvoices(),
                    },
                    {
                      label: t("clients"),
                      icon: Users,
                      value:
                        !clients.isError && clients.data
                          ? `${clients.data.count}${clients.data.capped ? "+" : ""}`
                          : undefined,
                      action: openClients,
                    },
                  ].map(({ label, icon: Icon, value, action, hint }, index) => (
                    <button
                      key={label}
                      className="dashboard-stat"
                      data-tone={index}
                      onClick={action}
                    >
                      <span className="dashboard-icon">
                        <Icon size={22} />
                      </span>
                      <span>
                        {label}
                        <strong>{value ?? "—"}</strong>
                        {hint && <small>{hint}</small>}
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  ))}
                </div>
                <small>{t("dashboardCountRule")}</small>
                {(invoices.isError || clients.isError) && (
                  <State error>
                    {t("dashboardStatsError")}
                    <Button
                      variant="ghost"
                      onClick={() => {
                        void invoices.refetch();
                        void clients.refetch();
                      }}
                    >
                      {t("retry")}
                    </Button>
                  </State>
                )}
                {(invoices.isPending || clients.isPending) && (
                  <p role="status">{t("loading")}</p>
                )}
                {!invoices.isError && invoices.data && <section className="home-payment-summary" aria-label={tr("Invoice payment distribution", "Distribución de pagos de facturas")}>
                  <div className="home-payment-heading"><strong>{tr("Invoice payments", "Pagos de facturas")}</strong><Button variant="ghost" onClick={() => setTab("finance")}>{tr("Financial details", "Detalle financiero")} <ChevronRight size={16} aria-hidden /></Button></div>
                  {invoices.data.invoices > 0 ? <>
                    <meter min={0} max={invoices.data.invoices} value={invoices.data.paid} aria-label={tr("Invoices with full or partial payments", "Facturas con pagos totales o parciales")} />
                    <div className="home-payment-legend"><span>{tr("With payments", "Con pagos")}: <strong>{invoices.data.paid}</strong></span><span>{tr("No recorded payments", "Sin pagos registrados")}: <strong>{invoices.data.pending}</strong></span></div>
                  </> : <p>{tr("No invoices to summarise yet.", "Todavía no hay facturas que resumir.")}</p>}
                </section>}
                <h2 className="home-actions-heading">{t("welcomeShortcuts")}</h2>
                <div className="dashboard-shortcuts">
                  {canManage &&
                    (
                      [
                        {
                          id: "createInvoice",
                          label: "dashboardInvoice",
                        },
                        {
                          id: "createReceipt",
                          label: "dashboardReceipt",
                        },
                        {
                          id: "createQuotation",
                          label: "dashboardQuotation",
                        },
                      ] as const
                    ).map(({ id, label }) => (
                      <button
                        className={`dashboard-shortcut${id === "createInvoice" ? " dashboard-shortcut-primary" : ""}`}
                        key={id}
                        onClick={() => onOpen(id)}
                      >
                        <span className="dashboard-icon">
                          <NavigationIcon destination={id} size={20} />
                        </span>
                        {t(label)}
                      </button>
                    ))}
                  {canManage && (
                    <button
                      className="dashboard-shortcut"
                      onClick={() => {
                        const state = useWorkspace.getState();
                        state.setIncomeDraft("expenseCreate", {
                          values: {
                            ...state.incomeDrafts.expenseCreate?.values,
                            open: "true",
                            currency:
                              state.incomeDrafts.expenseCreate?.values
                                .currency || "EUR",
                          },
                        });
                        onOpen("expenses");
                      }}
                    >
                      <NavigationIcon destination="expenses" />
                      {t("dashboardExpense")}
                    </button>
                  )}
                  {canManage && (
                    <button
                      className="dashboard-shortcut"
                      onClick={() => onOpen("createClientService")}
                    >
                      <NavigationIcon destination="createClientService" />
                      {t("dashboardClient")}
                    </button>
                  )}
                  <button
                    className="dashboard-shortcut"
                    onClick={() => onOpen("calendar")}
                  >
                    <NavigationIcon destination="calendar" size={20} />
                    {t("calendar")}
                  </button>
                </div>
              </>
            )}
            {!canRead && (
              <EditingSurface>
                <h2>{business.name}</h2>
                <p>{business.description}</p>
                <p>
                  {user.name || user.userName} ·{" "}
                  {role === "member"
                    ? tr("Member", "Miembro")
                    : role === "supervisor"
                      ? tr("Supervisor", "Supervisor")
                      : role || "—"}
                </p>
              </EditingSurface>
            )}
            <div className="home-grid home-overview-previews">
              <HomeAgenda
                onOpen={onOpen}
                preview
                onDetails={() => setTab("agenda")}
              />
              {canRead && (
                <HomeActivity
                  rows={invoices.data?.recent?.slice(0, 3)}
                  onOpen={onOpen}
                  loading={invoices.isPending}
                  error={invoices.isError}
                  onRetry={() => void invoices.refetch()}
                  onDetails={() => setTab("activity")}
                />
              )}
            </div>
            <div className="home-summary-links">
              {canRead && (
                <Button variant="ghost" onClick={() => setTab("finance")}>
                  <Wallet size={16} />
                  {tr("Financial details", "Detalle financiero")}
                </Button>
              )}
              {canRead && canAdmin && (
                <Button variant="ghost" onClick={() => setTab("documents")}>
                  <FileText size={16} />
                  {tr("Business documents", "Documentos de empresa")}
                </Button>
              )}
            </div>
            <HomeTools onOpen={onOpen} canManage={canManage} />
          </>
        )}
        {activeTab === "business" && canRead && (
          <>
            <BusinessProfile key={scope} />
            <EditingSurface className="dashboard-plan">
              <div className="page-heading">
                <h2>
                  <Award size={22} />
                  {t("premiumPlan")}
                </h2>
                <span className="badge">
                  {plan?.status
                    ? t(planLabels[plan.status])
                    : t("premiumMissing")}
                </span>
              </div>
              <h3>{plan?.planName || t("premiumMissing")}</h3>
              <p>
                {t("premiumFreeEnd")}:{" "}
                {plan?.freePeriodEndsAt
                  ? date(plan.freePeriodEndsAt)
                  : t("premiumMissing")}
              </p>
              <Button variant="ghost" onClick={() => onOpen("premiumPlans")}>
                {t("dashboardPremium")} →
              </Button>
            </EditingSurface>
          </>
        )}
        {activeTab === "agenda" && (
          <div className="home-grid">
            <HomeAgenda onOpen={onOpen} />
            <HomeWorkInfo onOpen={onOpen} />
          </div>
        )}
        {activeTab === "assistant" && canAi && (
          <EditingSurface id="home-assistant" className="home-assistant">
            <h2>
              <Sparkles size={24} /> {t("dashboardAsk")}
            </h2>
            <p>{t("dashboardAskHint")}</p>
            {chartContext && (
              <p role="status">
                {tr(
                  "Banking overview selected for your question.",
                  "Resumen bancario seleccionado para tu pregunta.",
                )}{" "}
                <Button variant="ghost" onClick={() => setChartContext("")}>
                  {tr("Remove", "Quitar")}
                </Button>
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const prompt = assistantPrompt;
                if (!prompt || prompt.length > 4000) return;
                setAiDraft(prompt);
                setChartContext("");
                onOpen("aiChat");
              }}
            >
              <label>
                {tr("Your question", "Tu pregunta")}
                <textarea
                  rows={2}
                  maxLength={4000}
                  value={aiDraft}
                  onChange={(e) => setAiDraft(e.target.value)}
                />
              </label>
              {assistantPrompt.length > 4000 && (
                <p role="alert">
                  {tr(
                    "Shorten your question or remove the selected data (4,000 character limit).",
                    "Acorta la pregunta o quita los datos seleccionados (límite de 4.000 caracteres).",
                  )}
                </p>
              )}
              <Button
                disabled={!aiDraft.trim() || assistantPrompt.length > 4000}
              >
                {tr("Review in AI Assistant", "Revisar en Asistente IA")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpen("aiChat")}
              >
                {t("dashboardOpenAi")}
              </Button>
            </form>
          </EditingSurface>
        )}
        {activeTab === "finance" && canRead && (
          <HomeFinance onOpen={onOpen} now={now} />
        )}
        {activeTab === "finance" && canAi && (
          <HomeBanking
            onOpen={onOpen}
            selected={chartContext}
            onSelect={(value) => {
              setChartContext(value);
              if (value) setTab("assistant");
            }}
          />
        )}
        {activeTab === "activity" && canRead && (
          <HomeActivity
            rows={invoices.data?.recent}
            onOpen={onOpen}
            loading={invoices.isPending}
            error={invoices.isError}
            onRetry={() => void invoices.refetch()}
          />
        )}
        {activeTab === "members" && canRead && canAdmin && <BusinessMembers />}
        {activeTab === "documents" && canRead && canAdmin && <BusinessDocuments />}
        {activeTab === "news" && <HomeNews />}
      </div>
    </section>
  );
}
