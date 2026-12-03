import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import {
  RefreshCw as ToolbarRefreshIcon,
  Plus as ToolbarPlusIcon,
} from "lucide-react";
import { DateRangeFilter } from "@/components/date-range-filter";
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
import { State, EditingSurface, ModuleHeader } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/features/invoices/summary";
import { expenseParams, parseExpenses } from "./contracts";
import { ExpenseEditor } from "./expense-editor";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";

export default function ExpenseList() {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const creating = useWorkspace(
    (s) => s.incomeDrafts.expenseCreate?.values.open === "true",
  );
  const start = () =>
    useWorkspace.getState().setIncomeDraft("expenseCreate", {
      values: {
        ...useWorkspace.getState().incomeDrafts.expenseCreate?.values,
        open: "true",
        currency: "EUR",
      },
    });
  const filters = useWorkspace((s) => s.expenseFilters);
  const setFilters = useWorkspace((s) => s.setExpenseFilters);
  const [search, setSearch] = useState(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 250);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const params = expenseParams(groupId, { ...filters, search });
  const query = useQuery({
    queryKey: [
      "business",
      `${entityId(user)}:${groupId}`,
      "expenses",
      params.toString(),
    ],
    queryFn: async ({ signal }) =>
      parseExpenses(
        await api.request(`/expenses?${params}`, { signal }),
        groupId,
        filters.page,
      ),
  });
  const columnFilters = useColumnFilters(
    "expenses",
    query.data?.expenses ?? [],
    [
      { id: "number", label: t("number"), value: (r) => r.invoiceNumber },
      { id: "provider", label: t("provider"), value: (r) => r.vendorName },
      {
        id: "date",
        label: t("date"),
        value: (r) => r.issueDate?.slice(0, 10),
        type: "date",
      },
      {
        id: "expenseCategory",
        label: t("expenseCategory"),
        value: (r) => r.category,
      },
      { id: "total", label: t("total"), value: (r) => r.total, type: "number" },
    ],
    () => setSelectedId(null),
    true,
  );
  const rows = columnFilters.rows;
  const selected = !query.isError && rows.find((row) => row.id === selectedId);
  const update = (patch: Partial<typeof filters>) => {
    setSelectedId(null);
    setFilters(patch);
  };
  const date = (value: string | null | undefined) =>
    value && !Number.isNaN(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";
  if (creating) return <ExpenseEditor key={`${entityId(user)}:${groupId}`} />;
  return (
    <TableWorkspaceLayout>
      <ModuleHeader title={t("expenses")}></ModuleHeader>
      <CompactPageToolbar
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={t("expenseSearch")}
                placeholder={t("expenseSearch")}
                value={filters.search}
                onChange={(e) => update({ search: e.target.value, page: 1 })}
              />
            </label>
          </>
        }
        filters={
          <>
            <DateRangeFilter
              value={filters}
              onChange={(range) => update({ ...range, page: 1 })}
            />
          </>
        }
        actions={
          <>
            {(filters.search ||
              filters.from ||
              filters.to ||
              columnFilters.active) && <></>}
            <Button
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              variant="secondary"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
        primary={
          <>
            {canWriteDocuments && (
              <Button onClick={start}>
                <ToolbarPlusIcon size={17} aria-hidden="true" />
                {locale === "es" ? "Nuevo gasto" : "New expense"}
              </Button>
            )}
          </>
        }
        activeFilterCount={
          Number(!!filters.search) +
          Number(!!(filters.from || filters.to)) +
          Number(columnFilters.active)
        }
        onClear={() => {
          update({ search: "", from: "", to: "", page: 1 });
          columnFilters.clear();
        }}
      />
      <div className={`invoice-body ${selected ? "with-details" : ""}`}>
        <div className="invoice-results">
          <ColumnFilterStatus control={columnFilters} />
          {query.isPending ? (
            <State>{t("loading")}</State>
          ) : query.isError ? (
            <State error>
              {query.error instanceof ApiError && query.error.status === 403
                ? t("denied")
                : t("error")}
              <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
            </State>
          ) : columnFilters.source.length === 0 ? (
            <State>{t("expenseEmpty")}</State>
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {(
                      [
                        "number",
                        "provider",
                        "date",
                        "expenseCategory",
                        "total",
                      ] as const
                    ).map((key) => (
                      <th
                        key={key}
                        scope="col"
                        className="catalog-heading"
                        data-numeric={key === "total" || undefined}
                      >
                        <ColumnFilterHeader control={columnFilters} id={key} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      data-selected={row.id === selectedId || undefined}
                      onClick={() => setSelectedId(row.id)}
                    >
                      <td>
                        <button
                          className="row-link"
                          onClick={() => setSelectedId(row.id)}
                        >
                          {row.invoiceNumber || t("select")}
                        </button>
                      </td>
                      <td>{row.vendorName}</td>
                      <td>{date(row.issueDate)}</td>
                      <td>{row.category || "—"}</td>
                      <td data-column="total">
                        {formatMoney(row.total ?? null, row.currency, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
          <div className="pagination">
            <span>
              {query.data && !query.isError
                ? `${query.data.total} ${t("expenses")} · `
                : ""}
              {t("page")} {filters.page}
            </span>
            <Button
              variant="ghost"
              disabled={filters.page === 1 || query.isFetching}
              onClick={() => update({ page: filters.page - 1 })}
            >
              {t("previous")}
            </Button>
            <Button
              variant="ghost"
              disabled={
                query.isFetching ||
                query.isError ||
                !query.data ||
                filters.page >= query.data.totalPages
              }
              onClick={() => update({ page: filters.page + 1 })}
            >
              {t("next")}
            </Button>
          </div>
        </div>
        {selected && (
          <aside className="document-detail" aria-label={t("select")}>
            <EditingSurface>
              <div className="page-heading">
                <h2>{selected.invoiceNumber || selected.vendorName}</h2>
                <Button variant="ghost" onClick={() => setSelectedId(null)}>
                  {t("closeDetail")}
                </Button>
              </div>
              <dl>
                <dt>{t("provider")}</dt>
                <dd>{selected.vendorName}</dd>
                <dt>{t("taxId")}</dt>
                <dd>{selected.vendorTaxId || "—"}</dd>
                <dt>{t("date")}</dt>
                <dd>{date(selected.issueDate)}</dd>
                <dt>{t("expenseDue")}</dt>
                <dd>{date(selected.dueDate)}</dd>
                {(["subtotal", "taxTotal", "total"] as const).map((key) => (
                  <div key={key}>
                    <dt>
                      {t(
                        key === "subtotal"
                          ? "base"
                          : key === "taxTotal"
                            ? "tax"
                            : "total",
                      )}
                    </dt>
                    <dd>
                      {formatMoney(
                        selected[key] ?? null,
                        selected.currency,
                        locale,
                      )}
                    </dd>
                  </div>
                ))}
                <dt>{t("expenseCategory")}</dt>
                <dd>{selected.category || "—"}</dd>
                <dt>{t("expenseDescription")}</dt>
                <dd>{selected.description || "—"}</dd>
                <dt>{t("expenseNotes")}</dt>
                <dd>{selected.notes || "—"}</dd>
                <dt>{t("expenseFile")}</dt>
                <dd>{selected.fileName || "—"}</dd>
              </dl>
            </EditingSurface>
          </aside>
        )}
      </div>
      <p className="muted">
        {locale === "es"
          ? "La edición y los flujos avanzados de gastos siguen en Hexora Flutter."
          : "Expense editing and advanced workflows remain in Hexora Flutter."}
      </p>
      <a href={`${flutterUrl}#/gastos`}>{t("legacy")} ↗</a>
    </TableWorkspaceLayout>
  );
}
