import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { DateRangeFilter } from "@/components/date-range-filter";
import { bankRoutes, type BankDestination } from "./navigation";
import { useNavigate } from "react-router-dom";
import { BankImport } from "./bank-import";
import { lazy, Suspense } from "react";
const BankAnalytics = lazy(() => import("./bank-analytics"));
import { DataTable } from "@/components/data-table";
import { BankActions } from "./bank-actions";
import { BankLinkStatus } from "./link-status";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";
import { Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import "./bank.css";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { State, EditingSurface } from "@/components/surfaces";
import {
  type BankFilters,
  bankParams,
  parseBankEntries,
  parseBankImports,
  initialBankFilters,
} from "./contracts";

export default function BankView({
  allowed,
  destination = "bank",
}: {
  allowed: boolean;
  destination?: BankDestination;
}) {
  const { t } = useLocale();
  const { business } = useBusiness();
  const { user } = useSession();
  return allowed ? (
    <BankData
      key={`${entityId(user)}:${entityId(business)}`}
      destination={destination}
    />
  ) : (
    <EditingSurface className="welcome-card">
      <h1>{t("bank")}</h1>
      <h2>{t("bankRestricted")}</h2>
      <p>{t("bankAccessHelp")}</p>
      <a href={flutterUrl} target="_blank" rel="noopener noreferrer">
        {t("bankRequest")} ↗
      </a>
    </EditingSurface>
  );
}
function BankData({ destination }: { destination: BankDestination }) {
  const navigate = useNavigate();
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const scope = `${entityId(user)}:${groupId}`;
  const storedFilters = useWorkspace((s) => s.bankFilters);
  const route = bankRoutes[destination];
  const filters: BankFilters = { ...storedFilters, ...route };
  const setFilters = useWorkspace((s) => s.setBankFilters);
  const [search, setSearch] = useState(filters.search);
  const [selectedId, select] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 250);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const valid = !filters.from || !filters.to || filters.from <= filters.to;
  const params = bankParams(groupId, { ...filters, search });
  const entries = useQuery({
    queryKey: ["business", scope, "bankEntries", params.toString()],
    enabled: valid && filters.view === "transactions",
    queryFn: async ({ signal }) =>
      parseBankEntries(
        await api.request(`/statements/entries?${params}`, { signal }),
        groupId,
        filters.page,
      ),
    retry: false,
  });
  const imports = useQuery({
    queryKey: ["business", scope, "bankImports"],
    enabled: filters.view === "imports",
    queryFn: async ({ signal }) =>
      parseBankImports(
        await api.request(
          `/statements?groupId=${encodeURIComponent(groupId)}`,
          { signal },
        ),
        groupId,
      ),
    retry: false,
  });
  const query = filters.view === "imports" ? imports : entries;
  const columnFilters = useColumnFilters(
    "bankEntries",
    entries.data?.items ?? [],
    [
      {
        id: "date",
        label: t("date"),
        value: (r) => r.date?.slice(0, 10),
        type: "date",
      },
      {
        id: "bankDescription",
        label: t("bankDescription"),
        value: (r) => r.description,
      },
      {
        id: "bankAmount",
        label: t("bankAmount"),
        value: (r) => r.amount,
        type: "number",
      },
      {
        id: "bankContact",
        label: t("bankContact"),
        value: (r) => r.clientName || r.providerName || r.counterpartyName,
      },
      { id: "bankNotes", label: t("bankNotes"), value: (r) => r.notes },
      {
        id: "bankReference",
        label: t("bankReference"),
        value: (r) =>
          (r.amount ?? 0) < 0
            ? r.expenseDocumentNumbers?.join(", ") || r.expenseDocumentNumber
            : r.invoiceNumbers?.join(", ") || r.invoiceNumber,
      },
    ],
    () => select(null),
    true,
  );
  const importFilters = useColumnFilters(
    "bankImports",
    imports.data?.batches ?? [],
    [
      {
        id: "bankFile",
        label: t("bankFile"),
        value: (r) => r.originalName || r.filename,
      },
      {
        id: "date",
        label: t("date"),
        value: (r) => r.uploadedAt?.slice(0, 10),
        type: "date",
      },
      {
        id: "bankTransactions",
        label: t("bankTransactions"),
        value: (r) => r.entryCount,
        type: "number",
      },
    ],
  );
  const rows = columnFilters.rows;
  const selected =
    !entries.isError && rows.find((row) => row._id === selectedId);
  const update = (patch: Partial<typeof filters>) => {
    select(null);
    setFilters({ ...patch, page: patch.page ?? 1 });
  };
  const date = (value: string | null | undefined) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";
  const amount = (value: number | null | undefined) =>
    value == null
      ? "—"
      : new Intl.NumberFormat(locale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value);
  return (
    <TableWorkspaceLayout
      className="bank-workspace"
      fullHeight={filters.view === "transactions"}
    >
      <h1 className="sr-only">{t("bank")}</h1>
      <CompactPageToolbar
        tabs={
          <>
            <div className="section-tabs">
              {(["transactions", "imports", "analytics"] as const).map(
                (view) => (
                  <button
                    key={view}
                    aria-pressed={filters.view === view}
                    onClick={() =>
                      void navigate(
                        view === "imports"
                          ? "/bankImport"
                          : view === "analytics"
                            ? "/" +
                              (Object.entries(bankRoutes).find(
                                ([, route]) =>
                                  "report" in route &&
                                  route.report ===
                                    storedFilters.analyticsReport,
                              )?.[0] || "bankOverview")
                            : "/bank",
                      )
                    }
                  >
                    {view === "analytics"
                      ? locale.startsWith("es")
                        ? "Gráficos"
                        : "Graphs"
                      : view === "imports"
                        ? locale.startsWith("es")
                          ? "Extractos"
                          : "Statements"
                        : t("bankTransactions")}
                  </button>
                ),
              )}
            </div>
          </>
        }
        actions={
          <>
            {filters.view === "transactions" && (
              <>
                <Button
                  variant="secondary"
                  aria-label={t("refresh")}
                  title={t("refresh")}
                  disabled={query.isFetching || !valid}
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw size={18} />
                </Button>
                <span className="bank-page-size">50 / {t("page")}</span>
                <span className="bank-result-count">
                  {entries.isSuccess && !entries.isFetching
                    ? `${entries.data.total} ${t("bankResults")}`
                    : ""}
                </span>
              </>
            )}
            {filters.view === "imports" && (
              <Button
                variant="secondary"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                {t("refresh")}
              </Button>
            )}
          </>
        }
        search={
          <>
            {filters.view === "transactions" && (
              <label className="search">
                <Search size={18} aria-hidden="true" />
                <input
                  aria-label={t("bankSearch")}
                  placeholder={t("bankSearch")}
                  value={filters.search}
                  onChange={(e) => update({ search: e.target.value })}
                />
              </label>
            )}
          </>
        }
        filters={
          <>
            {filters.view === "transactions" && (
              <>
                <DateRangeFilter value={filters} onChange={update} />
                <select
                  aria-label={t("bankType")}
                  value={filters.type}
                  onChange={(e) => update({ type: e.target.value })}
                >
                  <option value="all">
                    {t("bankType")}: {t("all")}
                  </option>
                  <option value="income">{t("bankIncome")}</option>
                  <option value="expense">{t("bankExpenses")}</option>
                </select>
              </>
            )}
          </>
        }
        activeFilterCount={
          filters.view === "transactions"
            ? Number(!!filters.search) +
              Number(!!(filters.from || filters.to)) +
              Number(filters.type !== "all") +
              Number(columnFilters.active)
            : 0
        }
        onClear={() => {
          update(initialBankFilters());
          columnFilters.clear();
        }}
      />
      {filters.view === "imports" && (
        <BankImport groupId={groupId} scope={scope} />
      )}
      {filters.view === "analytics" ? (
        <Suspense fallback={<State>{t("loading")}</State>}>
          <BankAnalytics
            key={scope}
            groupId={groupId}
            scope={scope}
            reportOverride={"report" in route ? route.report : undefined}
          />
        </Suspense>
      ) : !valid ? (
        <State error>{t("bankDates")}</State>
      ) : query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {query.error instanceof ApiError && query.error.status === 403
            ? t("denied")
            : query.error instanceof ApiError && query.error.status === 404
              ? t("bankUnavailable")
              : t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : filters.view === "imports" ? (
        <>
          <ColumnFilterStatus control={importFilters} />
          {!imports.data?.batches.length ? (
            <State>{t("bankNoImports")}</State>
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {["bankFile", "date", "bankTransactions"].map((id) => (
                      <th
                        key={id}
                        data-numeric={id === "bankAmount" || undefined}
                      >
                        <ColumnFilterHeader control={importFilters} id={id} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {importFilters.rows.map((row) => (
                    <tr key={row._id}>
                      <td>{row.originalName || row.filename || "—"}</td>
                      <td>{date(row.uploadedAt)}</td>
                      <td>{row.entryCount}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
        </>
      ) : (
        <div className={`invoice-body ${selected ? "with-details" : ""}`}>
          <div className="invoice-results">
            <ColumnFilterStatus control={columnFilters} />
            {!columnFilters.source.length ? (
              <State>{t("bankEmpty")}</State>
            ) : (
              <div
                className="table-scroll bank-table-scroll"
                tabIndex={0}
                role="region"
                aria-label={t("bankTransactions")}
              >
                <DataTable>
                  <thead>
                    <tr>
                      {[
                        "date",
                        "bankDescription",
                        "bankAmount",
                        "bankContact",
                        "bankNotes",
                        "bankReference",
                      ].map((id) => (
                        <th
                          key={id}
                          data-numeric={id === "bankAmount" || undefined}
                        >
                          <ColumnFilterHeader control={columnFilters} id={id} />
                        </th>
                      ))}
                      <th>
                        {locale.startsWith("es")
                          ? "Estado del vínculo"
                          : "Link status"}
                      </th>
                      <th data-column="actions">
                        <span className="sr-only">{t("bankActions")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row._id}
                        data-selected={selectedId === row._id || undefined}
                        onClick={() => select(row._id)}
                      >
                        <td>{date(row.date)}</td>
                        <td>
                          <button
                            className="row-link"
                            onClick={() => select(row._id)}
                          >
                            {row.description || t("select")}
                          </button>
                        </td>
                        <td data-numeric>
                          <span
                            className="bank-amount table-value"
                            data-negative={
                              (row.amount != null && row.amount < 0) ||
                              undefined
                            }
                          >
                            {amount(row.amount)}
                          </span>
                        </td>
                        <td>
                          {row.clientName ||
                            row.providerName ||
                            row.counterpartyName ||
                            "—"}
                        </td>
                        <td className="bank-notes">{row.notes || "—"}</td>
                        <td>
                          <span className="bank-reference">
                            {((row.amount ?? 0) < 0
                              ? row.expenseDocumentNumbers?.join(", ") ||
                                row.expenseDocumentNumber
                              : row.invoiceNumbers?.join(", ") ||
                                row.invoiceNumber) || "—"}
                          </span>
                        </td>
                        <td>
                          <BankLinkStatus row={row} />
                        </td>
                        <td
                          data-column="actions"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <BankActions
                            row={row}
                            groupId={groupId}
                            scope={scope}
                            onDetails={() => select(row._id)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
            <div className="pagination bank-pagination">
              <span>
                {t("bankShowing")}{" "}
                {rows.length ? (filters.page - 1) * 50 + 1 : 0}–
                {rows.length ? (filters.page - 1) * 50 + rows.length : 0} /{" "}
                {entries.data?.total ?? 0}
              </span>
              <Button
                variant="ghost"
                aria-label={t("previous")}
                title={t("previous")}
                disabled={filters.page <= 1 || entries.isFetching}
                onClick={() => update({ page: filters.page - 1 })}
              >
                <ChevronLeft size={18} />
              </Button>
              <span className="bank-page-number">
                {filters.page} / {entries.data?.totalPages ?? 1}
              </span>
              <Button
                variant="ghost"
                disabled={
                  !entries.data ||
                  entries.isFetching ||
                  filters.page >= entries.data.totalPages
                }
                aria-label={t("next")}
                title={t("next")}
                onClick={() => update({ page: filters.page + 1 })}
              >
                <ChevronRight size={18} />
              </Button>
            </div>
            <p className="bank-help">{t("bankCurrency")}</p>
          </div>
          {selected && (
            <aside className="document-detail">
              <EditingSurface>
                <div className="page-heading">
                  <h2>{t("bankDetail")}</h2>
                  <Button variant="ghost" onClick={() => select(null)}>
                    {t("closeDetail")}
                  </Button>
                </div>
                <h3>{selected.description || "—"}</h3>
                <BankLinkStatus row={selected} />
                <dl>
                  <dt>{t("bankAmount")}</dt>
                  <dd>{amount(selected.amount)}</dd>
                  <dt>{t("bankBalance")}</dt>
                  <dd>{amount(selected.balance)}</dd>
                  <dt>{t("bankValueDate")}</dt>
                  <dd>{date(selected.valueDate)}</dd>
                  <dt>{t("bankDetails")}</dt>
                  <dd>{selected.details || "—"}</dd>
                  <dt>{t("bankNotes")}</dt>
                  <dd>{selected.notes || "—"}</dd>
                </dl>
              </EditingSurface>
            </aside>
          )}
        </div>
      )}
    </TableWorkspaceLayout>
  );
}
