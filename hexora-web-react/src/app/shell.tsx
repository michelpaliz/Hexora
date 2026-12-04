import { toast } from "@/components/toast/toast";
import { confirmMessage } from "@/components/confirmation";
import { MobileNavigationDrawer, useMobileNavigation } from "@/components/mobile-navigation";
import { useWorkspaceMotion } from "@/components/motion/motion";
import { bankDestinations, isBankDestination } from "@/features/bank/navigation";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import {
  X,
} from "lucide-react";
import { z } from "zod";
import { canBrowseWorkers } from "@/features/workers/contracts";
import { api } from "@/services/api";
import {
  businessSchema,
  entityId,
  permissionsSchema,
  type Business,
} from "@/services/contracts";
import { BusinessContext } from "./business-context";
import { useSession, flutterUrl } from "./session";
import { useLocale } from "@/i18n";
import { useWorkspace, type Destination } from "@/stores/workspace";
import { useShallow } from "zustand/react/shallow";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { State } from "@/components/surfaces";
import { SidebarHeader } from "@/components/sidebar-header";
import { NavigationTree } from "./navigation-tree-view";
import { destinationPath, pathDestination, legacyDestinations } from "./navigation-tree";

import { canUseBank } from "@/features/bank/contracts";
const BankView = lazy(() => import("@/features/bank/bank-view"));
import { WorkspaceTabStrip } from "@/components/workspace-tab-strip";
import { NavigationIcon } from "@/components/navigation-icon";
import { TabDraftIndicator } from "@/components/tab-draft-indicator";
import { WorkspaceBottomBar } from "@/components/workspace-bottom-bar";
import { QuickSettings, preferencesSchema, useQuickPreferences } from "@/components/quick-settings";

import {
  incomeHandoffs,
  isIncomeWorkflow,
} from "@/features/income/navigation";
const RecurrencesView = lazy(() => import("@/features/recurrences/recurrences-view"));
const IncomeWorkflows = lazy(() => import("@/features/income/income-workflows"));
const NotesView = lazy(() => import("@/features/notes/notes-view"));
const PremiumView = lazy(() => import("@/features/premium/premium-view"));
const ExpenseList = lazy(() => import("@/features/expenses/expense-list"));
const DocumentEditor = lazy(() => import("@/features/income/document-editor"));
const ReceiptList = lazy(() => import("@/features/income/receipt-list"));
const SettingsView = lazy(() => import("@/features/settings/settings-view"));
const WorkerList = lazy(() => import("@/features/workers/worker-list"));
const TelegramView = lazy(() => import("@/features/telegram/telegram-view"));
const CalendarView = lazy(() => import("@/features/calendar/calendar-view"));
const MapView = lazy(() => import("@/features/map/map-view"));
const ClientInvoices = lazy(() => import("@/features/invoices/client-invoices"));
const InvoiceList = lazy(() => import("@/features/invoices/invoice-list"));
const ClientList = lazy(() => import("@/features/clients/client-list"));
const ServiceList = lazy(() => import("@/features/services/service-list"));
const ProposalWorkspace = lazy(() => import("@/features/presupuestos/proposal-workspace"));
const ProposalVariables = lazy(() => import("@/features/presupuestos/proposal-variables"));
const ProposalImages = lazy(() => import("@/features/presupuestos/proposal-images"));
const PresupuestoList = lazy(
  () => import("@/features/presupuestos/presupuesto-list"),
);
const ProviderList = lazy(() => import("@/features/providers/provider-list"));
const AiChat = lazy(() => import("@/features/ai/ai-chat"));
const BusinessChat = lazy(() => import("@/features/chat/business-chat"));
const EmailView = lazy(() => import("@/features/emails/email-view"));
const Notifications = lazy(
  () => import("@/features/notifications/notifications"),
);
const Home = lazy(() => import("@/features/dashboard/home"));
const Welcome = lazy(() => import("@/features/welcome/welcome"));
export function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, signOut } = useSession();
  const { t, setLocale } = useLocale();
  const userId = entityId(user);
  const [selected, setSelected] = useState(() => {
    try {
      return sessionStorage.getItem(`hexora.react.business.${userId}`) || "";
    } catch {
      return "";
    }
  });
  const groups = useQuery({
    queryKey: ["businesses", userId],
    queryFn: async ({ signal }) =>
      z
        .array(businessSchema)
        .parse(
          await api.request(
            `/groups/user/${encodeURIComponent(user.userName)}`,
            { signal },
          ),
        ),
  });
  const preferences = useQuery({
    queryKey: ["preferences", userId],
    queryFn: async ({ signal }) =>
      preferencesSchema.parse(await api.request("/users/me/preferences", { signal })),
    retry: false,
  });
  useEffect(() => {
    if (preferences.data?.locale) setLocale(preferences.data.locale);
  }, [preferences.data?.locale, setLocale]);
  useEffect(() => {
    document.documentElement.dataset.theme =
      preferences.data?.themeMode || "system";
  }, [preferences.data?.themeMode]);
  const business = groups.data?.find((group) => entityId(group) === selected);
  if (groups.isPending || preferences.isPending)
    return <State>{t("loading")}</State>;
  if (groups.isError)
    return (
      <State error>
        {t("error")}
        <Button onClick={() => void groups.refetch()}>{t("retry")}</Button>
        <Button onClick={signOut}>{t("signOut")}</Button>
      </State>
    );
  if (!business || location.pathname === "/businesses")
    return (
      <Suspense fallback={<State>{t("loading")}</State>}>
        <Welcome
          businesses={groups.data}
          onSelect={async (id) => {
            if (!groups.data.some((group) => entityId(group) === id)) return;
            if (id !== selected) {
              const editors = [...Object.values(useWorkspace.getState().chatDrafts), ...Object.values({ ...useWorkspace.getState().documentEditors, ...useWorkspace.getState().incomeDrafts, ...useWorkspace.getState().workerDrafts })];
              if (editors.some(s => s.busy)) { toast.info(t("docSaving"), {key:"navigation-write-pending"}); return; }
              if (editors.some(s => s.dirty || s.uncertain) && !(await confirmMessage(t("docLeave"), "discard"))) return;
            }
            try {
              sessionStorage.setItem(`hexora.react.business.${userId}`, id);
            } catch {
              /* Optional persistence. */
            }
            setSelected(id);
            // Start at the selected business's saved workspace, not a stale route.
            void navigate("/", { replace: true });
          }}
        />
      </Suspense>
    );
  return (
    <ScopedShell
      key={`${userId}:${entityId(business)}`}
      business={business}
      businesses={groups.data}
      onBusinesses={() => {
        void queryClient.cancelQueries({
          queryKey: ["business", `${userId}:${entityId(business)}`],
        });
        void navigate("/businesses");
      }}
      onSelect={(id) => {
        try {
          sessionStorage.setItem(`hexora.react.business.${userId}`, id);
        } catch {
          /* Optional persistence. */
        }
        setSelected(id);
      }}
      initialCompact={
        preferences.data?.navigationDisplayMode === "iconsOnly" ||
        (preferences.data?.navigationDisplayMode !== "iconsAndText" && matchMedia("(max-width: 700px)").matches)
      }
      initialTheme={preferences.data?.themeMode || "system"}
    />
  );
}
function ScopedShell({
  business,
  businesses,
  onSelect,
  initialCompact,
  initialTheme,
  onBusinesses,
}: {
  business: Business;
  businesses: Business[];
  onSelect: (id: string) => void;
  initialCompact: boolean;
  initialTheme: string;
  onBusinesses: () => void;
}) {
  const { user, signOut } = useSession();
  const { t, locale, setLocale } = useLocale();
  const scope = `${entityId(user)}:${entityId(business)}`;
  const groupId = entityId(business);
  const queryClient = useQueryClient();
  const nav = useWorkspace(
    useShallow((state) => ({
      scope: state.scope,
      tabs: state.tabs,
      active: state.active,
      recent: state.recent,
      closed: state.closed,
      compact: state.compact,
      open: state.open,
      close: state.close,
      toggle: state.toggle,
    })),
  );
  const navigate = useNavigate();
  const location = useLocation();
  const motionRef = useWorkspaceMotion(`${scope}:${nav.active}`, nav.tabs, nav.active);
  const initialized = useRef(false);
  const [theme, setTheme] = useState(initialTheme);
  const quick = useQuickPreferences(entityId(user));
  const displayMode = quick.values?.navigationDisplayMode;
  const layout = "tree";
  const barPosition = quick.values?.globalHeaderPosition || "top";
  useEffect(() => {
    if (quick.values?.themeMode) setTheme(quick.values.themeMode === "light" && quick.values.lightThemeVariant === "blue" ? "lightBlue" : quick.values.themeMode);
    if (quick.values?.locale) setLocale(quick.values.locale);
  }, [quick.values?.themeMode, quick.values?.lightThemeVariant, quick.values?.locale, setLocale]);
  useEffect(() => {
    if (!displayMode) return;
    const media = matchMedia("(max-width: 700px)");
    const sync = () => {
      const compact = displayMode === "iconsOnly" || (displayMode === "automatic" && media.matches);
      if (useWorkspace.getState().compact !== compact) useWorkspace.getState().toggle();
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [displayMode]);
  const permissions = useQuery({
    queryKey: ["business", scope, "permissions"],
    queryFn: async ({ signal }) => {
      const data = permissionsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/permissions`,
          { signal },
        ),
      );
      if (data.groupId !== groupId) throw new Error("Business scope mismatch");
      return data;
    },
    staleTime: 30_000,
  });
  const canRead = permissions.data?.permissions.canViewAllData === true;
  const canAi =
    ["owner", "admin", "co-admin"].includes(
      permissions.data?.currentUserRole ?? "",
    ) &&
    (business.features?.premiumAiChat === true ||
      groupId === "68e6c804d0cc32b5bafc02be");
  const canEmail =
    ["owner", "admin", "co-admin"].includes(
      permissions.data?.currentUserRole ?? "",
    ) &&
    (business.features?.premiumEmail === true ||
      groupId === "68e6c804d0cc32b5bafc02be");
  const canReadWorkers =
    canRead &&
    canBrowseWorkers(
      permissions.data?.currentUserRole,
      groupId,
      user.workerAccount,
    );
  useEffect(() => {
    useWorkspace.getState().enter(scope, initialCompact);
    if (!initialized.current) {
      initialized.current = true;
      // Direct links remain permission gated. Restoration mounts only the active view.
      const current = useWorkspace.getState();
      const target =
        location.pathname !== "/"
          ? pathDestination(location.pathname)
          : current.active;
      current.open(target);
      // Keep a direct link's own query (e.g. /settings?section=documents).
      const path = destinationPath(target);
      void navigate(path === location.pathname ? path + location.search : path, { replace: true });
    }
    return () => {
      void queryClient.cancelQueries({ queryKey: ["business", scope] });
    };
  }, [scope, queryClient]); // Initial navigation is scope-only: route changes must not cancel the next tab's requests.
  useEffect(() => {
    const destination = pathDestination(location.pathname);
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().open(destination);
  }, [location.pathname, scope]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const mobile = useMobileNavigation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => setDrawerOpen(false), [mobile]);
  const open = (id: Destination) => {
    setDrawerOpen(false);
    nav.open(id);

    void navigate(destinationPath(id));
  };
  const close = async (id: Destination) => {
    const editors = [...Object.values(useWorkspace.getState().chatDrafts), ...Object.values({ ...useWorkspace.getState().documentEditors, ...useWorkspace.getState().incomeDrafts, ...useWorkspace.getState().workerDrafts })];
    if ((["home", "settings", "providers", "services", "proposals", "presupuestos", "createProposal", "proposalTemplates", "proposalImages", "proposalVariables", "createInvoice", "createReceipt", "createQuotation", "businessChat", "expenses", "invoiceClients"].includes(id) || isIncomeWorkflow(id) || id === "workers" || isBankDestination(id) || id === "emails" || id === "quickNotes") && editors.some(s => s.busy || s.dirty || s.uncertain)) {
      if (editors.some(s => s.busy) || !(await confirmMessage(t("docLeave"), "discard"))) return;
    }
    nav.close(id);
    void navigate(destinationPath(useWorkspace.getState().active));
  };
  const changeBusiness = async (id: string) => {
    if (!(await allowDocumentExit())) return;
    void queryClient.cancelQueries({ queryKey: ["business", scope] });
    queryClient.removeQueries({ queryKey: ["business", scope] });
    onSelect(id);
  };
  async function allowDocumentExit() {
    if (queryClient.isMutating({ mutationKey: ["business", scope, "calendarWrite"] })) { toast.info(t("docSaving"), {key:"navigation-write-pending"}); return false; }
    const calendarState = useWorkspace.getState();
    if ((calendarState.calendarDraft || calendarState.calendarPrompt || calendarState.calendarFilters.hoursDraft) && !(await confirmMessage(t("calDiscard"), "discard"))) return false;
    const editors = [...Object.values(useWorkspace.getState().chatDrafts), ...Object.values({ ...useWorkspace.getState().documentEditors, ...useWorkspace.getState().incomeDrafts, ...useWorkspace.getState().workerDrafts })];
    if (editors.some(s => s.busy)) { toast.info(t("docSaving"), {key:"navigation-write-pending"}); return false; }
    return !editors.some(s => s.dirty || s.uncertain) || (await confirmMessage(t("docLeave"), "discard"));
  }
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (useWorkspace.getState().calendarDraft || useWorkspace.getState().calendarPrompt || useWorkspace.getState().calendarFilters.hoursDraft || [...Object.values(useWorkspace.getState().chatDrafts), ...Object.values({ ...useWorkspace.getState().documentEditors, ...useWorkspace.getState().incomeDrafts, ...useWorkspace.getState().workerDrafts })].some(s => s.dirty || s.busy || s.uncertain)) {
        event.preventDefault(); event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, []);
  const destinations: Destination[] = canRead
    ? [
        ...incomeHandoffs,
        "home",
        "premiumPlans",
        "invoiceClients",
        ...bankDestinations,
        "quickNotes",
        "proposals",
        "presupuestos",
        "createProposal", "proposalTemplates", "proposalImages", "proposalVariables",
        "invoices",
        "expenses",
        "clients",
        "services",
        "providers",
        "calendar",
        ...(canReadWorkers ? ["workers" as const] : []),
        "map",
        "notifications",
        "businessChat",
        "telegram",
        "settings",
        "aiChat",
        "emails",
      ]
    : permissions.isSuccess
      ? [
          "home",
          "quickNotes",
          "calendar",
          "map",
          "notifications",
          "businessChat",
          "telegram",
          "settings",
          ...(canAi ? ["aiChat" as const] : []),
        ]
      : ["home"];
  if (nav.scope !== scope) return <State>{t("loading")}</State>;
  return (
    <BusinessContext.Provider value={{ business, canRead, canReadWorkers, canWriteDocuments: permissions.data?.permissions.canManageBilling === true }}>
      <div className={`app-shell ${nav.compact ? "compact" : ""}`} data-bar-position={barPosition} data-navigation-layout={layout}>
        {mobile ? <MobileNavigationDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <aside className="sidebar">
            <SidebarHeader compact={false} onToggle={() => setDrawerOpen(false)} />
            <NavigationTree autoCollapse={quick.autoCollapse} allowed={destinations} active={nav.active} compact={false} onSelect={open} canManage={permissions.data?.permissions.canManageBilling === true} />
          </aside>
        </MobileNavigationDrawer> : <aside className="sidebar">
          <SidebarHeader compact={nav.compact} onToggle={nav.toggle} />
          <NavigationTree autoCollapse={quick.autoCollapse} allowed={destinations} active={nav.active} compact={nav.compact} onSelect={open} canManage={permissions.data?.permissions.canManageBilling === true} />
        </aside>}
        <div className="workspace">
          <WorkspaceTabStrip onClose={close} tabs={nav.tabs} active={nav.active} closed={nav.closed} onSelect={open}>
              {nav.tabs.map((id) => (
                <div key={id} className="workspace-tab">
                  <button
                    role="tab"
                    title={t(id)}
                    id={`workspace-tab-${id}`}
                    aria-controls="workspace-main"
                    tabIndex={nav.active === id ? 0 : -1}
                    aria-selected={nav.active === id}
                    onKeyDown={(event) => {
                      if (
                        !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                          event.key,
                        )
                      )
                        return;
                      event.preventDefault();
                      const index = nav.tabs.indexOf(id);
                      const next =
                        event.key === "Home"
                          ? nav.tabs[0]
                          : event.key === "End"
                            ? nav.tabs[nav.tabs.length - 1]
                            : nav.tabs[
                                (index +
                                  (event.key === "ArrowLeft" ? -1 : 1) +
                                  nav.tabs.length) %
                                  nav.tabs.length
                              ];
                      open(next);
                      document.getElementById(`workspace-tab-${next}`)?.focus();
                    }}
                    onClick={() => open(id)}
                  >
                    <NavigationIcon destination={id} size={16} />
                    <span className="workspace-tab-label">{t(id)}</span>
                    <TabDraftIndicator destination={id} />
                  </button>
                  {id !== "home" && (
                    <Help label={`${t("close")} ${t(id)}`}>
                      <button
                        className="close-tab"
                        aria-label={`${t("close")} ${t(id)}`}
                        onClick={() => close(id)}
                      >
                        <X size={14} />
                      </button>
                    </Help>
                  )}
                </div>
              ))}
          </WorkspaceTabStrip>
          <div className="workspace-body">
          <main ref={motionRef}
            className={nav.active === "invoices" ? "workspace-content workspace-content-invoices" : "workspace-content"}
            id="workspace-main"
            role="tabpanel"
            aria-labelledby={`workspace-tab-${nav.active}`}
          >
            <Suspense fallback={<State>{t("loading")}</State>}>
              {nav.active === "home" ? (
                <Home
                  key={scope}
                  onOpen={open}
                  canManage={permissions.data?.permissions.canManageBilling === true}
                  canAi={canAi}
                />
              ) : permissions.isPending ? (
                <State>{t("loading")}</State>
              ) : permissions.isError ? (
                <State error>
                  {t("error")}
                  <Button onClick={() => void permissions.refetch()}>
                    {t("retry")}
                  </Button>
                </State>
              ) : nav.active === "settings" ? (
                <SettingsView
                  quickSettings={<QuickSettings expanded prefs={quick} theme={theme} locale={locale} onAll={() => open("settings")} />}
                  theme={theme}
                  onThemeChange={setTheme}
                  compact={nav.compact}
                  onToggleCompact={nav.toggle}
                />
              ) : nav.active === "telegram" ? (
                <TelegramView />
              ) : nav.active === "quickNotes" ? (
                <NotesView />
              ) : nav.active === "businessChat" ? (
                <BusinessChat />
              ) : nav.active === "aiChat" ? (
                canAi ? (
                  <AiChat />
                ) : (
                  <State>{t("aiAccess")}</State>
                )
              ) : nav.active === "emails" ? (
                canEmail ? (
                  <EmailView />
                ) : (
                  <State>
                    {t("mailDenied")} <a href={flutterUrl}>{t("legacy")}</a>
                  </State>
                )
              ) : isBankDestination(nav.active) ? (
                <BankView destination={nav.active} allowed={canRead && canUseBank(groupId, business.features, permissions.data?.currentUserRole ?? "")} />
              ) : nav.active === "calendar" ? (<CalendarView />) : nav.active === "map" ? (<MapView />) : nav.active === "notifications" ? (<Notifications />) : !canRead ? (
                <State>{t("denied")}</State>
              ) : nav.active === "premiumPlans" ? (<PremiumView />) : ["createInvoice", "createReceipt", "createQuotation"].includes(nav.active) ? (
                permissions.data?.permissions.canManageBilling === true ? <DocumentEditor key={nav.active} kind={nav.active === "createInvoice" ? "invoice" : nav.active === "createReceipt" ? "receipt" : "quotation"} /> : <State>{t("denied")}</State>
              ) : nav.active === "invoiceClients" ? (<ClientInvoices key={scope} />) : nav.active === "receipts" ? (<ReceiptList />) : nav.active === "recurringInvoices" ? (<RecurrencesView />) : isIncomeWorkflow(nav.active) ? (
                <IncomeWorkflows key={`${scope}:${nav.active}`} destination={nav.active} canSend={canEmail} />
              ) : (legacyDestinations as readonly string[]).includes(
                  nav.active,
                ) ? (
                <section>
                  <h1>{t(nav.active)}</h1>
                  <p>{t("menuLegacyNote")}</p>
                  <Button asChild>
                    <a href={flutterUrl}>{t("legacy")} ↗</a>
                  </Button>
                </section>
              ) : nav.active === "expenses" ? (
                <ExpenseList />
              ) : nav.active === "workers" ? (
                canReadWorkers ? (
                  <WorkerList />
                ) : (
                  <State>{t("denied")}</State>
                )
              ) : nav.active === "clients" ? (
                <ClientList />
              ) : nav.active === "services" ? (
                <ServiceList />
              ) : nav.active === "createProposal" || nav.active === "proposalTemplates" ? (
                <ProposalWorkspace key={nav.active} templates={nav.active === "proposalTemplates"} />
              ) : nav.active === "proposalVariables" ? (<ProposalVariables />
              ) : nav.active === "proposalImages" ? (<ProposalImages />
              ) : nav.active === "presupuestos" || nav.active === "proposals" ? (
                <PresupuestoList key={nav.active} module={nav.active} />
              ) : nav.active === "providers" ? (
                <ProviderList />
              ) : (
                <InvoiceList />
              )}
            </Suspense>
          </main>
          </div>
        </div>
        <WorkspaceBottomBar onMenu={() => setDrawerOpen(true)} key={scope} barPosition={barPosition} positionDisabled={quick.positionDisabled} onTogglePosition={() => quick.update({ globalHeaderPosition: barPosition === "top" ? "bottom" : "top" })} collapsed={quick.values?.topNavCollapsed === true} business={business} businesses={businesses} onBusiness={changeBusiness} onBusinesses={async () => { if ((await allowDocumentExit())) onBusinesses(); }} onSignOut={async () => { if ((await allowDocumentExit())) signOut(); }} onNotifications={() => open("notifications")} canNotify={canRead} canMembers={["owner", "admin", "co-admin"].includes(permissions.data?.currentUserRole ?? "")} onMembers={() => { if (Object.values(useWorkspace.getState().incomeDrafts).some(d => d.busy)) return; useWorkspace.getState().setHomeTab("members"); open("home"); }} preferences={<QuickSettings prefs={quick} theme={theme} locale={locale} onAll={() => open("settings")} />}/>
      </div>
      {/* Single app-wide transient feedback channel (see docs/design/feedback.md). */}
    </BusinessContext.Provider>
  );
}
