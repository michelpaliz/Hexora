import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { ProviderEditor, providerDraftKey } from "./provider-editor";
import { DataTable } from "@/components/data-table";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { ModuleHeader, State, EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { parseProviders, providerAddress } from "./contracts";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";

const pageSize = 50;

export default function ProviderList() {
  const { business, canRead } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const draft = useWorkspace((s) => s.incomeDrafts[providerDraftKey]);
  const setDraft = useWorkspace((s) => s.setIncomeDraft);
  const addLabel = locale === "es" ? "Añadir proveedor" : "Add provider";
  const openEditor = () => {
    if (!canRead || draft?.busy) return;
    setDraft(providerDraftKey, { values: { ...draft?.values, open: "true" } });
  };
  const groupId = entityId(business);
  const filters = useWorkspace((s) => s.providerFilters);
  const setFilters = useWorkspace((s) => s.setProviderFilters);
  const [search, setSearch] = useState(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const providers = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "providers"],
    queryFn: async ({ signal }) =>
      parseProviders(
        await api.request(`/providers?${new URLSearchParams({ groupId })}`, {
          signal,
        }),
        groupId,
      ),
  });
  const searched = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return (providers.data ?? []).filter((provider) =>
      provider.name.toLocaleLowerCase().includes(normalized),
    );
  }, [providers.data, search]);
  const columnFilters = useColumnFilters(
    "providers",
    searched,
    [
      { id: "provider", label: t("provider"), value: (r) => r.name },
      { id: "email", label: t("email"), value: (r) => r.email },
      { id: "phone", label: t("phone"), value: (r) => r.phone },
      { id: "taxId", label: t("taxId"), value: (r) => r.taxId },
    ],
    () => {
      setSelectedId(null);
      setFilters({ page: 0 });
    },
  );
  const matching = columnFilters.rows;
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(filters.page, pageCount - 1);
  const rows = matching.slice(page * pageSize, (page + 1) * pageSize);
  const selected = rows.find((provider) => provider.id === selectedId);
  const update = (patch: Partial<typeof filters>) => {
    setSelectedId(null);
    setFilters(patch);
  };
  return (
    <TableWorkspaceLayout>
      <ModuleHeader title={t("providers")}></ModuleHeader>
      {draft?.values.open === "true" && (
        <ProviderEditor
          onSaved={(saved) => {
            setFilters({ search: saved.name, page: 0 });
            setSelectedId(saved.id);
          }}
        />
      )}
      {draft?.message && draft.values.open !== "true" && (
        <p role={draft.uncertain ? "alert" : "status"}>{draft.message}</p>
      )}
      <CompactPageToolbar
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={t("providerSearch")}
                placeholder={t("providerSearch")}
                value={filters.search}
                onChange={(event) =>
                  update({ search: event.target.value, page: 0 })
                }
              />
            </label>
          </>
        }

        actions={
          <>
            {(filters.search || columnFilters.active) && <></>}
            <Button
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              variant="secondary"
              disabled={providers.isFetching}
              onClick={() => void providers.refetch()}
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
        primary={
          <>
            <Button disabled={!canRead || !!draft?.busy} onClick={openEditor}>
              <Plus size={16} />
              {addLabel}
            </Button>
          </>
        }
        activeFilterCount={
          Number(!!filters.search) + Number(columnFilters.active)
        }
        onClear={() => {
          update({ search: "", page: 0 });
          columnFilters.clear();
        }}
      />
      <ColumnFilterStatus control={columnFilters} />
      <div className={`invoice-body ${selected ? "with-details" : ""}`}>
        <div className="invoice-results">
          {providers.isPending ? (
            <State>{t("loading")}</State>
          ) : providers.isError ? (
            <State error>
              {providers.error instanceof ApiError &&
              providers.error.status === 403
                ? t("denied")
                : t("error")}
              <Button onClick={() => void providers.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : columnFilters.source.length === 0 ? (
            <State>{t("providerEmpty")}</State>
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {(["provider", "email", "phone", "taxId"] as const).map(
                      (key) => (
                        <th key={key} scope="col" className="catalog-heading">
                          <ColumnFilterHeader
                            control={columnFilters}
                            id={key}
                          />
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((provider) => (
                    <tr
                      key={provider.id}
                      data-selected={provider.id === selectedId || undefined}
                      onClick={() => setSelectedId(provider.id)}
                    >
                      <td>
                        <button
                          className="row-link"
                          onClick={() => setSelectedId(provider.id)}
                        >
                          {provider.name}
                        </button>
                      </td>
                      <td>{provider.email || "—"}</td>
                      <td>{provider.phone || "—"}</td>
                      <td>{provider.taxId || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
          <div className="pagination">
            <span>
              {matching.length} {t("providers")} · {t("page")} {page + 1}
            </span>
            <Button
              variant="ghost"
              disabled={page === 0 || providers.isFetching}
              onClick={() => update({ page: page - 1 })}
            >
              {t("previous")}
            </Button>
            <Button
              variant="ghost"
              disabled={
                providers.isFetching ||
                providers.isError ||
                page + 1 >= pageCount
              }
              onClick={() => update({ page: page + 1 })}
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
                <dd>{selected.email || "—"}</dd>
                <dt>{t("phone")}</dt>
                <dd>{selected.phone || "—"}</dd>
                <dt>{t("taxId")}</dt>
                <dd>{selected.taxId || "—"}</dd>
                <dt>{t("address")}</dt>
                <dd>{providerAddress(selected)}</dd>
                <dt>{locale === "es" ? "Notas" : "Notes"}</dt>
                <dd>{selected.notes || "—"}</dd>
              </dl>
              <a href={flutterUrl}>{t("legacy")} ↗</a>
            </EditingSurface>
          </aside>
        )}
      </div>
    </TableWorkspaceLayout>
  );
}
