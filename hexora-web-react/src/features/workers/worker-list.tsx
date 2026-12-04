import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RowActions } from "@/components/row-actions";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Handshake,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId, permissionsSchema } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import {
  type Worker,
  parseWorkers,
  workerName,
  filterWorkers,
  partnerRole,
} from "./contracts";
import { WorkerEditor } from "./worker-editor";
import { WorkerHoursOverview } from "./worker-hours-overview";
import "./worker-list.css";

const pageSize = 8;
export default function WorkerList() {
  const { business, canReadWorkers } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const filters = useWorkspace((s) => s.workerFilters),
    setFilters = useWorkspace((s) => s.setWorkerFilters);
  const [search, setSearch] = useState(filters.search);
  const panelRef = useRef<HTMLElement>(null);
  const now = new Date(),
    month =
      filters.month ||
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const panel = filters.panel || "edit";
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const permissions = useQuery({
    queryKey: ["business", scope, "permissions"],
    staleTime: 30_000,
    enabled: canReadWorkers,
    queryFn: async ({ signal }) => {
      const result = permissionsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/permissions`,
          { signal },
        ),
      );
      if (result.groupId !== groupId)
        throw new Error("Business scope mismatch");
      return result;
    },
  });
  const canManage =
    canReadWorkers &&
    !permissions.isError &&
    (user.workerAccount?.companyId
      ? user.workerAccount.companyId === groupId &&
        (user.workerAccount.permissions || []).includes("time_tracking:manage")
      : ["owner", "admin", "co-admin"].includes(
          permissions.data?.currentUserRole || "",
        ));
  const workers = useQuery<Worker[]>({
    queryKey: ["business", scope, "workers", filters.status, month],
    placeholderData: (previous, query) =>
      query?.queryKey[1] === scope && query?.queryKey[3] === filters.status
        ? previous
        : undefined,
    enabled: canReadWorkers,
    queryFn: async ({ signal }) => {
      const statuses =
        filters.status === "all" ? ["active", "archived"] : [filters.status];
      const batches = await Promise.all(
        statuses.map(async (status) =>
          parseWorkers(
            await api.request(
              `/groups/${encodeURIComponent(groupId)}/time-tracking/workers?${new URLSearchParams({ status, month })}`,
              { signal },
            ),
            groupId,
          ),
        ),
      );
      return [
        ...new Map(
          batches.flat().map((worker) => [worker.id, worker]),
        ).values(),
      ];
    },
  });
  const partnerCount = (workers.data || []).filter((worker) =>
    partnerRole(worker, business),
  ).length;
  const matching = useMemo(
    () =>
      filterWorkers(workers.data || [], search)
        .filter(
          (worker) => !!partnerRole(worker, business) === !!filters.partners,
        )
        .sort((a, b) => {
          if (filters.partners) {
            const order = ["owner", "admin", "co-admin"];
            const delta =
              order.indexOf(partnerRole(a, business)!) -
              order.indexOf(partnerRole(b, business)!);
            if (delta) return delta;
          }
          return (
            workerName(a).localeCompare(workerName(b), locale) *
            (filters.descending ? -1 : 1)
          );
        }),
    [
      workers.data,
      search,
      filters.partners,
      filters.descending,
      business,
      locale,
    ],
  );
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize)),
    page = Math.min(filters.page, pageCount - 1);
  const rows = matching.slice(page * pageSize, (page + 1) * pageSize);
  const selected =
    !workers.isError &&
    workers.data?.find((worker) => worker.id === filters.selected);
  const update = (patch: Partial<typeof filters>) =>
    setFilters({ ...patch, page: patch.page ?? 0 });
  const narrow = useNarrowLayout();
  const listScroll = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const detailOpen = narrow && !!filters.detail && (panel === "create" ? canManage : !!selected);
  const showPanel = (next: "edit" | "create" | "hours", id?: string) => {
    if (narrow && !filters.detail) listScroll.current = scrollOwner(listRef.current)?.scrollTop ?? 0;
    setFilters({ panel: next, detail: true, ...(id ? { selected: id } : {}) });
    if (narrow)
      requestAnimationFrame(() => {
        scrollOwner(panelRef.current)?.scrollTo({ top: 0 });
        panelRef.current?.focus({ preventScroll: true });
      });
  };
  const backToList = () => setFilters({ detail: false, panel: "edit" });
  // Returning from a narrow detail view restores the list's scroll position.
  useLayoutEffect(() => {
    if (!narrow || detailOpen || !listScroll.current) return;
    const owner = scrollOwner(listRef.current);
    owner?.scrollTo({ top: listScroll.current });
    listScroll.current = 0;
  }, [narrow, detailOpen]);
  const moveMonth = (delta: number) => {
    const [y, m] = month.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1 + delta, 1));
    update({ month: date.toISOString().slice(0, 7) });
  };
  const rate = (worker: Worker) => {
    const value = worker.defaultHourlyRate;
    if (value == null) return null;
    let amount: string;
    try {
      amount = worker.currency
        ? new Intl.NumberFormat(locale, { style: "currency", currency: worker.currency }).format(value)
        : new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
    } catch {
      amount = `${value.toLocaleString(locale)} ${worker.currency ?? ""}`.trim();
    }
    return `${amount}/h`;
  };
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  if (!canReadWorkers) return <State>{t("denied")}</State>;
  if (panel === "hours" && selected)
    return (
      <WorkerHoursOverview
        worker={selected}
        month={month}
        onMonth={(value) => update({ month: value })}
        onBack={() => setFilters({ panel: "edit", detail: false })}
        canManage={canManage}
        canExport={canManage && !user.workerAccount?.companyId}
      />
    );
  const title = t(filters.partners ? "workersPartners" : "workers");
  const editor =
    panel === "create" && canManage ? (
      <WorkerEditor
        allowed={canManage}
        onSaved={(worker) =>
          setFilters({
            selected: worker.id,
            panel: "edit",
            status: "active",
            partners: false,
          })
        }
      />
    ) : selected ? (
      <WorkerEditor
        key={selected.id}
        worker={selected}
        allowed={canManage}
        onSaved={(worker) => setFilters({ status: worker.status })}
      />
    ) : null;
  if (detailOpen)
    return (
      <TableWorkspaceLayout
        className="workers-workspace workers-mobile-detail"
        fullHeight={false}
        aria-label={t("workers")}
      >
        <section
          ref={panelRef}
          tabIndex={-1}
          className="workers-panel"
          aria-label={panel === "create" ? t("workersAdd") : workerName(selected as Worker)}
        >
          <header className="workers-detail-header">
            <Button variant="ghost" onClick={backToList}>
              <ArrowLeft size={18} aria-hidden="true" />
              {title}
            </Button>
          </header>
          {editor}
        </section>
      </TableWorkspaceLayout>
    );
  const searching = !!filters.search.trim();
  return (
    <TableWorkspaceLayout
      className="workers-workspace"
      fullHeight
      aria-label={t("workers")}
    >
      <div ref={listRef} className="workers-directory table-workspace-body">
        <header className="workers-heading">
          <h1>{title}</h1>
          {canManage &&
            (filters.partners ? (
              <a className="workers-partner-link" href={flutterUrl}>
                {t("workersAddPartner")} ↗
              </a>
            ) : (
              <Button onClick={() => showPanel("create")}>
                <Plus size={16} aria-hidden="true" />
                {t("workersAdd")}
              </Button>
            ))}
        </header>
        <CompactPageToolbar
          className="workers-toolbar"
          tabs={
            <div
              className="workers-tabs"
              role="group"
              aria-label={t("workersDirectory")}
            >
              <button
                aria-pressed={!filters.partners}
                onClick={() => update({ partners: false, selected: "", detail: false })}
              >
                <Users size={16} aria-hidden="true" />
                {t("workers")}{" "}
                <span>
                  {workers.data ? workers.data.length - partnerCount : "—"}
                </span>
              </button>
              <button
                aria-pressed={!!filters.partners}
                onClick={() => update({ partners: true, selected: "", detail: false })}
              >
                <Handshake size={16} aria-hidden="true" />
                {t("workersPartners")}{" "}
                <span>{workers.data ? partnerCount : "—"}</span>
              </button>
            </div>
          }
          search={
            <label className="search">
              <Search size={16} aria-hidden="true" />
              <input
                aria-label={t("workerSearch")}
                placeholder={t("workerSearch")}
                value={filters.search}
                onChange={(event) => update({ search: event.target.value })}
              />
            </label>
          }
          filters={
            <>
              <input
                className="workers-month"
                type="month"
                aria-label={t("workersMonth")}
                value={month}
                onChange={(event) => {
                  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value))
                    update({ month: event.target.value });
                }}
              />
              <label>
                {t("status")}
                <select
                  aria-label={t("status")}
                  value={filters.status}
                  onChange={(event) =>
                    update({
                      status: event.target.value as
                        "active" | "archived" | "all",
                      selected: "",
                    })
                  }
                >
                  <option value="all">{t("all")}</option>
                  <option value="active">{t("active")}</option>
                  <option value="archived">{t("archived")}</option>
                </select>
              </label>
              <label>
                {t("workersSort")}
                <select
                  value={filters.descending ? "desc" : "asc"}
                  onChange={(e) =>
                    update({ descending: e.target.value === "desc" })
                  }
                >
                  <option value="asc">A–Z</option>
                  <option value="desc">Z–A</option>
                </select>
              </label>
              <label>
                {t("workersView")}
                <select
                  value={filters.grid ? "grid" : "list"}
                  onChange={(e) => update({ grid: e.target.value === "grid" })}
                >
                  <option value="list">{t("workersList")}</option>
                  <option value="grid">{t("workersCards")}</option>
                </select>
              </label>
            </>
          }
          actions={
            <>
              <Button
                size="icon"
                variant="ghost"
                title={t("workersPrevMonth")}
                aria-label={t("workersPrevMonth")}
                onClick={() => moveMonth(-1)}
              >
                <ChevronLeft size={18} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title={t("workersNextMonth")}
                aria-label={t("workersNextMonth")}
                onClick={() => moveMonth(1)}
              >
                <ChevronRight size={18} />
              </Button>
            </>
          }
          activeFilterCount={
            Number(!!filters.search) +
            Number(filters.status !== "active") +
            Number(!!filters.descending)
          }
          onClear={() =>
            update({ status: "active", search: "", descending: false })
          }
        />
        {workers.isPending ? (
          <State>{t("loading")}</State>
        ) : workers.isError ? (
          <State error>
            {t(
              workers.error instanceof ApiError && workers.error.status === 403
                ? "denied"
                : workers.error instanceof ApiError &&
                    workers.error.status === 404
                  ? "workerUnavailable"
                  : "error",
            )}
            <Button onClick={() => void workers.refetch()}>{t("retry")}</Button>
          </State>
        ) : !rows.length ? (
          <State>{t("workerEmpty")}</State>
        ) : (
          <ul
            data-layout={filters.grid ? "grid" : "rows"}
            className={`record-list table-workspace-records workers-rows ${filters.grid ? "workers-grid" : ""}`}
          >
            {rows.map((worker) => {
              const role = partnerRole(worker, business);
              const kind = role
                ? t(role === "owner" ? "workersOwner" : role === "admin" ? "workersAdmin" : "workersCoAdmin")
                : t(worker.userId ? "workersLinked" : "workersExternal");
              const hourly = rate(worker);
              return (
                <li
                  key={worker.id}
                  data-selected={(!narrow && filters.selected === worker.id) || undefined}
                >
                  <button
                    className="worker-identity"
                    aria-label={workerName(worker)}
                    onClick={() => showPanel("edit", worker.id)}
                  >
                    <span className="worker-avatar" aria-hidden="true">
                      {workerName(worker).slice(0, 1).toLocaleUpperCase(locale)}
                    </span>
                    <span className="worker-copy">
                      <span className="worker-name">
                        <strong>{workerName(worker)}</strong>
                        <span
                          className="worker-status"
                          data-status={worker.status}
                        >
                          {t(worker.status)}
                        </span>
                      </span>
                      <span className="worker-description">
                        <span>{kind}</span>
                        {worker.roleTag && <span>{worker.roleTag}</span>}
                      </span>
                    </span>
                  </button>
                  {hourly && <span className="worker-rate">{hourly}</span>}
                  <RowActions name={workerName(worker)} sheet>
                    <Button
                      role="menuitem"
                      variant="ghost"
                      onClick={() => showPanel("edit", worker.id)}
                    >
                      {canManage ? <Pencil size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                      {canManage ? t("workersEdit") : tr("View details", "Ver detalles")}
                    </Button>
                    <Button
                      role="menuitem"
                      variant="ghost"
                      onClick={() => showPanel("hours", worker.id)}
                    >
                      <CalendarClock size={17} aria-hidden="true" />
                      {t("workersViewHours")}
                    </Button>
                    <a role="menuitem" href={flutterUrl}>
                      <ExternalLink size={17} aria-hidden="true" />
                      {t("workersAdvanced")}
                    </a>
                  </RowActions>
                </li>
              );
            })}
          </ul>
        )}
        {!workers.isError && !workers.isPending && (
          <footer className="pagination workers-footer">
            {searching && (
              <span role="status">
                {matching.length} / {filters.partners ? partnerCount : (workers.data?.length ?? 0) - partnerCount}
              </span>
            )}
            {pageCount > 1 && (
              <span className="workers-pages">
                <Button
                  variant="ghost"
                  disabled={!page}
                  onClick={() => update({ page: page - 1 })}
                >
                  {t("previous")}
                </Button>
                <span>
                  {page + 1} / {pageCount}
                </span>
                <Button
                  variant="ghost"
                  disabled={page + 1 >= pageCount}
                  onClick={() => update({ page: page + 1 })}
                >
                  {t("next")}
                </Button>
              </span>
            )}
            <Button
              size="icon"
              variant="ghost"
              className="workers-refresh"
              aria-label={t("refresh")}
              title={t("refresh")}
              disabled={workers.isFetching}
              onClick={() => void workers.refetch()}
            >
              <RefreshCw size={17} aria-hidden="true" />
            </Button>
          </footer>
        )}
      </div>
      {!narrow && (
        <aside
          ref={panelRef}
          tabIndex={-1}
          className="workers-panel"
          aria-label={panel === "create" ? t("workersAdd") : t("workersEdit")}
        >
          {editor ?? <div className="workers-placeholder">{t("workersSelect")}</div>}
        </aside>
      )}
    </TableWorkspaceLayout>
  );
}

const NARROW = "(max-width: 1000px)";
function useNarrowLayout() {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(NARROW);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(NARROW).matches,
  );
}
/** Nearest scrolling ancestor, so list position survives the detail view. */
function scrollOwner(node: HTMLElement | null) {
  for (let el = node?.parentElement; el; el = el.parentElement) {
    const overflow = getComputedStyle(el).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && el.scrollHeight > el.clientHeight) return el;
  }
  return document.scrollingElement as HTMLElement | null;
}
