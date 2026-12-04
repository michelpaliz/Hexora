import { confirmMessage } from "@/components/confirmation";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RecurringSeriesPanel } from "./recurring-series-panel";
import { Search, RefreshCw, ExternalLink, Info, Repeat2 } from "lucide-react";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";
import { frequencyLabel } from "@/features/recurrences/recurrence-editor";
import "./recurring-series.css";
import { DataTable } from "@/components/data-table";
import { RowActions } from "@/components/row-actions";
import { useEffect, useState, type ReactNode } from "react";
import ClientCreator from "@/features/clients/client-creator";
import InvoiceSending from "./invoice-sending";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId, invoiceSchema } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { State, ModuleHeader } from "@/components/surfaces";
import { parsePresupuestos } from "@/features/presupuestos/contracts";
import { formatMoney } from "@/features/invoices/summary";
import {
  createClientPayload,
  createServicePayload,
  mailPayload,
  parseSeries,
  scopedRecord,
  statsSchema,
} from "./workflow-contracts";
import type { IncomeHandoff } from "./navigation";

const emptyValues: Record<string, string> = {};
function useWorkflow(id: string) {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const cache = useQueryClient();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const state = useWorkspace((s) => s.incomeDrafts[id]);
  const values = state?.values || emptyValues;
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const patch = (
    p: Parameters<
      ReturnType<typeof useWorkspace.getState>["setIncomeDraft"]
    >[1],
  ) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(id, p);
  };
  const field = (name: string, value: string) =>
    patch({
      values: { ...values, [name]: value },
      dirty: state?.dirty || !["search", "client", "document"].includes(name),
    });
  async function write(
    label: string,
    action: () => Promise<unknown>,
    lock = false,
    successMessage?: () => string,
  ) {
    const current = useWorkspace.getState().incomeDrafts[id];
    if (
      useWorkspace.getState().scope !== scope ||
      !canWriteDocuments ||
      current?.busy ||
      current?.uncertain ||
      !(await confirmMessage(label, "continue"))
    )
      return;
    patch({ busy: true, message: "" });
    try {
      await action();
      patch({
        busy: false,
        dirty: false,
        uncertain: lock,
        message: successMessage ? successMessage() : lock
          ? tr(
              "Solicitud registrada. Comprueba los documentos o el historial antes de repetir. No confirma la entrega de correo.",
              "Request recorded. Check documents or history before repeating. This does not confirm email delivery.",
            )
          : tr("Cambios guardados.", "Changes saved."),
      });
      void cache.invalidateQueries({ queryKey: ["business", scope] });
    } catch (error) {
      const uncertain = !(
        error instanceof ApiError &&
        error.status !== 408 &&
        error.status >= 400 &&
        error.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "Resultado incierto. Comprueba los datos antes de repetir la operación.",
              "Uncertain result. Check the records before repeating this operation.",
            )
          : tr(
              "No se pudo completar. Revisa los datos e inténtalo de nuevo.",
              "Could not complete. Review the data and try again.",
            ),
      });
    }
  }
  return {
    groupId,
    scope,
    state,
    values,
    field,
    patch,
    write,
    canWrite: canWriteDocuments,
    tr,
    t,
    locale,
  };
}
export type W = ReturnType<typeof useWorkflow>;
function Frame({
  w,
  title,
  children,
}: {
  w: W;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="income-workflow">
      <header className="page-heading">
        <h1>{title}</h1>
      </header>
      <p>
        {w.tr(
          "Revisa los datos antes de confirmar cualquier cambio.",
          "Review the data before confirming any change.",
        )}
      </p>
      {w.state?.message && (
        <State error={!!w.state.uncertain}>{w.state.message}</State>
      )}
      <fieldset disabled={!!w.state?.busy || !!w.state?.uncertain}>
        {children}
      </fieldset>
      {w.state?.busy && <State>{w.t("loading")}</State>}
      <p>
        <a href={flutterUrl}>
          {w.tr(
            "Opciones avanzadas en Hexora actual",
            "Advanced options in current Hexora",
          )}{" "}
          ↗
        </a>
      </p>
    </section>
  );
}
function Field({
  w,
  name,
  label,
  type = "text",
  required = false,
}: {
  w: W;
  name: string;
  label: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        required={required}
        value={w.values[name] || ""}
        onChange={(e) => w.field(name, e.target.value)}
      />
    </label>
  );
}
function QueryState({
  pending,
  error,
  retry,
}: {
  pending: boolean;
  error: boolean;
  retry: () => unknown;
}) {
  const { t } = useLocale();
  return pending ? (
    <State>{t("loading")}</State>
  ) : error ? (
    <State error>
      {t("error")}
      <Button onClick={() => void retry()}>{t("retry")}</Button>
    </State>
  ) : null;
}
const clientsSchema = z.array(
  z
    .looseObject({
      _id: z.string().optional(),
      id: z.string().optional(),
      groupId: z.string(),
      name: z.string(),
      entityType: z.string().nullish(),
      propertyKind: z.string().nullish(),
    })
    .refine((c) => !!(c._id || c.id))
    .transform((c) => ({ ...c, id: c._id || c.id! })),
);
function useClients(w: W) {
  const [search, setSearch] = useState(w.values.search || "");
  const [page, setPage] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(w.values.search || "");
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [w.values.search]);
  const query = useQuery({
    queryKey: ["business", w.scope, "workflow-clients", search, page],
    queryFn: async ({ signal }) => {
      const data = clientsSchema.parse(
        await api.request(
          `/clients?${new URLSearchParams({ groupId: w.groupId, q: search, limit: "50", skip: String(page * 50) })}`,
          { signal },
        ),
      );
      if (data.some((c) => c.groupId !== w.groupId))
        throw new Error("Business mismatch");
      return data;
    },
  });
  return { query, page, setPage };
}
function ClientPicker({
  w,
  clients,
}: {
  w: W;
  clients: ReturnType<typeof useClients>;
}) {
  return (
    <>
      <Field
        w={w}
        name="search"
        label={w.tr("Buscar cliente", "Search clients")}
      />
      <QueryState
        pending={clients.query.isPending}
        error={clients.query.isError}
        retry={clients.query.refetch}
      />
      <label>
        {w.t("client")}
        <select
          value={w.values.client || ""}
          onChange={(e) => w.field("client", e.target.value)}
        >
          <option value="">{w.t("select")}</option>
          {clients.query.data?.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <Button
          variant="ghost"
          disabled={!clients.page}
          onClick={() => clients.setPage((p) => p - 1)}
        >
          {w.t("previous")}
        </Button>
        <Button
          variant="ghost"
          disabled={clients.query.data?.length !== 50}
          onClick={() => clients.setPage((p) => p + 1)}
        >
          {w.t("next")}
        </Button>
      </div>
    </>
  );
}
function ClientsWorkflow({
  mode,
}: {
  mode: "organizeClients" | "incomeAnalysis";
}) {
  const w = useWorkflow(mode),
    clients = useClients(w);
  const selected = clients.query.data?.find((c) => c.id === w.values.client);
  const stats = useQuery({
    queryKey: ["business", w.scope, "income-stats", selected?.id],
    enabled: mode === "incomeAnalysis" && !!selected,
    queryFn: async ({ signal }) => {
      const result = statsSchema.parse(
        await api.request(
          `/clients/${encodeURIComponent(selected!.id)}/invoice-stats?months=12`,
          { signal },
        ),
      );
      if (result.clientId !== selected!.id) throw new Error("Client mismatch");
      return result;
    },
  });
  return (
    <Frame w={w} title={w.t(mode)}>
      <ClientPicker w={w} clients={clients} />
      {mode === "organizeClients"
        ? selected && (
            <form
              className="workflow-form"
              onSubmit={(e) => {
                e.preventDefault();
                const category = (w.values.category || "").trim();
                if (!category) return;
                const property =
                  w.values.classification === "propertyKind"
                    ? "propertyKind"
                    : "entityType";
                void w.write(
                  w.tr(
                    `Asignar «${category}» a ${selected.name} sin cambiar las demás clasificaciones?`,
                    `Assign “${category}” to ${selected.name}, preserving other classifications?`,
                  ),
                  async () => {
                    await api.request(
                      `/groups/${encodeURIComponent(w.groupId)}/client-classification-options`,
                      { method: "POST", body: { [property]: category } },
                    );
                    scopedRecord(
                      await api.request(
                        `/clients/${encodeURIComponent(selected.id)}`,
                        { method: "PATCH", body: { [property]: category } },
                      ),
                      w.groupId,
                    );
                  },
                );
              }}
            >
              <p>
                {w.tr("Tipo de entidad", "Entity type")}:{" "}
                {selected.entityType || "—"} ·{" "}
                {w.tr("Tipo de propiedad", "Property kind")}:{" "}
                {selected.propertyKind || "—"}
              </p>
              <label>
                {w.tr("Clasificación", "Classification")}
                <select
                  value={w.values.classification || "entityType"}
                  onChange={(e) => w.field("classification", e.target.value)}
                >
                  <option value="entityType">
                    {w.tr("Entidad", "Entity")}
                  </option>
                  <option value="propertyKind">
                    {w.tr("Propiedad", "Property")}
                  </option>
                </select>
              </label>
              <Field
                w={w}
                name="category"
                label={w.tr("Categoría", "Category")}
                required
              />
              {w.canWrite && (
                <Button type="submit">
                  {w.tr("Revisar y asignar", "Review and assign")}
                </Button>
              )}
            </form>
          )
        : selected && (
            <>
              <h2>
                {selected.name} · {w.tr("Últimos 12 meses", "Last 12 months")}
              </h2>
              <p>
                {w.tr(
                  "Importes de facturas emitidas, no cobros. Datos calculados por el servidor para este cliente.",
                  "Issued invoice amounts, not cash collected. Server-calculated data for this client.",
                )}
              </p>
              <QueryState
                pending={stats.isPending}
                error={stats.isError}
                retry={stats.refetch}
              />
              {stats.data && (
                <div className="table-scroll">
                  <DataTable>
                    <thead>
                      <tr>
                        <th>{w.tr("Mes", "Month")}</th>
                        <th>{w.tr("Emitidas", "Issued")}</th>
                        <th data-numeric>
                          {w.tr("Importe emitido", "Issued amount")}
                        </th>
                        <th>{w.tr("Borradores", "Drafts")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.data.months.map((m) => (
                        <tr key={m.month}>
                          <td>{m.month}</td>
                          <td>{m.issuedCount}</td>
                          <td data-numeric>
                            {new Intl.NumberFormat(w.locale, {
                              maximumFractionDigits: 2,
                            }).format(m.issuedTotal)}
                          </td>
                          <td>{m.draftCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </DataTable>
                </div>
              )}
            </>
          )}
    </Frame>
  );
}
function CreateClientService() {
  const w = useWorkflow("createClientService"),
    service = w.values.kind === "service";
  const picker = (
    <label className="create-kind-picker">
      {/* The selected value already names the form; keep an accessible name. */}
      <span className="sr-only">{w.tr("Crear", "Create")}</span>
      <select
        disabled={!!w.state?.busy || !!w.state?.uncertain}
        value={service ? "service" : "client"}
        onChange={async (e) => {
          if (w.state?.dirty && !(await confirmMessage(w.t("docLeave"), "discard"))) return;
          w.patch({
            values: { kind: e.target.value },
            file: undefined,
            dirty: false,
            message: "",
          });
        }}
      >
        <option value="client">{w.t("client")}</option>
        <option value="service">{w.tr("Servicio", "Service")}</option>
      </select>
    </label>
  );
  if (!service) return <ClientCreator w={w} picker={picker} />;
  return (
    <Frame w={w} title={w.t("createClientService")}>
      <form
        className="workflow-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!w.canWrite) return;
          let payload: unknown;
          try {
            payload = service
              ? createServicePayload(w.groupId, w.values)
              : createClientPayload(w.groupId, {
                  email: "",
                  phone: "",
                  ...w.values,
                });
          } catch {
            w.patch({
              message: w.tr(
                "Revisa los campos obligatorios.",
                "Check the required fields.",
              ),
            });
            return;
          }
          void w.write(
            w.tr(
              `Crear ${w.values.name} en este negocio?`,
              `Create ${w.values.name} in this business?`,
            ),
            async () => {
              scopedRecord(
                await api.request(service ? "/services" : "/clients", {
                  method: "POST",
                  body: payload,
                }),
                w.groupId,
              );
              w.patch({ values: {} });
            },
          );
        }}
      >
        {picker}
        <Field w={w} name="name" label={w.tr("Nombre", "Name")} required />
        {service ? (
          <Field
            w={w}
            name="minutes"
            type="number"
            label={w.tr("Duración en minutos", "Duration in minutes")}
            required
          />
        ) : (
          <>
            <Field w={w} name="email" type="email" label="Email" />
            <Field
              w={w}
              name="phone"
              type="tel"
              label={w.tr("Teléfono", "Phone")}
            />
          </>
        )}
        <p>
          {w.tr(
            "Alta básica. Completa los datos fiscales, contratos y tarifas avanzadas en la ficha del cliente o servicio.",
            "Basic registration. Complete tax details, contracts and advanced rates in the client or service record.",
          )}
        </p>
        {w.canWrite ? (
          <Button type="submit">
            {w.tr("Revisar y crear", "Review and create")}
          </Button>
        ) : (
          <State>{w.t("denied")}</State>
        )}
      </form>
    </Frame>
  );
}
function Recurring({ receipt }: { receipt: boolean }) {
  const w = useWorkflow(receipt ? "recurringReceipts" : "recurringInvoices");
  const path = receipt ? "/recurring-receipts" : "/recurring-invoices";
  const query = useQuery({
    queryKey: ["business", w.scope, path],
    queryFn: async ({ signal }) =>
      parseSeries(
        await api.request(`${path}?groupId=${encodeURIComponent(w.groupId)}`, {
          signal,
        }),
        w.groupId,
      ),
  });
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const selectedSeries = query.data?.find((row) => row.id === selectedId);
  const statusLabel = (value: string) =>
    ({
      active: w.tr("Activa", "Active"),
      paused: w.tr("Pausada", "Paused"),
      canceled: w.tr("Cancelada", "Canceled"),
      cancelled: w.tr("Cancelada", "Canceled"),
      completed: w.tr("Completada", "Completed"),
    })[value] || value;
  const clientName = (row: ReturnType<typeof parseSeries>[number]) =>
    typeof row.clientId === "object" ? row.clientId?.name || "" : "";
  const dateLabel = (value: string | null | undefined) => {
    if (!value || !Number.isFinite(Date.parse(value))) return "—";
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    return new Intl.DateTimeFormat(w.locale, {
      dateStyle: "medium",
      ...(!dateOnly ? { timeStyle: "short" as const } : {}),
    }).format(new Date(dateOnly ? `${value}T12:00:00` : value));
  };
  const search = (w.values.search || "").trim().toLocaleLowerCase();
  const source = (query.data || []).filter((r) =>
    `${r.name || ""} ${clientName(r)} ${r.id}`
      .toLocaleLowerCase()
      .includes(search),
  );
  const columns = useColumnFilters(
    receipt ? "recurring-receipts" : "recurring-invoices",
    source,
    [
      {
        id: "name",
        label: w.tr("Serie", "Series"),
        value: (r) => r.name || r.id,
      },
      {
        id: "status",
        label: w.tr("Estado", "Status"),
        value: (r) => r.status,
        format: (v) => statusLabel(String(v)),
      },
      {
        id: "frequency",
        label: w.tr("Frecuencia", "Frequency"),
        value: (r) => r.frequency,
        format: (v) => frequencyLabel(String(v || "—"), w.locale === "es"),
      },
      {
        id: "next",
        label: w.tr("Próxima ejecución", "Next run"),
        type: "date",
        value: (r) => r.nextRunAt,
        format: (v) => dateLabel(v == null ? null : String(v)),
      },
    ],
    () => setPage(0),
  );
  const rows = columns.rows;
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / 25) - 1),
  );
  const locked = !!w.state?.busy || !!w.state?.uncertain;
  const actions = (r: ReturnType<typeof parseSeries>[number], menu = false) =>
    w.canWrite && ["active", "paused"].includes(r.status) ? (
      <>
        {" "}
        <Button
          role={menu ? "menuitem" : undefined}
          disabled={!!w.state?.busy || !!w.state?.uncertain}
          onClick={() =>
            void w.write(
              w.tr(
                "¿Cambiar el estado de esta serie?",
                "Change this series status?",
              ),
              async () => {
                await api.request(`${path}/${encodeURIComponent(r.id)}`, {
                  method: "PUT",
                  body: { status: r.status === "active" ? "paused" : "active" },
                });
              },
            )
          }
        >
          {r.status === "active"
            ? w.tr("Pausar", "Pause")
            : w.tr("Reanudar", "Resume")}
        </Button>
        <div role="separator" />
        <Button
          role={menu ? "menuitem" : undefined}
          data-destructive
          disabled={!!w.state?.busy || !!w.state?.uncertain}
          variant="ghost"
          onClick={() =>
            void w.write(
              w.tr(
                "¿Cancelar las futuras emisiones? Los documentos emitidos se conservarán.",
                "Cancel future occurrences? Issued documents will be preserved.",
              ),
              () =>
                api.request(`${path}/${encodeURIComponent(r.id)}/cancel`, {
                  method: "POST",
                }),
            )
          }
        >
          {w.tr("Cancelar serie", "Cancel series")}
        </Button>
      </>
    ) : null;
  return (
    <TableWorkspaceLayout className="income-workflow recurring-series-page">
      <ModuleHeader
        title={w.t(receipt ? "recurringReceipts" : "recurringInvoices")}
      />
      <p className="recurring-series-intro">
        {w.tr(
          "Consulta las próximas ejecuciones y gestiona el estado de tus series.",
          "Review upcoming runs and manage your recurring series.",
        )}
      </p>
      {w.state?.message && (
        <State error={!!w.state.uncertain}>{w.state.message}</State>
      )}
      <fieldset className="table-workspace-guard" disabled={locked}>
        <div className="table-workspace-body">
        <CompactPageToolbar
          search={
            <>
              <label className="search">
                <Search size={18} aria-hidden="true" />
                <input
                  aria-label={w.tr(
                    "Buscar serie o cliente",
                    "Search series or client",
                  )}
                  placeholder={w.tr(
                    "Buscar serie o cliente…",
                    "Search series or client…",
                  )}
                  value={w.values.search || ""}
                  onChange={(e) => {
                    w.field("search", e.target.value);
                    setPage(0);
                  }}
                />
              </label>
            </>
          }
          actions={
            <>
              <span className="recurring-series-count">
                {query.isSuccess
                  ? `${rows.length} ${w.tr("series", "series")}`
                  : "—"}
              </span>
              <Button
                size="icon"
                aria-label={w.t("refresh")}
                title={w.t("refresh")}
                variant="ghost"
                disabled={query.isFetching || locked}
                onClick={() => void query.refetch()}
              >
                <RefreshCw size={16} aria-hidden="true" />
              </Button>
            </>
          }
        />
        <details className="recurring-mobile-filters">
          <summary>
            {w.tr("Filtrar y ordenar", "Filter and sort")}
            {columns.active ? " •" : ""}
          </summary>
          <div>
            {["name", "status", "frequency", "next"].map((id) => (
              <ColumnFilterHeader key={id} control={columns} id={id} />
            ))}
          </div>
        </details>
        <ColumnFilterStatus control={columns} />
        <QueryState
          pending={query.isPending}
          error={query.isError}
          retry={query.refetch}
        />
        {query.isSuccess &&
          (!rows.length ? (
            <div className="recurring-series-empty">
              <Repeat2 size={28} aria-hidden="true" />
              <h2>
                {query.data.length
                  ? w.tr("No hay coincidencias", "No matching series")
                  : w.tr(
                      "Aún no hay series recurrentes",
                      "No recurring series yet",
                    )}
              </h2>
              <p>
                {query.data.length
                  ? w.tr(
                      "Prueba otro nombre o restablece los filtros.",
                      "Try another name or reset the filters.",
                    )
                  : w.tr(
                      "Crea tu primera serie desde Hexora actual.",
                      "Create your first series in current Hexora.",
                    )}
              </p>
              {(search || columns.active) && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    w.field("search", "");
                    columns.clear();
                    setPage(0);
                  }}
                >
                  {w.tr("Restablecer filtros", "Reset filters")}
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <DataTable data-layout="cards">
                  <thead>
                    <tr>
                      {["name", "status", "frequency", "next"].map((id) => (
                        <th key={id}>
                          <ColumnFilterHeader control={columns} id={id} />
                        </th>
                      ))}
                      <th data-column="actions">
                        <span className="sr-only">
                          {w.tr("Acciones", "Actions")}
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .slice(currentPage * 25, currentPage * 25 + 25)
                      .map((r) => (
                        <tr
                          key={r.id}
                          data-selected={selectedId === r.id || undefined}
                        >
                          <td data-multiline>
                            <button
                              className="recurring-series-open"
                              aria-haspopup="dialog"
                              onClick={() => setSelectedId(r.id)}
                            >
                              {r.name || r.id}
                            </button>
                            {clientName(r) && (
                              <small className="recurring-series-client">
                                {clientName(r)}
                              </small>
                            )}
                          </td>
                          <td data-label={w.tr("Estado", "Status")}>
                            <span
                              className="status-badge recurring-series-status"
                              data-status={r.status}
                            >
                              {statusLabel(r.status)}
                            </span>
                          </td>
                          <td data-label={w.tr("Frecuencia", "Frequency")}>
                            {frequencyLabel(
                              r.frequency || "—",
                              w.locale === "es",
                            )}
                          </td>
                          <td
                            data-label={w.tr("Próxima ejecución", "Next run")}
                          >
                            {r.nextRunAt &&
                            Number.isFinite(Date.parse(r.nextRunAt)) ? (
                              <time dateTime={r.nextRunAt}>
                                {dateLabel(r.nextRunAt)}
                              </time>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td data-column="actions">
                            {w.canWrite &&
                              ["active", "paused"].includes(r.status) && (
                                <RowActions name={r.name || r.id}>
                                  {actions(r, true)}
                                </RowActions>
                              )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </DataTable>
              </div>
              <div className="pagination recurring-series-pagination">
                <span>
                  {currentPage * 25 + 1}–
                  {Math.min((currentPage + 1) * 25, rows.length)}{" "}
                  {w.tr("de", "of")} {rows.length}
                </span>
                <div>
                  <Button
                    variant="ghost"
                    disabled={!currentPage}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    {w.t("previous")}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={(currentPage + 1) * 25 >= rows.length}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    {w.t("next")}
                  </Button>
                </div>
              </div>
            </>
          ))}
              </div>
      </fieldset>
      <aside className="recurring-series-note">
        <Info size={18} aria-hidden="true" />
        <div>
          <p>
            {w.tr(
              "Crear series y editar reglas o conceptos sigue en Hexora actual. Los documentos emitidos se conservan.",
              "Create series and edit schedules or lines in current Hexora. Issued documents are preserved.",
            )}
          </p>
          <a href={flutterUrl}>
            {w.tr("Gestionar en Hexora actual", "Manage in current Hexora")}{" "}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
          <small>
            {w.tr(
              "Horarios en tu zona local",
              "Times shown in your local zone",
            )}
            : {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </small>
        </div>
      </aside>
      {w.state?.busy && <State>{w.t("loading")}</State>}
      {selectedSeries && (
        <RecurringSeriesPanel
          name={selectedSeries.name || selectedSeries.id}
          client={clientName(selectedSeries)}
          status={statusLabel(selectedSeries.status)}
          frequency={frequencyLabel(
            selectedSeries.frequency || "—",
            w.locale === "es",
          )}
          nextRun={dateLabel(selectedSeries.nextRunAt)}
          onClose={() => setSelectedId("")}
        >
          <div className="recurring-panel-actions">
            {actions(selectedSeries)}
          </div>
          {w.state?.message && (
            <State error={!!w.state.uncertain}>{w.state.message}</State>
          )}
          {w.state?.busy && <State>{w.t("loading")}</State>}
          <p className="recurring-panel-note">
            {w.tr(
              "Crear series y editar reglas o conceptos sigue en Hexora actual. Los documentos emitidos se conservan.",
              "Create series and edit schedules or lines in current Hexora. Issued documents are preserved.",
            )}
          </p>
          <a href={flutterUrl}>
            {w.tr("Gestionar en Hexora actual", "Manage in current Hexora")}{" "}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </RecurringSeriesPanel>
      )}
    </TableWorkspaceLayout>
  );
}

function DocumentWorkflow({
  convert,
  canSend,
}: {
  convert: boolean;
  canSend: boolean;
}) {
  const w = useWorkflow(convert ? "convertQuotation" : "invoiceSends");
  const { business, canRead } = useBusiness();
  const query = useQuery({
    enabled: canRead,
    queryKey: ["business", w.scope, "income-workflow-documents", convert],
    queryFn: async ({ signal }) => {
      const data = await api.request(
        `/${convert ? "presupuestos" : "invoices"}/group/${encodeURIComponent(w.groupId)}`,
        { signal },
      );
      if (convert)
        return parsePresupuestos(data, w.groupId)
          .filter((r) => r.kind === "structured")
          .map((r) => ({
            id: r.id,
            name: r.presupuestoNumber || r.id,
            client: r.clientName,
            status: r.status,
            total: r.totals?.total ?? null,
            currency: r.currency,
          }));
      const rows = z.array(invoiceSchema).parse(data);
      if (rows.some((r) => r.groupId !== w.groupId))
        throw new Error("Business mismatch");
      return rows.map((r) => ({
        id: r.id,
        name: r.invoiceNumber || r.id,
        client: r.clientName,
        status: r.status,
        total: r.total,
        currency: r.currency,
      }));
    },
  });
  const selected = query.data?.find((r) => r.id === w.values.document);
  const blocked = query.isError || query.isPending || !canRead;
  const account = useQuery({
    queryKey: ["business", w.scope, "sending-account"],
    enabled: !convert && w.canWrite && canSend,
    queryFn: async ({ signal }) =>
      z
        .object({ configured: z.boolean(), emailAddress: z.string().nullish() })
        .parse(
          await api.request(
            `/mail/account?groupId=${encodeURIComponent(w.groupId)}`,
            { signal },
          ),
        ),
  });
  const rows = (query.data || [])
    .filter(
      (r) =>
        r.status === "issued" &&
        `${r.name} ${r.client}`
          .toLowerCase()
          .includes((w.values.search || "").toLowerCase()),
    )
    .slice(0, 100);
  return (
    <Frame w={w} title={w.t(convert ? "convertQuotation" : "invoiceSends")}>
      <Field
        w={w}
        name="search"
        label={w.tr(
          "Buscar documento (máximo 100 resultados)",
          "Search documents (up to 100 results)",
        )}
      />
      <QueryState
        pending={query.isPending}
        error={query.isError}
        retry={query.refetch}
      />
      <label>
        {w.tr("Documento emitido", "Issued document")}
        <select
          disabled={blocked}
          value={w.values.document || ""}
          onChange={(e) => w.field("document", e.target.value)}
        >
          <option value="">{w.t("select")}</option>
          {selected && !rows.some((r) => r.id === selected.id) && (
            <option value={selected.id}>{selected.name} · {selected.client}</option>
          )}
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.client}
            </option>
          ))}
        </select>
      </label>
      {convert && !blocked && rows.length === 0 && (
        <State>{w.tr("No hay presupuestos emitidos que coincidan con la búsqueda.", "No issued quotations match your search.")}</State>
      )}
      {!convert &&
        (canSend ? (
          <>
            <QueryState
              pending={account.isPending}
              error={account.isError}
              retry={account.refetch}
            />
            <p>
              {account.data?.emailAddress ||
                w.tr(
                  "Configura el correo del negocio.",
                  "Configure business email.",
                )}
            </p>
          </>
        ) : (
          <State>{w.t("mailDenied")}</State>
        ))}
      {selected && (
        <form
          className="workflow-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              blocked || !w.canWrite ||
              selected.status !== "issued" ||
              (!convert &&
                (!canSend ||
                  !account.data?.configured ||
                  !z.email().safeParse(account.data.emailAddress).success))
            )
              return;
            let payload: unknown;
            try {
              if (!convert)
                payload = mailPayload(
                  w.groupId,
                  selected.id,
                  w.values,
                  w.locale,
                );
            } catch {
              w.patch({
                message: w.tr(
                  "Revisa destinatario, asunto y mensaje.",
                  "Check recipient, subject and message.",
                ),
              });
              return;
            }
            let conversionMessage = "";
            void w.write(
              convert
                ? w.tr(
                    `¿Crear una factura en borrador desde ${selected.name} para ${business.name}? Si ya existe un borrador, se recuperará. No se enviará correo.`,
                    `Create a draft invoice from ${selected.name} for ${business.name}? An existing draft will be reused. No email will be sent.`,
                  )
                : w.tr(
                    `Enviar ${selected.name} a ${w.values.to} con PDF y pie predeterminado?`,
                    `Send ${selected.name} to ${w.values.to} with PDF and default footer?`,
                  ),
              async () => {
                // Recheck identity/business immediately before a document-changing request.
                const current = scopedRecord(
                  await api.request(
                    `/${convert ? "presupuestos" : "invoices"}/${encodeURIComponent(selected.id)}`,
                  ),
                  w.groupId,
                );
                if (
                  convert &&
                  parsePresupuestos([current], w.groupId)[0].kind !==
                    "structured"
                )
                  throw new ApiError(409, "Document type changed");
                if (current.id !== selected.id || current.status !== "issued")
                  throw new ApiError(409, "Document changed");
                if (useWorkspace.getState().scope !== w.scope)
                  throw new ApiError(409, "Business changed");
                const result = await api.request(
                  convert
                    ? `/presupuestos/${encodeURIComponent(selected.id)}/convert-to-invoice`
                    : "/mail/send",
                  { method: "POST", ...(convert ? {} : { body: payload }) },
                );
                if (convert) {
                  const response = z.object({
                    ok: z.literal(true), presupuestoId: z.string(), invoiceId: z.string(),
                    existingDraft: z.boolean().optional(), invoice: z.unknown(),
                  }).parse(result);
                  const invoice = scopedRecord(response.invoice, w.groupId);
                  if (response.presupuestoId !== selected.id || invoice.id !== response.invoiceId || invoice.status !== "draft")
                    throw new Error("Conversion response mismatch");
                  conversionMessage = response.existingDraft
                    ? w.tr("Se ha recuperado la factura en borrador existente. Puedes revisarla en Facturas → Borradores.", "Existing draft invoice recovered. Review it in Invoices → Drafts.")
                    : w.tr("Factura en borrador creada. Puedes revisarla en Facturas → Borradores. No se ha enviado correo.", "Draft invoice created. Review it in Invoices → Drafts. No email was sent.");
                  w.patch({ values: { ...w.values, document: "" } });
                }
              },
              !convert,
              convert ? () => conversionMessage : undefined,
            );
          }}
        >
          <p>
            {selected.name} · {selected.client} · {w.t("total")}:{" "}
            {formatMoney(selected.total, selected.currency, w.locale)}
          </p>
          {convert ? (
            <p>
              {w.tr(
                "La conversión usa los importes y reglas del servidor. No se envía correo.",
                "Conversion uses server amounts and rules. No email is sent.",
              )}
            </p>
          ) : (
            <>
              <Field
                w={w}
                name="to"
                label={w.tr("Destinatario", "Recipient")}
                type="email"
                required
              />
              <Field
                w={w}
                name="subject"
                label={w.tr("Asunto", "Subject")}
                required
              />
              <label>
                {w.tr("Mensaje", "Message")}
                <textarea
                  required
                  value={w.values.body || ""}
                  onChange={(e) => w.field("body", e.target.value)}
                />
              </label>
              <p>
                {w.tr(
                  "Se adjunta el PDF. Revisa el destinatario. Enviado no significa entregado.",
                  "PDF will be attached. Check the recipient. Sent does not mean delivered.",
                )}
              </p>
            </>
          )}
          {w.canWrite && (
            <Button
              type="submit"
              disabled={
                blocked || selected.status !== "issued" || (!convert &&
                (!canSend ||
                  !account.data?.configured ||
                  !z.email().safeParse(account.data.emailAddress).success))
              }
            >
              {w.tr("Revisar y confirmar", "Review and confirm")}
            </Button>
          )}
        </form>
      )}
    </Frame>
  );
}
export default function IncomeWorkflows({
  destination,
  canSend,
}: {
  destination: IncomeHandoff;
  canSend: boolean;
}) {
  if (destination === "invoiceSends")
    return <InvoiceSending canSend={canSend} />;
  if (destination === "organizeClients" || destination === "incomeAnalysis")
    return <ClientsWorkflow key={destination} mode={destination} />;
  if (destination === "createClientService") return <CreateClientService />;
  if (
    destination === "recurringInvoices" ||
    destination === "recurringReceipts"
  )
    return (
      <Recurring
        key={destination}
        receipt={destination === "recurringReceipts"}
      />
    );
  return (
    <DocumentWorkflow
      key={destination}
      convert={destination === "convertQuotation"}
      canSend={canSend}
    />
  );
}
