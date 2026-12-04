import { confirmMessage } from "@/components/confirmation";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { ServiceEditor, serviceDraftKey } from "./service-editor";
import { RowActions } from "@/components/row-actions";
import "@/components/catalog-editor.css";
import { DataTable } from "@/components/data-table";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Plus, Pencil } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State, EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import {
  parseServices,
  formatDuration,
  serviceColors,
  type Service,
} from "./contracts";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";

export default function ServiceList() {
  const { business, canRead } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const draft = useWorkspace((s) => s.incomeDrafts[serviceDraftKey]);
  const setDraft = useWorkspace((s) => s.setIncomeDraft);
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  async function openEditor(service?: Service) {
    if (!canRead || draft?.busy) return;
    if (
      (draft?.dirty || draft?.uncertain) &&
      draft.values.id !== (service?.id || "")
    ) {
      if (draft.uncertain || !(await confirmMessage(t("docLeave"), "discard"))) return;
    }
    if (
      (draft?.dirty || draft?.uncertain) &&
      draft.values.id === (service?.id || "")
    ) {
      setDraft(serviceDraftKey, { values: { ...draft.values, open: "true" } });
      return;
    }
    setDraft(serviceDraftKey, {
      dirty: false,
      message: "",
      values: {
        open: "true",
        id: service?.id || "",
        name: service?.name || "",
        minutes:
          service?.defaultMinutes == null ? "" : String(service.defaultMinutes),
        environment: service
          ? service.workEnvironment || "unspecified"
          : "indoor",
        weather: String(service?.weatherSensitive || false),
        active: String(service?.isActive ?? true),
        color: service?.color || serviceColors[0],
      },
    });
  }
  const filters = useWorkspace((s) => s.serviceFilters);
  const setFilters = useWorkspace((s) => s.setServiceFilters);
  const [search, setSearch] = useState(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const services = useQuery({
    queryKey: [
      "business",
      `${entityId(user)}:${groupId}`,
      "services",
      search,
      filters.status,
      filters.page,
    ],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        groupId,
        q: search.trim(),
        limit: "50",
        skip: String(filters.page * 50),
      });
      if (filters.status !== "all") params.set("active", filters.status);
      return parseServices(
        await api.request(`/services?${params}`, { signal }),
        groupId,
      );
    },
  });
  const columnFilters = useColumnFilters(
    "services",
    services.data?.items ?? [],
    [
      { id: "service", label: t("service"), value: (r) => r.name },
      {
        id: "duration",
        label: t("duration"),
        value: (r) => r.defaultMinutes,
        type: "number",
      },
      {
        id: "environment",
        label: t("environment"),
        value: (r) => r.workEnvironment,
        format: (v) => t(v as "indoor" | "outdoor" | "mixed"),
      },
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
    !services.isError && rows.find((service) => service.id === selectedId);
  const update = (patch: Partial<typeof filters>) => {
    setSelectedId(null);
    setFilters(patch);
  };
  return (
    <TableWorkspaceLayout className="services-workspace">
      <div className="page-heading">
        <div>
          <h1>{t("services")}</h1>
          <p className="services-subtitle">
            {tr(
              "Organiza los servicios y sus valores predeterminados.",
              "Organize services and their defaults.",
            )}
          </p>
        </div>
      </div>
      {draft?.values.open === "true" && (
        <ServiceEditor
          onSaved={(service) => {
            setFilters({ search: service.name, status: "all", page: 0 });
            setSelectedId(service.id);
          }}
        />
      )}
      {draft?.values.open !== "true" && draft?.message && (
        <p role={draft.uncertain ? "alert" : "status"}>{draft.message}</p>
      )}
      {draft?.values.open !== "true" && (draft?.dirty || draft?.uncertain) && (
        <Button
          variant="secondary"
          onClick={() =>
            setDraft(serviceDraftKey, {
              values: { ...draft.values, open: "true" },
            })
          }
        >
          {tr("Continuar edición", "Resume editing")}
        </Button>
      )}
      <CompactPageToolbar
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={t("serviceSearch")}
                placeholder={t("serviceSearch")}
                value={filters.search}
                onChange={(e) => update({ search: e.target.value, page: 0 })}
              />
            </label>
          </>
        }
        filters={
          <>
            <select
              aria-label={t("status")}
              value={filters.status}
              onChange={(e) => update({ status: e.target.value, page: 0 })}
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
              disabled={services.isFetching}
              onClick={() => void services.refetch()}
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
        primary={
          <>
            {canRead && (
              <Button
                onClick={() => openEditor()}
                disabled={!!draft?.busy || !!draft?.uncertain}
              >
                <Plus size={16} />
                {tr("Añadir servicio", "Add service")}
              </Button>
            )}
          </>
        }
        activeFilterCount={
          Number(!!filters.search) +
          Number(filters.status !== "all") +
          Number(columnFilters.active)
        }
        onClear={() => {
          update({ search: "", status: "all", page: 0 });
          columnFilters.clear();
        }}
      />
      <div className={`invoice-body ${selected ? "with-details" : ""}`}>
        <div className="invoice-results">
          <ColumnFilterStatus control={columnFilters} />
          {services.isPending ? (
            <State>{t("loading")}</State>
          ) : services.isError ? (
            <State error>
              {services.error instanceof ApiError &&
              services.error.status === 403
                ? t("denied")
                : t("error")}
              <Button onClick={() => void services.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : columnFilters.source.length === 0 ? (
            <State>
              {t("serviceEmpty")}{" "}
              {canRead && (
                <Button
                  onClick={() => openEditor()}
                  disabled={!!draft?.uncertain}
                >
                  {tr("Añadir servicio", "Add service")}
                </Button>
              )}
            </State>
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {(
                      ["service", "duration", "environment", "status"] as const
                    ).map((key) => (
                      <th key={key} scope="col" className="catalog-heading">
                        <ColumnFilterHeader control={columnFilters} id={key} />
                      </th>
                    ))}
                    <th data-column="actions">
                      <span className="sr-only">
                        {tr("Acciones", "Actions")}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((service) => (
                    <tr
                      key={service.id}
                      data-selected={service.id === selectedId || undefined}
                      onClick={() => setSelectedId(service.id)}
                    >
                      <td>
                        <button
                          className="row-link"
                          onClick={() => setSelectedId(service.id)}
                        >
                          {service.color && (
                            <span
                              className="service-color-dot"
                              style={{ backgroundColor: service.color }}
                              aria-hidden="true"
                            />
                          )}
                          {service.name}
                        </button>
                      </td>
                      <td>{formatDuration(service.defaultMinutes, locale)}</td>
                      <td>
                        {service.workEnvironment
                          ? t(service.workEnvironment)
                          : "—"}
                      </td>
                      <td>
                        <span
                          className="status-badge"
                          data-active={service.isActive}
                        >
                          {t(service.isActive ? "active" : "inactive")}
                        </span>
                      </td>
                      <td
                        data-column="actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActions name={service.name}>
                          {canRead && (
                            <Button
                              role="menuitem"
                              variant="ghost"
                              onClick={() => openEditor(service)}
                            >
                              <Pencil size={16} />
                              {tr("Editar servicio", "Edit service")}
                            </Button>
                          )}
                          <Button
                            role="menuitem"
                            variant="ghost"
                            onClick={() => setSelectedId(service.id)}
                          >
                            {tr("Ver detalles", "View details")}
                          </Button>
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
              {services.isError ? "—" : (services.data?.total ?? "—")}{" "}
              {t("services")} · {t("page")} {filters.page + 1}
            </span>
            <Button
              variant="ghost"
              disabled={filters.page === 0 || services.isFetching}
              onClick={() => update({ page: filters.page - 1 })}
            >
              {t("previous")}
            </Button>
            <Button
              variant="ghost"
              disabled={
                services.isFetching ||
                services.isError ||
                !services.data?.hasMore
              }
              onClick={() => update({ page: filters.page + 1 })}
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
                <dt>{t("duration")}</dt>
                <dd>{formatDuration(selected.defaultMinutes, locale)}</dd>
                <dt>{t("environment")}</dt>
                <dd>
                  {selected.workEnvironment ? t(selected.workEnvironment) : "—"}
                </dd>
                <dt>{t("weatherSensitive")}</dt>
                <dd>
                  {selected.weatherSensitive == null
                    ? "—"
                    : t(selected.weatherSensitive ? "yes" : "no")}
                </dd>
                <dt>{t("status")}</dt>
                <dd>{t(selected.isActive ? "active" : "inactive")}</dd>
              </dl>
              {canRead && (
                <Button onClick={() => openEditor(selected)}>
                  {tr("Editar servicio", "Edit service")}
                </Button>
              )}
            </EditingSurface>
          </aside>
        )}
      </div>
    </TableWorkspaceLayout>
  );
}
