import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State, EditingSurface } from "@/components/surfaces";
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
  return (
    <TableWorkspaceLayout>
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
              onClick={() => void clients.refetch()}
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
              <DataTable>
                <thead>
                  <tr>
                    {["client", "email", "phone", "status"].map((key) => (
                      <th key={key} scope="col" className="catalog-heading">
                        <ColumnFilterHeader control={columnFilters} id={key} />
                      </th>
                    ))}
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
                          onClick={() => setSelectedId(client.id)}
                        >
                          {client.name}
                        </button>
                      </td>
                      <td>{client.contact?.email || "—"}</td>
                      <td>{client.contact?.phone || "—"}</td>
                      <td>
                        <span className="status-badge">
                          {t(client.isActive ? "active" : "inactive")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
          <div className="pagination">
            <span>
              {t("page")} {filters.page + 1}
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
          <aside className="document-detail">
            <EditingSurface>
              <div className="page-heading">
                <h2>{selected.name}</h2>
                <Button variant="ghost" onClick={() => setSelectedId(null)}>
                  {t("closeDetail")}
                </Button>
              </div>
              <dl>
                <dt>{t("email")}</dt>
                <dd>{selected.contact?.email || "—"}</dd>
                <dt>{t("phone")}</dt>
                <dd>{selected.contact?.phone || "—"}</dd>
                <dt>{t("legalName")}</dt>
                <dd>{selected.billing?.legalName || "—"}</dd>
                <dt>{t("taxId")}</dt>
                <dd>{selected.billing?.taxId || "—"}</dd>
                <dt>{t("address")}</dt>
                <dd>
                  {[
                    selected.billing?.addressStreet,
                    selected.billing?.addressExtra,
                    selected.billing?.addressPostalCode,
                    selected.billing?.addressCity,
                    selected.billing?.addressProvince,
                    selected.billing?.addressCountry,
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </dd>
              </dl>
              {canWriteDocuments && (
                <Button
                  onClick={() => {
                    const key = clientEditorKey(selected.id);
                    const state = useWorkspace.getState();
                    state.setIncomeDraft(key, {
                      values: {
                        ...state.incomeDrafts[key]?.values,
                        open: "true",
                      },
                    });
                  }}
                >
                  {locale === "es" ? "Editar cliente" : "Edit client"}
                </Button>
              )}
              <a href={flutterUrl}>{t("legacy")} ↗</a>
            </EditingSurface>
          </aside>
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
