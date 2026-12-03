import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  FileText,
  Mail,
  RefreshCw,
  Search,
} from "lucide-react";
import { RowActions } from "@/components/row-actions";
import "@/components/document-register.css";
import { FinancialTableFooter } from "@/components/financial-table-footer";
import { DataTable } from "@/components/data-table";
import { DocumentDetail } from "./document-detail";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { formatMoney } from "@/features/invoices/summary";
import { DocumentAction } from "./document-actions";
import {
  parseDocument,
  documentId,
  documentClient,
  documentNumber,
  type DocumentRecord,
} from "./document-contracts";
import {
  receiptAmount,
  receiptCurrency,
  receiptDate,
  receiptDelivery,
  receiptMonth,
  receiptSearchText,
  summarizeReceipts,
  type ReceiptDelivery,
} from "./receipt-presentation";

const PAGE_SIZE = 50;
const statuses = ["all", "draft", "issued", "void"] as const;
// Same column order as the invoice register and the Flutter receipt table.
const columnIds = [
  "number",
  "date",
  "client",
  "status",
  "deliveryStatus",
  "subtotal",
  "total",
] as const;

export default function ReceiptList() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const filters = useWorkspace((s) => s.receiptFilters);
  const setFilters = useWorkspace((s) => s.setReceiptFilters);
  // Debounced like the invoice register; the input itself stays immediate.
  const [search, setSearch] = useState(filters.search);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const query = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "receipts"],
    queryFn: async ({ signal }) =>
      z
        .array(z.unknown())
        .parse(
          await api.request(`/receipts?${new URLSearchParams({ groupId })}`, {
            signal,
          }),
        )
        .map((row) => parseDocument(row, groupId)),
  });

  const statusLabel = (status: string) =>
    status === "issued"
      ? t("receiptIssued")
      : status === "void"
        ? t("receiptVoid")
        : t("receiptDraft");
  const tabLabel = (status: (typeof statuses)[number]) =>
    status === "all"
      ? t("receiptAll")
      : status === "draft"
        ? t("draft")
        : status === "issued"
          ? t("receiptIssuedTab")
          : t("receiptVoidTab");
  const deliveryLabel = (value: ReceiptDelivery) =>
    value === "sent"
      ? t("receiptSent")
      : value === "failed"
        ? t("receiptDeliveryFailed")
        : t("receiptNotSent");
  const money = (row: DocumentRecord, key: "subtotal" | "total") =>
    formatMoney(receiptAmount(row, key) ?? null, receiptCurrency(row), locale);
  const dateLabel = (value: string | null | undefined) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";

  const all = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => {
    const result: Record<(typeof statuses)[number], number> = {
      all: all.length,
      draft: 0,
      issued: 0,
      void: 0,
    };
    for (const row of all) result[row.status] += 1;
    return result;
  }, [all]);
  const searched = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase(locale);
    return all.filter(
      (row) =>
        (filters.status === "all" || row.status === filters.status) &&
        (!needle ||
          receiptSearchText(row, documentNumber(row), documentClient(row))
            .toLocaleLowerCase(locale)
            .includes(needle)),
    );
  }, [all, filters.status, search, locale]);
  const columnFilters = useColumnFilters(
    "receipts",
    searched,
    [
      { id: "number", label: t("number"), value: documentNumber },
      {
        id: "date",
        label: t("date"),
        value: (r) => receiptDate(r)?.slice(0, 10),
        type: "date",
      },
      { id: "client", label: t("client"), value: documentClient },
      {
        id: "status",
        label: t("status"),
        value: (r) => r.status,
        format: (v) => statusLabel(String(v)),
      },
      {
        id: "deliveryStatus",
        label: t("invoiceSending"),
        value: receiptDelivery,
        format: (v) => deliveryLabel(v as ReceiptDelivery),
      },
      {
        id: "subtotal",
        label: t("base"),
        value: (r) => receiptAmount(r, "subtotal"),
        type: "number",
      },
      {
        id: "total",
        label: t("total"),
        value: (r) => receiptAmount(r, "total"),
        type: "number",
      },
    ],
    () => setFilters({ page: 0, selected: "" }),
  );
  const rows = useMemo(
    () =>
      columnFilters.view.sort
        ? columnFilters.rows
        : [...columnFilters.rows].sort(
            (a, b) =>
              (receiptDate(b) ?? "").localeCompare(receiptDate(a) ?? "") ||
              documentNumber(b).localeCompare(documentNumber(a), undefined, {
                numeric: true,
              }),
          ),
    [columnFilters.rows, columnFilters.view.sort],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount - 1);
  const pageRows = rows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const totals = useMemo(() => summarizeReceipts(rows), [rows]);
  const grouped =
    !columnFilters.view.sort || columnFilters.view.sort.id === "date";
  const selected =
    !query.isError &&
    query.data?.find((row) => documentId(row) === filters.selected);
  const hasToolbarFilters = !!filters.search || filters.status !== "all";

  return (
    <TableWorkspaceLayout className="document-register receipt-register">
      <>
        <h1 className="sr-only">{t("receipts")}</h1>
        <CompactPageToolbar
          tabs={
            <>
              <div
                className="section-tabs"
                role="group"
                aria-label={t("status")}
              >
                {statuses.map((status) => (
                  <button
                    key={status}
                    aria-pressed={filters.status === status}
                    onClick={() =>
                      setFilters({ status, page: 0, selected: "" })
                    }
                  >
                    {tabLabel(status)}
                    <span className="tab-count">{counts[status]}</span>
                  </button>
                ))}
              </div>
            </>
          }
          search={
            <>
              <label className="search">
                <Search size={18} aria-hidden="true" />
                <span className="sr-only">{t("receiptSearch")}</span>
                <input
                  value={filters.search}
                  placeholder={t("receiptSearch")}
                  onChange={(e) =>
                    setFilters({
                      search: e.target.value,
                      page: 0,
                      selected: "",
                    })
                  }
                />
              </label>
            </>
          }
          actions={
            <>
              <Help label={t("refresh")}>
                <Button
                  size="icon"
                  variant="secondary"
                  aria-label={t("refresh")}
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw size={18} aria-hidden="true" />
                </Button>
              </Help>
            </>
          }
          primary={
            <>
              <DocumentAction kind="receipt" />
            </>
          }
          activeFilterCount={
            Number(hasToolbarFilters) + Number(columnFilters.active)
          }
          onClear={() => {
            setFilters({ search: "", status: "all", page: 0, selected: "" });
            columnFilters.clear();
          }}
        />
      </>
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
          ) : !columnFilters.source.length ? (
            <State>{t("docNoReceipts")}</State>
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {columnIds.map((id) => (
                      <th
                        key={id}
                        data-column={id}
                        aria-sort={
                          columnFilters.view.sort?.id !== id
                            ? "none"
                            : columnFilters.view.sort.desc
                              ? "descending"
                              : "ascending"
                        }
                      >
                        <ColumnFilterHeader control={columnFilters} id={id} />
                      </th>
                    ))}
                    <th data-column="actions">
                      <span className="sr-only">
                        {t("invoiceActionsColumn")}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, index) => {
                    const id = documentId(row);
                    const number = documentNumber(row) || t("receiptDraft");
                    const delivery = receiptDelivery(row);
                    const month = receiptMonth(row);
                    return (
                      <Fragment key={id}>
                        {grouped &&
                          (index === 0 ||
                            receiptMonth(pageRows[index - 1]) !== month) && (
                            <tr className="invoice-month table-group">
                              <th
                                colSpan={columnIds.length + 1}
                                scope="rowgroup"
                              >
                                {month
                                  ? new Intl.DateTimeFormat(locale, {
                                      month: "long",
                                      year: "numeric",
                                      timeZone: "UTC",
                                    }).format(new Date(`${month}-01T00:00:00Z`))
                                  : t("invoiceNoDate")}
                              </th>
                            </tr>
                          )}
                        <tr
                          data-selected={filters.selected === id || undefined}
                          onClick={(event) => {
                            if (
                              (event.target as HTMLElement).closest(
                                '[data-column="actions"]',
                              )
                            )
                              return;
                            setFilters({ selected: id });
                          }}
                        >
                          <td data-column="number">
                            <button
                              className="row-link"
                              aria-label={`${number} ${documentClient(row)}`}
                              aria-pressed={filters.selected === id}
                              onClick={() => setFilters({ selected: id })}
                            >
                              <FileText size={16} aria-hidden="true" />
                              {number}
                            </button>
                          </td>
                          <td data-column="date">
                            {dateLabel(receiptDate(row))}
                          </td>
                          <td data-column="client">{documentClient(row)}</td>
                          <td data-column="status">
                            <span
                              className="status-badge invoice-state"
                              data-positive={
                                row.status === "issued" || undefined
                              }
                            >
                              {row.status === "issued" && (
                                <CircleCheck size={14} aria-hidden="true" />
                              )}
                              {statusLabel(row.status)}
                            </span>
                          </td>
                          <td data-column="deliveryStatus">
                            <span
                              className="status-badge invoice-state"
                              data-positive={delivery === "sent" || undefined}
                              data-error={delivery === "failed" || undefined}
                              title={
                                delivery === "failed"
                                  ? row.deliveryError || undefined
                                  : delivery === "sent" && row.sentAt
                                    ? dateLabel(row.sentAt)
                                    : undefined
                              }
                            >
                              {delivery === "sent" ? (
                                <CheckCheck size={14} aria-hidden="true" />
                              ) : delivery === "failed" ? (
                                <AlertCircle size={14} aria-hidden="true" />
                              ) : (
                                <Mail size={14} aria-hidden="true" />
                              )}
                              {deliveryLabel(delivery)}
                            </span>
                          </td>
                          <td data-column="subtotal">
                            {money(row, "subtotal")}
                          </td>
                          <td data-column="total">{money(row, "total")}</td>
                          <td data-column="actions">
                            <RowActions name={number}>
                              {(row.status === "draft" ||
                                row.status === "issued") && (
                                <DocumentAction
                                  kind="receipt"
                                  id={id}
                                  menuItem
                                />
                              )}
                              <Button
                                role="menuitem"
                                variant="ghost"
                                onClick={() => setFilters({ selected: id })}
                              >
                                {t("invoiceRowActions")}
                              </Button>
                            </RowActions>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
                <FinancialTableFooter
                  columns={[...columnIds, "actions"].map((id) => ({
                    id,
                    label:
                      id === "subtotal"
                        ? t("base")
                        : id === "total"
                          ? t("receiptTotal")
                          : undefined,
                  }))}
                  numericColumns={["subtotal", "total"]}
                  label={t("filtered")}
                  note={totals.incomplete ? t("missing") : undefined}
                  rows={Array.from(totals.currencies, ([currency, values]) => ({
                    key: currency,
                    values: {
                      subtotal: formatMoney(
                        values.subtotal.toString(),
                        currency,
                        locale,
                      ),
                      total: formatMoney(
                        values.total.toString(),
                        currency,
                        locale,
                      ),
                    },
                  }))}
                />
              </DataTable>
            </div>
          )}
          {!query.isError && !query.isPending && (
            <>
              <div className="pagination">
                <span>
                  {rows.length} {t("receiptRecords")}
                </span>
                <span>
                  {t("page")} {page + 1} / {pageCount}
                </span>
                <Help label={t("previous")}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("previous")}
                    disabled={!page}
                    onClick={() => setFilters({ page: page - 1 })}
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </Button>
                </Help>
                <Help label={t("next")}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("next")}
                    disabled={page + 1 >= pageCount}
                    onClick={() => setFilters({ page: page + 1 })}
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </Button>
                </Help>
              </div>
            </>
          )}
        </div>
        {selected && (
          <DocumentDetail
            key={documentId(selected)}
            kind="receipt"
            id={documentId(selected)}
            ids={rows.map(documentId)}
            onSelect={(id) => setFilters({ selected: id })}
            onClose={() => setFilters({ selected: "" })}
          />
        )}
      </div>
    </TableWorkspaceLayout>
  );
}
