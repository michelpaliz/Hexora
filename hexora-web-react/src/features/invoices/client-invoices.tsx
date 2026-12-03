import { confirmMessage } from "@/components/confirmation";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import {
  RefreshCw as ToolbarRefreshIcon,
  Plus as ToolbarPlusIcon,
} from "lucide-react";
import { DataTable } from "@/components/data-table";
import "./client-invoices.css";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { api } from "@/services/api";
import { entityId, invoiceSchema } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { parseClients } from "@/features/clients/contracts";
import { DocumentDetail } from "@/features/income/document-detail";
import {
  documentId,
  documentNumber,
  documentRoutes,
  newForm,
  type DocumentKind,
} from "@/features/income/document-contracts";
import { statsSchema } from "@/features/income/workflow-contracts";
import { Button } from "@/components/ui/button";
import { State, Toolbar } from "@/components/surfaces";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";
import { formatMoney } from "./summary";
import { invoiceLinkState } from "./presentation";
import { clientDocuments } from "./client-invoice-contracts";
import { ClientContracts } from "./client-contracts";
const tabs = ["invoice", "receipt", "quotation", "contracts", "stats"] as const;
export default function ClientInvoices() {
  const { business, canWriteDocuments } = useBusiness(),
    { user } = useSession(),
    { t, locale } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`,
    navigate = useNavigate(),
    cache = useQueryClient();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const values =
    useWorkspace((s) => s.incomeDrafts.invoiceClients?.values) || {};
  const patch = (next: Record<string, string>) =>
    useWorkspace.getState().setIncomeDraft("invoiceClients", {
      values: {
        ...useWorkspace.getState().incomeDrafts.invoiceClients?.values,
        ...next,
      },
    });
  const [search, setSearch] = useState(values.search || "");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(values.search || ""), 200);
    return () => clearTimeout(timer);
  }, [values.search]);
  const page = Number(values.page || 0),
    selected = values.client || "",
    tab = tabs.find((v) => v === values.tab) || "invoice";
  const clients = useQuery({
    queryKey: [
      "business",
      scope,
      "invoice-clients",
      search,
      values.active,
      values.missing,
      values.entity,
      values.property,
      page,
    ],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        groupId,
        q: search,
        limit: "51",
        skip: String(page * 50),
        includeCurrentMonthInvoiceFlag: "true",
      });
      if (values.active !== "all") params.set("active", "true");
      if (values.missing === "true")
        params.set("missingCurrentMonthInvoice", "true");
      if (values.entity) params.set("entityType", values.entity);
      if (values.property) params.set("propertyKind", values.property);
      return parseClients(
        await api.request(`/clients?${params}`, { signal }),
        groupId,
      );
    },
  });
  const client = useQuery({
    queryKey: ["business", scope, "invoice-client", selected],
    enabled: !!selected,
    queryFn: async ({ signal }) => {
      const records = parseClients(
        [
          await api.request(`/clients/${encodeURIComponent(selected)}`, {
            signal,
          }),
        ],
        groupId,
      );
      if (records[0].id !== selected) throw new Error("Client mismatch");
      return records[0];
    },
  });
  async function create(kind: DocumentKind) {
    const workspace = useWorkspace.getState(),
      old = workspace.documentEditors[kind];
    if (
      old?.busy ||
      ((old?.dirty || old?.uncertain) && !(await confirmMessage(t("docLeave"), "discard")))
    )
      return;
    workspace.setDocumentEditor(kind, {
      form: { ...newForm(kind), clientId: selected },
      lineMode: kind === "invoice" ? "ai" : "manual",
      dirty: true,
    });
    void navigate(`/${documentRoutes[kind].editor}`);
  }
  const labels = {
    invoice: t("invoices"),
    receipt: t("receipts"),
    quotation: t("presupuestos"),
    contracts: tr("Contratos", "Contracts"),
    stats: tr("Estadísticas", "Statistics"),
  };
  return (
    <section className="workspace-fill client-invoice-workspace">
      <header className="page-heading">
        <div>
          <h1>{t("invoiceClients")}</h1>
        </div>
      </header>
      <CompactPageToolbar
        activeFilterCount={
          Number(!!values.search) +
          Number(values.active !== "all") +
          Number(values.missing === "true") +
          Number(!!values.entity) +
          Number(!!values.property)
        }
        search={
          <>
            <label className="search">
              <span className="sr-only">{t("clientSearch")}</span>
              <input
                placeholder={t("clientSearch")}
                value={values.search || ""}
                onChange={(e) => patch({ search: e.target.value, page: "0" })}
              />
            </label>
          </>
        }
        filters={
          <>
            <label>
              <input
                type="checkbox"
                checked={values.active !== "all"}
                onChange={(e) =>
                  patch({
                    active: e.target.checked ? "true" : "all",
                    page: "0",
                  })
                }
              />
              {tr("Ocultar inactivos", "Hide inactive")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={values.missing === "true"}
                onChange={(e) =>
                  patch({ missing: String(e.target.checked), page: "0" })
                }
              />
              {tr("Sin factura este mes", "No invoice this month")}
            </label>
            <details>
              <summary>{tr("Clasificación", "Classification")}</summary>
              <label>
                {tr("Tipo de entidad", "Entity type")}
                <input
                  value={values.entity || ""}
                  onChange={(e) => patch({ entity: e.target.value, page: "0" })}
                />
              </label>
              <label>
                {tr("Tipo de propiedad", "Property kind")}
                <input
                  value={values.property || ""}
                  onChange={(e) =>
                    patch({ property: e.target.value, page: "0" })
                  }
                />
              </label>
            </details>
          </>
        }
        actions={
          <>
            <Button
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              variant="secondary"
              onClick={() =>
                void cache.invalidateQueries({ queryKey: ["business", scope] })
              }
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
        primary={
          <>
            {canWriteDocuments && (
              <Button onClick={() => void navigate("/createClientService")}>
                <ToolbarPlusIcon size={17} aria-hidden="true" />
                {tr("Añadir cliente", "Add client")}
              </Button>
            )}
          </>
        }
      />
      <div className="client-invoice-layout">
        <aside aria-label={t("clients")}>
          {clients.isPending ? (
            <State>{t("loading")}</State>
          ) : clients.isError ? (
            <State error>
              {t("error")}
              <Button onClick={() => void clients.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : (
            <>
              <div className="client-invoice-picker">
                {clients.data.slice(0, 50).map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={selected === c.id}
                    onClick={() =>
                      patch({ client: c.id, document: "", docPage: "0" })
                    }
                  >
                    <strong>{c.name}</strong>
                    <small>
                      {c.billing?.legalName ||
                        c.contact?.email ||
                        c.billing?.taxId ||
                        "—"}
                    </small>
                  </button>
                ))}
                {!clients.data.length && <State>{t("empty")}</State>}
              </div>
              <div className="pagination">
                <Button
                  variant="ghost"
                  disabled={!page}
                  onClick={() => patch({ page: String(page - 1) })}
                >
                  {t("previous")}
                </Button>
                <span>
                  {t("page")} {page + 1}
                </span>
                <Button
                  variant="ghost"
                  disabled={clients.data.length <= 50}
                  onClick={() => patch({ page: String(page + 1) })}
                >
                  {t("next")}
                </Button>
              </div>
            </>
          )}
        </aside>
        <div className="client-invoice-content">
          {!selected ? (
            <State>
              {tr(
                "Selecciona un cliente para ver sus documentos.",
                "Select a client to view their documents.",
              )}
            </State>
          ) : client.isPending ? (
            <State>{t("loading")}</State>
          ) : client.isError ? (
            <State error>
              {t("error")}
              <Button onClick={() => void client.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : (
            <>
              <header className="client-invoice-identity">
                <div className="client-invoice-summary">
                  <h2>{client.data.name}</h2>
                  <p>
                    {[
                      client.data.billing?.legalName,
                      client.data.billing?.taxId,
                      client.data.contact?.email,
                      client.data.contact?.phone,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                  <p>
                    {[
                      client.data.billing?.addressStreet,
                      client.data.billing?.addressCity,
                      client.data.billing?.addressPostalCode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                {canWriteDocuments && (
                  <div className="actions">
                    <Button onClick={() => create("invoice")}>
                      {t("createInvoice")}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => create("receipt")}
                    >
                      {t("createReceipt")}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        const old =
                          useWorkspace.getState().incomeDrafts.organizeClients;
                        if (
                          old?.busy ||
                          ((old?.dirty || old?.uncertain) &&
                            !(await confirmMessage(t("docLeave"), "discard")))
                        )
                          return;
                        useWorkspace
                          .getState()
                          .setIncomeDraft("organizeClients", {
                            values: {
                              search: client.data.name,
                              client: selected,
                            },
                            dirty: false,
                          });
                        void navigate("/organizeClients");
                      }}
                    >
                      {tr("Organizar cliente", "Organize client")}
                    </Button>
                  </div>
                )}
              </header>
              <div
                className="section-tabs"
                role="group"
                aria-label={tr("Documentos del cliente", "Client documents")}
              >
                {tabs.map((key) => (
                  <button
                    key={key}
                    aria-pressed={key === tab}
                    onClick={() =>
                      patch({ tab: key, document: "", docPage: "0" })
                    }
                  >
                    {labels[key]}
                  </button>
                ))}
              </div>
              {tab === "stats" ? (
                <ClientStats key={selected} clientId={selected} scope={scope} />
              ) : tab === "contracts" ? (
                <ClientContracts
                  key={selected}
                  clientId={selected}
                  groupId={groupId}
                  scope={scope}
                />
              ) : (
                <ClientDocumentList
                  key={`${selected}:${tab}`}
                  kind={tab}
                  clientId={selected}
                  groupId={groupId}
                  scope={scope}
                  values={values}
                  patch={patch}
                />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
function ClientStats({ clientId, scope }: { clientId: string; scope: string }) {
  const { t, locale } = useLocale(),
    tr = (es: string, en: string) => (locale === "es" ? es : en);
  const query = useQuery({
    queryKey: ["business", scope, "income-stats", clientId],
    queryFn: async ({ signal }) => {
      const data = statsSchema.parse(
        await api.request(
          `/clients/${encodeURIComponent(clientId)}/invoice-stats?months=12`,
          { signal },
        ),
      );
      if (data.clientId !== clientId) throw new Error("Client mismatch");
      return data;
    },
  });
  return (
    <>
      <p>
        {tr(
          "Últimos 12 meses · Importes emitidos, no cobros. Datos calculados por el servidor.",
          "Last 12 months · Issued amounts, not cash collected. Server-calculated data.",
        )}
      </p>
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <div className="table-scroll">
          <DataTable>
            <thead>
              <tr>
                {[
                  tr("Mes", "Month"),
                  t("issued"),
                  tr("Importe emitido", "Issued amount"),
                  t("draft"),
                  tr("Importe borrador", "Draft amount"),
                ].map((label, index) => (
                  <th
                    data-numeric={index === 2 || index === 4 || undefined}
                    key={label}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {query.data.months.map((m) => (
                <tr key={m.month}>
                  <td>{m.month}</td>
                  <td>{m.issuedCount}</td>
                  <td data-numeric>
                    {new Intl.NumberFormat(locale, {
                      maximumFractionDigits: 2,
                    }).format(m.issuedTotal)}
                  </td>
                  <td>{m.draftCount}</td>
                  <td data-numeric>
                    {new Intl.NumberFormat(locale, {
                      maximumFractionDigits: 2,
                    }).format(m.draftTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </div>
      )}
    </>
  );
}
function ClientDocumentList({
  kind,
  clientId,
  groupId,
  scope,
  values,
  patch,
}: {
  kind: DocumentKind;
  clientId: string;
  groupId: string;
  scope: string;
  values: Record<string, string>;
  patch: (v: Record<string, string>) => void;
}) {
  const { t, locale } = useLocale(),
    page = Number(values.docPage || 0);
  const query = useQuery({
    queryKey: ["business", scope, "client-documents", kind, clientId],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        groupId,
        clientId,
      });
      const path =
        kind === "invoice"
          ? `/invoices/group/${encodeURIComponent(groupId)}`
          : kind === "receipt"
            ? `/receipts?${params}`
            : `/presupuestos/group/${encodeURIComponent(groupId)}?${params}`;
      const docs = clientDocuments(
        await api.request(path, { signal }),
        groupId,
        clientId,
      );
      if (kind === "invoice") docs.forEach((row) => invoiceSchema.parse(row));
      return docs;
    },
  });
  const rows = (query.data || []).filter(
    (row) =>
      (!values.docStatus ||
        values.docStatus === "all" ||
        row.status === values.docStatus) &&
      (!values.from || (row.issueDate || "") >= values.from) &&
      (!values.to || (row.issueDate || "").slice(0, 10) <= values.to),
  );
  const columns = useColumnFilters(
    `client-documents-${kind}`,
    rows,
    [
      { id: "number", label: t("number"), value: documentNumber },
      { id: "date", label: t("date"), value: (r) => r.issueDate, type: "date" },
      {
        id: "status",
        label: t("status"),
        value: (r) => r.status,
        format: (v) => t(v as "draft" | "issued" | "void"),
      },
      {
        id: "total",
        label: t("total"),
        value: (r) => r.totals?.total ?? r.total,
        type: "number",
      },
    ],
    () => patch({ document: "" }),
    false,
  );
  const selected = columns.rows.find((r) => documentId(r) === values.document),
    visible = columns.rows.slice(page * 50, (page + 1) * 50);
  return (
    <>
      <Toolbar>
        <label>
          {t("status")}
          <select
            value={values.docStatus || "all"}
            onChange={(e) =>
              patch({ docStatus: e.target.value, docPage: "0", document: "" })
            }
          >
            {(["all", "issued", "draft", "void"] as const).map((v) => (
              <option key={v} value={v}>
                {t(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("from")}
          <input
            type="date"
            value={values.from || ""}
            onChange={(e) =>
              patch({ from: e.target.value, docPage: "0", document: "" })
            }
          />
        </label>
        <label>
          {t("to")}
          <input
            type="date"
            value={values.to || ""}
            min={values.from}
            onChange={(e) =>
              patch({ to: e.target.value, docPage: "0", document: "" })
            }
          />
        </label>
        <Button
          variant="ghost"
          onClick={() =>
            patch({
              docStatus: "all",
              from: "",
              to: "",
              docPage: "0",
              document: "",
            })
          }
        >
          {t("clear")}
        </Button>
      </Toolbar>
      <ColumnFilterStatus control={columns} />
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <div className={`invoice-body ${selected ? "with-details" : ""}`}>
          <div>
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {["number", "date", "status"].map((id) => (
                      <th key={id}>
                        <ColumnFilterHeader control={columns} id={id} />
                      </th>
                    ))}
                    {kind === "invoice" && <th>{t("invoiceBankLink")}</th>}
                    <th>
                      <ColumnFilterHeader control={columns} id="total" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => {
                    const state =
                      kind === "invoice"
                        ? invoiceLinkState(invoiceSchema.parse(row))
                        : "unknown";
                    return (
                      <tr
                        key={documentId(row)}
                        data-selected={
                          documentId(row) === values.document || undefined
                        }
                        onClick={() => patch({ document: documentId(row) })}
                      >
                        <td>
                          <button
                            className="row-link"
                            onClick={() => patch({ document: documentId(row) })}
                          >
                            {documentNumber(row) || t("draft")}
                          </button>
                        </td>
                        <td>{row.issueDate?.slice(0, 10) || "—"}</td>
                        <td>{t(row.status)}</td>
                        {kind === "invoice" && (
                          <td>
                            {t(
                              state === "linked"
                                ? "invoiceLinked"
                                : state === "unlinked"
                                  ? "invoiceUnlinked"
                                  : "invoiceLinkUnknown",
                            )}
                          </td>
                        )}
                        <td>
                          {formatMoney(
                            row.totals?.total ?? row.total ?? null,
                            row.currency,
                            locale,
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </DataTable>
            </div>
            {!visible.length && <State>{t("empty")}</State>}
            <div className="pagination">
              <Button
                variant="ghost"
                disabled={!page}
                onClick={() =>
                  patch({ docPage: String(page - 1), document: "" })
                }
              >
                {t("previous")}
              </Button>
              <span>
                {t("page")} {page + 1}
              </span>
              <Button
                variant="ghost"
                disabled={(page + 1) * 50 >= columns.rows.length}
                onClick={() =>
                  patch({ docPage: String(page + 1), document: "" })
                }
              >
                {t("next")}
              </Button>
            </div>
          </div>
          {selected && (
            <DocumentDetail
              kind={kind}
              id={documentId(selected)}
              ids={columns.rows.map(documentId)}
              onSelect={(id) => patch({ document: id })}
              onClose={() => patch({ document: "" })}
            />
          )}
        </div>
      )}
    </>
  );
}
