import { IssueInvoiceAction } from "./issue-invoice-action";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { DateRangeFilter } from "@/components/date-range-filter";
import { FinancialTableFooter } from "@/components/financial-table-footer";
import { DataTable } from "@/components/data-table";
import { DocumentList, type DocumentListItem } from "@/components/document-list";
import { useMasterDetail } from "@/components/master-detail-layout";
import { RowActions } from "@/components/row-actions";
import {
  nextRowSelection,
  pruneRowSelection,
} from "@/components/row-selection";
import "./invoice-list.css";
import { invoiceLinkState, invoiceMonth, isRecurringInvoice } from "./presentation";
import { DocumentDetail } from "@/features/income/document-detail";
import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type MouseEvent,
} from "react";
import { DocumentAction } from "@/features/income/document-actions";
import { useQuery } from "@tanstack/react-query";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { z } from "zod";
import {
  Link2,
  Unlink,
  CircleHelp,
  FileText,
  Repeat2,
  CheckCheck,
  Mail,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId, invoiceSchema, type Invoice } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { emptyFilters, useWorkspace } from "@/stores/workspace";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { formatMoney, summarize } from "./summary";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";

export default function InvoiceList({ tools }: { tools?: ReactNode }) {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const filters = useWorkspace((s) => s.filters);
  const setFilters = useWorkspace((s) => s.setFilters);
  const statusFilter = filters.status === "draft" ? "draft" : "issued";
  const groupId = entityId(business);
  const userId = entityId(user);
  const [search, setSearch] = useState(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selection, setSelection] = useState<{
    ids: string[];
    anchor: string | null;
  }>({ ids: [], anchor: null });
  useEffect(() => {
    setSelection({ ids: [], anchor: null });
    setSelectedId(null);
  }, [groupId, userId]);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const invoices = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "invoices"],
    queryFn: async ({ signal }) => {
      const data = z.array(invoiceSchema).parse(
        await api.request(`/invoices/group/${encodeURIComponent(groupId)}`, {
          signal,
        }),
      );
      if (data.some((invoice) => invoice.groupId !== groupId))
        throw new Error("Business scope mismatch");
      return data;
    },
  });
  const searched = useMemo(
    () =>
      (invoices.data || [])
        .filter((invoice) => {
          const date = (invoice.issueDate || invoice.createdAt || "").slice(
            0,
            10,
          );
          return (
            invoice.status === statusFilter &&
            (filters.payment === "all" ||
              invoice.paymentStatus === filters.payment) &&
            (!filters.from || date >= filters.from) &&
            (!filters.to || (!!date && date <= filters.to)) &&
            `${invoice.invoiceNumber} ${invoice.clientName}`
              .toLocaleLowerCase(locale)
              .includes(search.trim().toLocaleLowerCase(locale))
          );
        })
        .sort(
          (a, b) =>
            (b.issueDate || b.createdAt || "").localeCompare(
              a.issueDate || a.createdAt || "",
            ) ||
            b.invoiceNumber.localeCompare(a.invoiceNumber, undefined, {
              numeric: true,
            }),
        ),
    [
      invoices.data,
      statusFilter,
      filters.payment,
      filters.from,
      filters.to,
      search,
      locale,
    ],
  );
  const linkLabel = (invoice: Invoice) =>
    t(
      invoiceLinkState(invoice) === "linked"
        ? "invoiceLinked"
        : invoiceLinkState(invoice) === "unlinked"
          ? "invoiceUnlinked"
          : "invoiceLinkUnknown",
    );
  const deliveryLabel = (invoice: Invoice) =>
    invoice.deliveryStatus === "sent"
      ? t("invoiceSent")
      : invoice.deliveryStatus === "not_sent"
        ? t("invoiceNotSent")
        : invoice.deliveryStatus || "—";
  const paymentLabel = (invoice: Invoice) =>
    invoice.paymentStatus === "unpaid"
      ? t("invoiceRowUnpaid")
      : ["unpaid", "partial", "paid"].includes(invoice.paymentStatus || "")
        ? t(invoice.paymentStatus as "unpaid" | "partial" | "paid")
        : invoice.paymentStatus || "—";
  const columnFilters = useColumnFilters(
    "invoices",
    searched,
    [
      {
        id: "invoiceNumber",
        label: t("number"),
        value: (r) => r.invoiceNumber,
      },
      { id: "clientName", label: t("client"), value: (r) => r.clientName },
      {
        id: "issueDate",
        label: t("date"),
        value: (r) => r.issueDate?.slice(0, 10),
        type: "date",
      },
      {
        id: "status",
        label: t("status"),
        value: (r) => r.status,
        format: (v) =>
          ["draft", "issued", "void"].includes(String(v))
            ? t(v as "draft" | "issued" | "void")
            : String(v),
      },
      { id: "bankLink", label: t("invoiceBankLink"), value: linkLabel },
      {
        id: "deliveryStatus",
        label: t("invoiceSending"),
        value: deliveryLabel,
      },
      { id: "paymentStatus", label: t("payment"), value: paymentLabel },
      {
        id: "subtotal",
        label: t("base"),
        value: (r) => r.subtotal,
        type: "number",
      },
      {
        id: "taxTotal",
        label: t("tax"),
        value: (r) => r.taxTotal,
        type: "number",
      },
      { id: "total", label: t("total"), value: (r) => r.total, type: "number" },
    ],
    () => setSelectedId(null),
  );
  const filtered = columnFilters.rows;
  useEffect(() => {
    const visibleIds = new Set(filtered.map((invoice) => invoice.id));
    setSelection((current) => pruneRowSelection(current, visibleIds));
  }, [filtered]);
  const selected = filtered.find((invoice) => invoice.id === selectedId);
  const totals = useMemo(() => summarize(filtered), [filtered]);
  const dateLabel = (value: string | null | undefined) =>
    value && !Number.isNaN(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";
  const statusLabel = (status: string) =>
    ["draft", "issued", "void"].includes(status)
      ? t(status as "draft" | "issued" | "void")
      : status;
  const columns = useMemo<ColumnDef<Invoice>[]>(
    () => [
      {
        accessorKey: "invoiceNumber",
        header: t("number"),
        sortingFn: (a, b) =>
          a.original.invoiceNumber.localeCompare(
            b.original.invoiceNumber,
            undefined,
            { numeric: true },
          ),
        cell: (info) => {
          const recurring = isRecurringInvoice(info.row.original);
          const number = info.getValue<string>() || t("draft");
          return <Help label={recurring ? t("invoiceFromRecurrence") : number}>
            <button className="row-link">
              <FileText size={16} aria-hidden="true" />
              {number}
              {recurring && <Repeat2 className="invoice-recurrence-icon" size={16} strokeWidth={1.75} role="img" aria-label={t("invoiceFromRecurrence")} />}
            </button>
          </Help>;
        },
      },

      {
        accessorKey: "issueDate",
        header: t("date"),
        cell: (info) => dateLabel(info.getValue<string>()),
      },
      { accessorKey: "clientName", header: t("client") },
      {
        accessorKey: "status",
        header: t("status"),
        cell: (info) => (
          <span
            className="status-badge invoice-state"
            data-positive={info.getValue<string>() === "issued" || undefined}
          >
            {info.getValue<string>() === "issued" && (
              <CircleCheck size={14} aria-hidden="true" />
            )}
            {info.getValue<string>() === "issued"
              ? t("invoiceIssued")
              : statusLabel(info.getValue<string>())}
          </span>
        ),
      },
      {
        id: "deliveryStatus",
        header: t("invoiceSending"),
        cell: ({ row }) => (
          <span
            className="status-badge invoice-state"
            data-positive={row.original.deliveryStatus === "sent" || undefined}
          >
            {row.original.deliveryStatus === "sent" ? (
              <CheckCheck size={14} aria-hidden="true" />
            ) : (
              <Mail size={14} aria-hidden="true" />
            )}
            {deliveryLabel(row.original)}
          </span>
        ),
      },
      {
        id: "paymentStatus",
        header: t("payment"),
        cell: ({ row }) => (
          <span
            className="status-badge invoice-state"
            data-positive={row.original.paymentStatus === "paid" || undefined}
          >
            {paymentLabel(row.original)}
          </span>
        ),
      },
      {
        id: "bankLink",
        header: t("invoiceBankLink"),
        cell: ({ row }) => {
          const state = invoiceLinkState(row.original);
          const Icon =
            state === "linked"
              ? Link2
              : state === "unlinked"
                ? Unlink
                : CircleHelp;
          return (
            <span
              className="status-badge invoice-state"
              data-linked={state === "linked" || undefined}
            >
              <Icon size={14} aria-hidden="true" />
              {linkLabel(row.original)}
              {state === "linked" &&
                !!row.original.linkedEntriesCount &&
                ` (${row.original.linkedEntriesCount})`}
            </span>
          );
        },
      },
      ...(["subtotal", "taxTotal"] as const).map((key) => ({
        id: key,
        header: t(key === "subtotal" ? "base" : "tax"),
        cell: ({ row }: { row: { original: Invoice } }) =>
          formatMoney(row.original[key], row.original.currency, locale),
      })),
      {
        id: "total",
        accessorFn: (invoice) =>
          invoice.total == null ? undefined : Number(invoice.total),
        header: t("total"),
        cell: (info) =>
          formatMoney(
            info.row.original.total,
            info.row.original.currency,
            locale,
          ),
      },
      {
        id: "actions",
        header: t("invoiceActionsColumn"),
        cell: ({ row }) => (
          <RowActions name={row.original.invoiceNumber || t("draft")}>
            {(row.original.status === "draft" ||
              row.original.status === "issued") && (
              <DocumentAction kind="invoice" id={row.original.id} menuItem />
            )}
            <Button
              role="menuitem"
              variant="ghost"
              onClick={() => setSelectedId(row.original.id)}
            >
              {t("invoiceRowActions")}
            </Button>
          </RowActions>
        ),
      },
    ],
    [locale],
  );
  const table = useReactTable({
    data: filtered,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 50 } },
  });
  function selectRow(event: MouseEvent, id: string) {
    if ((event.target as HTMLElement).closest('[data-column="actions"]'))
      return;
    const additive = event.ctrlKey || event.metaKey;
    const range = event.shiftKey;
    setSelection((current) =>
      nextRowSelection(
        current,
        filtered.map((invoice) => invoice.id),
        id,
        { additive, range },
      ),
    );
    setSelectedId(additive || range ? null : id);
  }
  // Narrow containers (phones, tablets, split windows) get document rows instead
  // of the wide table; the same rows, pagination, selection and totals apply.
  const { ref: bodyRef, split: wide } = useMasterDetail(900);
  const monthLabel = (month: string) =>
    month
      ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))
      : t("invoiceNoDate");
  const grouped = !columnFilters.view.sort || columnFilters.view.sort.id === "issueDate";
  const listItems: DocumentListItem[] = table.getRowModel().rows.map(({ original: invoice }) => {
    const number = invoice.invoiceNumber || t("draft");
    const recurring = isRecurringInvoice(invoice);
    const linked = invoiceLinkState(invoice) === "linked";
    return {
      id: invoice.id,
      label: `${number}, ${invoice.clientName || "—"}, ${formatMoney(invoice.total, invoice.currency, locale)}`,
      title: <>
        <FileText size={16} aria-hidden="true" />
        {number}
        {recurring && <Repeat2 className="invoice-recurrence-icon" size={14} role="img" aria-label={t("invoiceFromRecurrence")} />}
      </>,
      subtitle: invoice.clientName || "—",
      meta: dateLabel(invoice.issueDate),
      amount: formatMoney(invoice.total, invoice.currency, locale),
      group: grouped ? invoiceMonth(invoice) || "" : undefined,
      badges: <>
        {invoice.status === "issued" && (
          <span className="status-badge invoice-state" data-positive={invoice.paymentStatus === "paid" || undefined}>
            {paymentLabel(invoice)}
          </span>
        )}
        {invoice.deliveryStatus === "sent" && (
          <span className="status-badge invoice-state" data-positive>
            <CheckCheck size={12} aria-hidden="true" />
            {deliveryLabel(invoice)}
          </span>
        )}
        {linked && (
          <span className="status-badge invoice-state" data-linked>
            <Link2 size={12} aria-hidden="true" />
            {linkLabel(invoice)}
          </span>
        )}
      </>,
      actions: (
        <RowActions name={number} sheet>
          {(invoice.status === "draft" || invoice.status === "issued") && (
            <DocumentAction kind="invoice" id={invoice.id} menuItem />
          )}
          <Button role="menuitem" variant="ghost" onClick={() => setSelectedId(invoice.id)}>
            {t("invoiceRowActions")}
          </Button>
        </RowActions>
      ),
    };
  });
  const totalsSummary = (
    <>
      <strong>{t("filtered")}</strong>
      {Array.from(totals.currencies, ([currency, values]) => (
        <dl key={currency}>
          <dt>{t("base")}</dt>
          <dd>{formatMoney(values.subtotal.toString(), currency, locale)}</dd>
          <dt>{t("tax")}</dt>
          <dd>{formatMoney(values.taxTotal.toString(), currency, locale)}</dd>
          <dt>{t("total")}</dt>
          <dd>{formatMoney(values.total.toString(), currency, locale)}</dd>
        </dl>
      ))}
      {totals.incomplete && <p>{t("missing")}</p>}
    </>
  );
  const activeFilterCount =
    Number(!!filters.search.trim()) +
    Number(filters.payment !== "all") +
    Number(!!(filters.from || filters.to)) +
    Object.keys(columnFilters.view.filters).length +
    Number(!!columnFilters.view.sort);
  const paymentControl = (
    <select
      className="invoice-payment"
      aria-label={t("payment")}
      data-active={filters.payment !== "all" || undefined}
      value={filters.payment}
      onChange={(e) => setFilters({ payment: e.target.value })}
    >
      {(["all", "unpaid", "partial", "paid"] as const).map((value) => (
        <option key={value} value={value}>
          {t(value === "all" ? "payment" : value)}
        </option>
      ))}
    </select>
  );
  return (
    <TableWorkspaceLayout className="invoice-page invoice-register document-register">
      <h1 className="sr-only">{t("invoices")}</h1>
      <CompactPageToolbar
        tabs={
          <>
            <div className="section-tabs" role="group" aria-label={t("status")}>
              {(["issued", "draft"] as const).map((status) => (
                <button
                  key={status}
                  aria-pressed={statusFilter === status}
                  onClick={() => setFilters({ status })}
                >
                  {t(status)}
                </button>
              ))}
            </div>
          </>
        }
        search={
          <>
            <label className="search">
              <Search size={18} />
              <span className="sr-only">{t("search")}</span>
              <input
                value={filters.search}
                placeholder={t("search")}
                onChange={(e) => setFilters({ search: e.target.value })}
              />
            </label>
          </>
        }
        filters={
          <>
            {paymentControl}
            <DateRangeFilter value={filters} onChange={setFilters} />
          </>
        }
        actions={
          <>
            {tools}
            <Help label={t("refresh")}>
              <Button
                size="icon"
                variant="secondary"
                aria-label={t("refresh")}
                disabled={invoices.isFetching}
                onClick={() => void invoices.refetch()}
              >
                <RefreshCw size={18} />
              </Button>
            </Help>
          </>
        }
        primary={
          <>
            <DocumentAction kind="invoice" />
          </>
        }
        activeFilterCount={activeFilterCount}
        onClear={() => {
          setFilters({ ...emptyFilters, status: statusFilter });
          columnFilters.clear();
        }}
      />
      <div ref={bodyRef} className={`invoice-body ${selected ? "with-details" : ""}`} data-layout={wide ? "table" : "list"}>
        <div className="invoice-results">
          <ColumnFilterStatus control={columnFilters} />
          {selection.ids.length > 0 && (
            <div className="invoice-selection-summary" role="status">
              <span>
                {selection.ids.length} {t("invoiceRowsSelected")}
              </span>
              {statusFilter === "draft" && <IssueInvoiceAction id={selection.ids.length === 1 ? selection.ids[0] : undefined}/>}
              <Button
                variant="ghost"
                onClick={() => {
                  setSelection({ ids: [], anchor: null });
                  setSelectedId(null);
                }}
              >
                {t("invoiceClearSelection")}
              </Button>
            </div>
          )}
          {invoices.isPending ? (
            <State>{t("loading")}</State>
          ) : invoices.isError ? (
            <State error>
              {invoices.error instanceof ApiError &&
              invoices.error.status === 403
                ? t("denied")
                : t("error")}
              <Button onClick={() => void invoices.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : columnFilters.source.length === 0 ? (
            <State>{t("empty")}</State>
          ) : !wide ? (
            filtered.length ? (
              <DocumentList
                label={t("invoices")}
                items={listItems}
                selectedIds={selection.ids}
                groupLabel={monthLabel}
                onOpen={(id, event) => selectRow(event, id)}
                onToggle={
                  statusFilter === "draft"
                    ? (id) => {
                        setSelection((current) => nextRowSelection(current, filtered.map((invoice) => invoice.id), id, { additive: true, range: false }));
                        setSelectedId(null);
                      }
                    : undefined
                }
                toggleLabel={(item) => `${locale === "es" ? "Seleccionar" : "Select"}: ${item.label}`}
                summary={totalsSummary}
              />
            ) : (
              <State>{t("empty")}</State>
            )
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                      {group.headers.map((header) => (
                        <th
                          key={header.id}
                          data-column={header.id}
                          aria-sort={
                            columnFilters.view.sort?.id === header.id &&
                            !columnFilters.view.sort.desc
                              ? "ascending"
                              : columnFilters.view.sort?.id === header.id &&
                                  columnFilters.view.sort.desc
                                ? "descending"
                                : "none"
                          }
                        >
                          {header.id === "actions" ? (
                            <span className="sr-only">
                              {t("invoiceActionsColumn")}
                            </span>
                          ) : (
                            <ColumnFilterHeader
                              control={columnFilters}
                              id={header.id}
                            />
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row, index, rows) => (
                    <Fragment key={row.id}>
                      {(!columnFilters.view.sort ||
                        columnFilters.view.sort.id === "issueDate") &&
                        (index === 0 ||
                          invoiceMonth(rows[index - 1].original) !==
                            invoiceMonth(row.original)) && (
                          <tr className="invoice-month table-group">
                            <th colSpan={columns.length} scope="rowgroup">
                              {invoiceMonth(row.original)
                                ? new Intl.DateTimeFormat(locale, {
                                    month: "long",
                                    year: "numeric",
                                    timeZone: "UTC",
                                  }).format(
                                    new Date(
                                      `${invoiceMonth(row.original)}-01T00:00:00Z`,
                                    ),
                                  )
                                : t("invoiceNoDate")}
                            </th>
                          </tr>
                        )}
                      <tr
                        key={row.id}
                        data-selected={
                          selection.ids.includes(row.id) || undefined
                        }
                        aria-selected={selection.ids.includes(row.id)}
                        onMouseDown={(event) => {
                          if (
                            (event.ctrlKey ||
                              event.metaKey ||
                              event.shiftKey) &&
                            !(event.target as HTMLElement).closest(
                              '[data-column="actions"]',
                            )
                          )
                            event.preventDefault();
                        }}
                        onClick={(event) => selectRow(event, row.id)}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} data-column={cell.column.id}>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        ))}
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
                <FinancialTableFooter
                  columns={table.getVisibleLeafColumns().map((column) => ({
                    id: column.id,
                    label:
                      typeof column.columnDef.header === "string"
                        ? column.columnDef.header
                        : undefined,
                  }))}
                  numericColumns={["subtotal", "taxTotal", "total"]}
                  label={t("filtered")}
                  note={totals.incomplete ? t("missing") : undefined}
                  rows={Array.from(totals.currencies, ([currency, values]) => ({
                    key: currency,
                    values: Object.fromEntries(
                      (["subtotal", "taxTotal", "total"] as const).map(
                        (key) => [
                          key,
                          formatMoney(values[key].toString(), currency, locale),
                        ],
                      ),
                    ),
                  }))}
                />
              </DataTable>
            </div>
          )}
          {!invoices.isError && !invoices.isPending && (
            <>
              <div className="pagination">
                <span>
                  {filtered.length} {t("records")}
                </span>
                <span>
                  {t("page")} {table.getState().pagination.pageIndex + 1} /{" "}
                  {Math.max(1, table.getPageCount())}
                </span>
                <Help label={t("previous")}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("previous")}
                    disabled={!table.getCanPreviousPage()}
                    onClick={() => table.previousPage()}
                  >
                    <ChevronLeft size={18} />
                  </Button>
                </Help>
                <Help label={t("next")}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("next")}
                    disabled={!table.getCanNextPage()}
                    onClick={() => table.nextPage()}
                  >
                    <ChevronRight size={18} />
                  </Button>
                </Help>
              </div>
            </>
          )}
        </div>
        {selected && (
          <DocumentDetail
            key={selected.id}
            kind="invoice"
            id={selected.id}
            ids={table.getSortedRowModel().rows.map((row) => row.original.id)}
            onSelect={setSelectedId}
            onClose={() => setSelectedId(null)}
          />
        )}
      </div>
    </TableWorkspaceLayout>
  );
}
