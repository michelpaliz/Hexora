import { countClients } from "./client-count";
import { RowActions } from "@/components/row-actions";
import { ClientDetailPanel, ClientStatus } from "./client-detail-panel";
import "./client-list.css";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { useEffect, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { parseClients } from "./contracts";
import { ClientEditor, clientEditorKey } from "./client-editor";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";

export default function ClientList() {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const drafts = useWorkspace((s) => s.incomeDrafts);
  const editingKey = Object.keys(drafts).find(
    (key) =>
      key.startsWith("clientEditor:") && drafts[key].values.open === "true",
  );
  const groupId = entityId(business);
  const filters = useWorkspace((s) => s.clientFilters);
  const setFilters = useWorkspace((s) => s.setClientFilters);
  const [search, setSearch] = useState(filters.search);
  const [panelWidth, setPanelWidth] = useState(360);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const clients = useQuery({
    queryKey: [
      "business",
      `${entityId(user)}:${groupId}`,
      "clients",
      search,
      filters.status,
      filters.page,
    ],
    queryFn: async ({ signal }) => {
      // Fetch one extra record to discover the next page without inventing a total.
      const params = new URLSearchParams({
        groupId,
        q: search.trim(),
        limit: "51",
        skip: String(filters.page * 50),
      });
      if (filters.status !== "all") params.set("active", filters.status);
      return parseClients(
        await api.request(`/clients?${params}`, { signal }),
        groupId,
      );
    },
  });
  const total = useQuery({
    queryKey: [
      "business",
      `${entityId(user)}:${groupId}`,
      "client-count",
      search,
      filters.status,
    ],
    enabled: clients.isSuccess && clients.data.length > 50,
    staleTime: 60_000,
    retry: false,
    queryFn: ({ signal }) =>
      countClients(groupId, search, filters.status, signal),
  });
  const columnFilters = useColumnFilters(
    "clients",
    clients.data?.slice(0, 50) ?? [],
    [
      { id: "client", label: t("client"), value: (r) => r.name },
      { id: "email", label: t("email"), value: (r) => r.contact?.email },
      { id: "phone", label: t("phone"), value: (r) => r.contact?.phone },
      {
        id: "status",
        label: t("status"),
        value: (r) => (r.isActive ? "active" : "inactive"),
        format: (v) => t(v as "active" | "inactive"),
      },
    ],
    () => setSelectedId(null),
    true,
  );
  const rows = columnFilters.rows;
  const selected =
    !clients.isError && rows.find((client) => client.id === selectedId);
  function editClient(id: string) {
    if (!canWriteDocuments) return;
    const key = clientEditorKey(id),
      state = useWorkspace.getState();
    state.setIncomeDraft(key, {
      values: { ...state.incomeDrafts[key]?.values, open: "true" },
    });
  }
  function closeDetail() {
    document
      .querySelector<HTMLButtonElement>(
        `.clients-workspace tr[data-selected="true"] .row-link`,
      )
      ?.focus({ preventScroll: true });
    setSelectedId(null);
  }
  const count = clients.data?.length ?? 0;
  const hasNext = count > 50;
  const knownTotal = hasNext ? total.data : filters.page * 50 + count;
  return (
    <TableWorkspaceLayout
      className="clients-workspace"
      style={{ "--client-panel-width": `${panelWidth}px` } as CSSProperties}
    >
      <div className="page-heading">
        <h1>{t("clients")}</h1>
      </div>
      <CompactPageToolbar
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={t("clientSearch")}
                placeholder={t("clientSearch")}
                value={filters.search}
                onChange={(e) => {
                  setSelectedId(null);
                  setFilters({ search: e.target.value, page: 0 });
                }}
              />
            </label>
          </>
        }
        filters={
          <>
            <select
              aria-label={t("status")}
              value={filters.status}
              onChange={(e) => {
                setSelectedId(null);
                setFilters({ status: e.target.value, page: 0 });
              }}
            >
              <option value="all">
                {t("status")}: {t("all")}
              </option>
              <option value="true">{t("active")}</option>
              <option value="false">{t("inactive")}</option>
            </select>
          </>
        }
        actions={
          <>
            {(filters.search || filters.status !== "all") && <></>}
            <Button
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              variant="secondary"
              disabled={clients.isFetching}
              onClick={() => {
                void clients.refetch();
                if ((clients.data?.length ?? 0) > 50) void total.refetch();
              }}
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
        activeFilterCount={
          Number(!!filters.search) +
          Number(filters.status !== "all") +
          Number(columnFilters.active)
        }
        onClear={() => {
          setSelectedId(null);
          setFilters({ search: "", status: "all", page: 0 });
          columnFilters.clear();
        }}
      />
      <div className={`invoice-body ${selected ? "with-details" : ""}`}>
        <div className="invoice-results">
          <ColumnFilterStatus control={columnFilters} />
          {clients.isPending ? (
            <State>{t("loading")}</State>
          ) : clients.isError ? (
            <State error>
              {clients.error instanceof ApiError && clients.error.status === 403
                ? t("denied")
                : t("error")}
              <Button onClick={() => void clients.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : columnFilters.source.length === 0 ? (
            <State>{t("clientEmpty")}</State>
          ) : (
            <div className="table-scroll">
              <DataTable density="compact">
                <colgroup>
                  <col className="client-name-column" />
                  <col className="client-email-column" />
                  <col className="client-phone-column" />
                  <col className="client-status-column" />
                  <col className="client-actions-column" />
                </colgroup>
                <thead>
                  <tr>
                    {["client", "email", "phone", "status"].map((key) => (
                      <th
                        key={key}
                        scope="col"
                        className={`catalog-heading client-column-${key}`}
                      >
                        <ColumnFilterHeader control={columnFilters} id={key} />
                      </th>
                    ))}
                    <th scope="col">
                      <span className="sr-only">
                        {locale === "es" ? "Acciones" : "Actions"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((client) => (
                    <tr
                      key={client.id}
                      data-selected={client.id === selectedId || undefined}
                      onClick={() => setSelectedId(client.id)}
                    >
                      <td>
                        <button
                          className="row-link"
                          title={client.name}
                          aria-current={
                            client.id === selectedId ? "true" : undefined
                          }
                          onClick={() => setSelectedId(client.id)}
                        >
                          {client.name}
                        </button>
                      </td>
                      <td
                        className="client-column-email"
                        title={client.contact?.email || undefined}
                      >
                        {client.contact?.email || "—"}
                      </td>
                      <td
                        className="client-column-phone"
                        title={client.contact?.phone || undefined}
                      >
                        {client.contact?.phone || "—"}
                      </td>
                      <td>
                        <ClientStatus active={client.isActive} />
                      </td>
                      <td>
                        <RowActions name={client.name}>
                          <Button
                            role="menuitem"
                            variant="ghost"
                            onClick={() => setSelectedId(client.id)}
                          >
                            {locale === "es" ? "Ver datos" : "View details"}
                          </Button>
                          {canWriteDocuments && (
                            <Button
                              role="menuitem"
                              variant="ghost"
                              onClick={() => editClient(client.id)}
                            >
                              {locale === "es"
                                ? "Editar cliente"
                                : "Edit client"}
                            </Button>
                          )}
                          <a role="menuitem" href={flutterUrl}>
                            {t("legacy")} ↗
                          </a>
                        </RowActions>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
          <div className="pagination">
            <span>
              {!clients.isError && !clients.isPending && (
                <>
                  {knownTotal ?? filters.page * 50 + Math.min(count, 50)}
                  {knownTotal === undefined ? "+" : ""}{" "}
                  {t("clients").toLocaleLowerCase(locale)} ·{" "}
                </>
              )}
              {t("page")} {filters.page + 1}
              {count > 0 && !clients.isError && (
                <>
                  {" "}
                  · {filters.page * 50 + 1}–
                  {filters.page * 50 + Math.min(count, 50)}
                </>
              )}
            </span>
            <Button
              variant="ghost"
              disabled={filters.page === 0 || clients.isFetching}
              onClick={() => {
                setSelectedId(null);
                setFilters({ page: filters.page - 1 });
              }}
            >
              {t("previous")}
            </Button>
            <Button
              variant="ghost"
              disabled={
                clients.isFetching ||
                clients.isError ||
                (clients.data?.length ?? 0) <= 50
              }
              onClick={() => {
                setSelectedId(null);
                setFilters({ page: filters.page + 1 });
              }}
            >
              {t("next")}
            </Button>
          </div>
        </div>
        {selected && (
          <ClientDetailPanel
            client={selected}
            scope={`${entityId(user)}:${groupId}`}
            canEdit={canWriteDocuments}
            onEdit={() => editClient(selected.id)}
            onClose={closeDetail}
            width={panelWidth}
            onWidth={setPanelWidth}
          />
        )}
      </div>
      {editingKey && (
        <ClientEditor
          key={editingKey}
          id={editingKey.slice("clientEditor:".length)}
          onClose={() => {
            const state = useWorkspace.getState();
            state.setIncomeDraft(editingKey, {
              values: {
                ...state.incomeDrafts[editingKey]?.values,
                open: "false",
              },
            });
          }}
        />
      )}
    </TableWorkspaceLayout>
  );
}
