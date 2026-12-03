import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RowActions } from "@/components/row-actions";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Plus,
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
  const showPanel = (next: "edit" | "create" | "hours", id?: string) => {
    setFilters({ panel: next, ...(id ? { selected: id } : {}) });
    if (matchMedia("(max-width: 1000px)").matches)
      requestAnimationFrame(() => {
        panelRef.current?.scrollIntoView({ block: "start" });
        panelRef.current?.focus();
      });
  };
  const moveMonth = (delta: number) => {
    const [y, m] = month.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1 + delta, 1));
    update({ month: date.toISOString().slice(0, 7) });
  };
  if (!canReadWorkers) return <State>{t("denied")}</State>;
  if (panel === "hours" && selected)
    return (
      <WorkerHoursOverview
        worker={selected}
        month={month}
        onMonth={(value) => update({ month: value })}
        onBack={() => setFilters({ panel: "edit" })}
        canManage={canManage}
        canExport={canManage && !user.workerAccount?.companyId}
      />
    );
  return (
    <TableWorkspaceLayout
      className="workers-workspace"
      fullHeight={panel !== "hours"}
      data-hours={panel === "hours" || undefined}
      aria-label={t("workers")}
    >
      <h1 className="sr-only">{t("workers")}</h1>
      <div className="workers-directory table-workspace-body">
        <CompactPageToolbar
          tabs={
            <>
              <div
                className="workers-tabs"
                role="group"
                aria-label={t("workersDirectory")}
              >
                <button
                  aria-pressed={!filters.partners}
                  onClick={() => update({ partners: false, selected: "" })}
                >
                  <Users size={18} />
                  {t("workers")}{" "}
                  <span>
                    {workers.data ? workers.data.length - partnerCount : "—"}
                  </span>
                </button>
                <button
                  aria-pressed={!!filters.partners}
                  onClick={() => update({ partners: true, selected: "" })}
                >
                  <Users size={18} />
                  {t("workersPartners")}{" "}
                  <span>{workers.data ? partnerCount : "—"}</span>
                </button>
              </div>
            </>
          }
          search={
            <>
              <label className="search">
                <Search size={18} />
                <input
                  aria-label={t("workerSearch")}
                  placeholder={t("workerSearch")}
                  value={filters.search}
                  onChange={(event) => update({ search: event.target.value })}
                />
              </label>
            </>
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
              <Button
                size="icon"
                aria-label={t("refresh")}
                title={t("refresh")}
                variant="ghost"
                disabled={workers.isFetching}
                onClick={() => void workers.refetch()}
              >
                <ToolbarRefreshIcon size={17} />
              </Button>
            </>
          }
          primary={
            <>
              {canManage &&
                (filters.partners ? (
                  <a className="workers-partner-link" href={flutterUrl}>
                    {t("workersAddPartner")} ↗
                  </a>
                ) : (
                  <Button onClick={() => showPanel("create")}>
                    <Plus size={16} />
                    {t("workersAdd")}
                  </Button>
                ))}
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
            {rows.map((worker) => (
              <li
                key={worker.id}
                data-selected={filters.selected === worker.id || undefined}
              >
                <button
                  className="worker-identity"
                  aria-label={workerName(worker)}
                  onClick={() => showPanel("edit", worker.id)}
                >
                  <span className="worker-avatar" aria-hidden="true">
                    {workerName(worker).slice(0, 1).toLocaleUpperCase(locale)}
                  </span>
                  <span>
                    <strong>{workerName(worker)}</strong>
                    <span className="worker-description">
                      <span
                        className="status-badge"
                        data-status={worker.status}
                      >
                        {t(worker.status)}
                      </span>{" "}
                      {(partnerRole(worker, business)
                        ? t(
                            partnerRole(worker, business) === "owner"
                              ? "workersOwner"
                              : partnerRole(worker, business) === "admin"
                                ? "workersAdmin"
                                : "workersCoAdmin",
                          )
                        : null) ||
                        t(worker.userId ? "workersLinked" : "workersExternal")}
                      {worker.roleTag ? ` · ${worker.roleTag}` : ""}
                    </span>
                  </span>
                </button>
                {worker.defaultHourlyRate != null && (
                  <span className="worker-rate">
                    {worker.defaultHourlyRate.toLocaleString(locale)}{" "}
                    {worker.currency || "—"}/h
                  </span>
                )}
                <RowActions name={workerName(worker)}>
                  <Button
                    role="menuitem"
                    variant="ghost"
                    onClick={() => showPanel("hours", worker.id)}
                  >
                    <CalendarClock size={17} />
                    {t("workersViewHours")}
                  </Button>

                  <Button
                    role="menuitem"
                    variant="ghost"
                    onClick={() => showPanel("edit", worker.id)}
                  >
                    {t("workersEdit")}
                  </Button>
                  <a role="menuitem" href={flutterUrl}>
                    {t("workersAdvanced")} ↗
                  </a>
                </RowActions>
              </li>
            ))}
          </ul>
        )}
        {!workers.isError && !workers.isPending && (
          <div className="pagination">
            <span>
              {matching.length}{" "}
              {t(filters.partners ? "workersPartners" : "workers")}
            </span>
            {pageCount > 1 && (
              <>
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
              </>
            )}
          </div>
        )}
      </div>
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="workers-panel"
        aria-label={t("workersEdit")}
      >
        <div className="workers-tabs">
          <button
            aria-pressed={panel === "edit"}
            onClick={() => showPanel("edit")}
          >
            {t("workersEdit")}
          </button>
          {canManage && (
            <button
              aria-pressed={panel === "create"}
              onClick={() => showPanel("create")}
            >
              {t("workersAdd")}
            </button>
          )}
          {panel === "hours" && (
            <button aria-pressed>{t("workersViewHours")}</button>
          )}
        </div>
        {panel === "create" && canManage ? (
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
          panel === "hours" ? (
            <State>{t("loading")}</State>
          ) : (
            <WorkerEditor
              key={selected.id}
              worker={selected}
              allowed={canManage}
              onSaved={(worker) => setFilters({ status: worker.status })}
            />
          )
        ) : (
          <div className="workers-placeholder">{t("workersSelect")}</div>
        )}
      </aside>
    </TableWorkspaceLayout>
  );
}
