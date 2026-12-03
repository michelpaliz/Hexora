import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { Help } from "@/components/ui/tooltip";
import "./quotation-list.css";
import { RowActions } from "@/components/row-actions";
import { DataTable } from "@/components/data-table";
import {
  emptyRowSelection,
  nextRowSelection,
  pruneRowSelection,
  type RowSelection,
} from "@/components/row-selection";
import { z } from "zod";
import { useProposal } from "./use-proposal";
import { ProposalAction } from "./proposal-action";
import { DocumentDetail } from "@/features/income/document-detail";
import { useEffect, useMemo, useState, useRef, type MouseEvent } from "react";
import { DocumentAction } from "@/features/income/document-actions";
import { useQuery } from "@tanstack/react-query";
import { Search, RefreshCw, Download, Plus } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State, ModuleHeader } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/features/invoices/summary";
import { parsePresupuestos } from "./contracts";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";

const pageSize = 50;
export default function PresupuestoList({
  module = "presupuestos",
}: {
  module?: "proposals" | "presupuestos";
}) {
  const { business } = useBusiness();
  const isProposal = module === "proposals";
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const scope = `${entityId(user)}:${groupId}`;
  const [exporting, setExporting] = useState(false),
    [exportError, setExportError] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function exportPdfs() {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const blob = await api.request<Blob>(
        `/presupuestos/pdf/all?${new URLSearchParams({ groupId })}`,
        { download: true },
      );
      if (!alive.current || useWorkspace.getState().scope !== scope) return;
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = "presupuestos.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (alive.current) setExportError(t("error"));
    } finally {
      if (alive.current) setExporting(false);
    }
  }
  const filters = useWorkspace((s) =>
    isProposal ? s.proposalFilters : s.presupuestoFilters,
  );
  const setFilters = useWorkspace((s) =>
    isProposal ? s.setProposalFilters : s.setPresupuestoFilters,
  );
  const [search, setSearch] = useState(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selection, setSelection] = useState<RowSelection>(emptyRowSelection);
  const bulk = useProposal("proposalBulkDelete");
  useEffect(() => {
    setSelection(emptyRowSelection);
    setSelectedId(null);
  }, [scope]);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const query = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "presupuestos"],
    queryFn: async ({ signal }) =>
      parsePresupuestos(
        await api.request(
          `/presupuestos/group/${encodeURIComponent(groupId)}?sortBy=number&sortDir=desc`,
          { signal },
        ),
        groupId,
      ),
  });
  const searched = useMemo(
    () =>
      (query.data ?? [])
        .filter((row) => row.kind === (isProposal ? "document" : "structured"))
        .filter(
          (row) =>
            (filters.status === "all" || row.status === filters.status) &&
            `${row.presupuestoNumber ?? ""} ${row.clientName} ${isProposal && typeof row.proposalTemplate?.title === "string" ? row.proposalTemplate.title : ""}`
              .toLocaleLowerCase(locale)
              .includes(search.trim().toLocaleLowerCase(locale)),
        ),
    [query.data, filters.status, search, locale, isProposal],
  );
  const columnFilters = useColumnFilters(
    module,
    searched,
    [
      { id: "number", label: t("number"), value: (r) => r.presupuestoNumber },
      { id: "client", label: t("client"), value: (r) => r.clientName },
      {
        id: "date",
        label: t("date"),
        value: (r) => (r.issueDate || r.createdAt)?.slice(0, 10),
        type: "date",
      },
      {
        id: "status",
        label: t("status"),
        value: (r) => r.status,
        format: (v) => t(v as "draft" | "issued" | "void"),
      },
      ...(isProposal
        ? [
            {
              id: "title",
              label: t("proposalDocumentTitle"),
              value: (r: (typeof searched)[number]) =>
                typeof r.proposalTemplate?.title === "string"
                  ? r.proposalTemplate.title
                  : "—",
            },
          ]
        : [
            {
              id: "total",
              label: t("total"),
              value: (r: (typeof searched)[number]) => r.totals?.total,
              type: "number" as const,
            },
          ]),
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
  const selected = !query.isError && rows.find((row) => row.id === selectedId);
  const select = (id: string | null) => {
    setSelectedId(id);
    setSelection(id ? { ids: [id], anchor: id } : emptyRowSelection);
  };
  useEffect(() => {
    const visible = new Set(rows.map((row) => row.id));
    setSelection((current) => pruneRowSelection(current, visible));
  }, [rows]);
  function selectRow(event: MouseEvent, id: string) {
    if ((event.target as HTMLElement).closest('[data-column="actions"]'))
      return;
    const additive = event.ctrlKey || event.metaKey;
    const range = event.shiftKey;
    setSelection((current) =>
      nextRowSelection(
        current,
        rows.map((row) => row.id),
        id,
        { additive, range },
      ),
    );
    setSelectedId(additive || range ? null : id);
  }
  // Flutter parity: only template-based proposal drafts can be removed in bulk.
  const selectedDrafts = isProposal
    ? rows.filter(
        (row) =>
          selection.ids.includes(row.id) &&
          row.status === "draft" &&
          row.kind === "document",
      )
    : [];
  async function removeSelectedDrafts() {
    const targets = selectedDrafts.map((row) => row.id);
    if (!targets.length || bulk.blocked) return;
    const removed: string[] = [];
    const skipped: string[] = [];
    await bulk.mutate(
      async () => {
        try {
          for (const target of targets) {
            const path = `/presupuestos/${encodeURIComponent(target)}`;
            const current = z
              .object({ groupId: z.string(), status: z.string() })
              .parse(await api.request(path));
            // Re-check each record: skip anything issued or moved meanwhile.
            if (current.groupId !== groupId || current.status !== "draft") {
              skipped.push(target);
              continue;
            }
            await api.request(path, { method: "DELETE", responseType: "none" });
            removed.push(target);
          }
        } finally {
          if (removed.length) {
            setSelection((current) => ({
              ids: current.ids.filter((id) => !removed.includes(id)),
              anchor: null,
            }));
            setSelectedId((current) =>
              current && removed.includes(current) ? null : current,
            );
            void query.refetch();
          }
        }
      },
      tr(
        `¿Eliminar ${targets.length} borradores seleccionados? Esta acción no se puede deshacer.`,
        `Delete ${targets.length} selected drafts? This cannot be undone.`,
      ),
    );
    const state = useWorkspace.getState().incomeDrafts.proposalBulkDelete;
    // Only summarise a completed run; failures keep mutate's error message.
    if (state?.uncertain || removed.length + skipped.length !== targets.length)
      return;
    bulk.patch({
      message: skipped.length
        ? tr(
            `Eliminados ${removed.length}; ${skipped.length} ya no eran borradores y se conservaron.`,
            `Deleted ${removed.length}; ${skipped.length} were no longer drafts and were kept.`,
          )
        : tr(
            `${removed.length} borradores eliminados.`,
            `${removed.length} drafts deleted.`,
          ),
    });
  }
  const update = (patch: Partial<typeof filters>) => {
    select(null);
    setFilters(patch);
  };
  const date = (value: string | null | undefined) =>
    value && !Number.isNaN(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  return (
    <TableWorkspaceLayout className="quotation-list">
      <ModuleHeader
        title={t(module)}
        info={t(
          isProposal ? "proposalListDescription" : "quotationListDescription",
        )}
      />
      {exportError && <p role="alert">{exportError}</p>}
      <CompactPageToolbar
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={t(
                  isProposal ? "proposalSearch" : "presupuestoSearch",
                )}
                placeholder={t(
                  isProposal ? "proposalSearch" : "presupuestoSearch",
                )}
                value={filters.search}
                onChange={(e) => update({ search: e.target.value, page: 0 })}
              />
            </label>
          </>
        }
        filters={
          <>
            <label
              className="quotation-status"
              data-active={filters.status !== "all" || undefined}
            >
              <span>{t("status")}</span>
              <select
                aria-label={t("status")}
                value={filters.status}
                onChange={(e) => update({ status: e.target.value, page: 0 })}
              >
                {(["all", "draft", "issued", "void"] as const).map((status) => (
                  <option key={status} value={status}>
                    {t(status)}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
        actions={
          <>
            <Help label={t("refresh")}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("refresh")}
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                <RefreshCw size={17} aria-hidden="true" />
              </Button>
            </Help>
            <Help
              label={tr(
                "Exportar todos los PDF: propuestas y presupuestos del negocio",
                "Export all business PDFs: proposals and quotations",
              )}
            >
              <Button
                variant="secondary"
                disabled={exporting}
                aria-label={tr("Exportar ambos módulos", "Export both modules")}
                title={tr(
                  "Exportar todos los PDF: propuestas y presupuestos del negocio",
                  "Export all business PDFs: proposals and quotations",
                )}
                onClick={() => void exportPdfs()}
              >
                <Download size={17} aria-hidden="true" />
                <span className="toolbar-action-label">
                  {exporting
                    ? t("loading")
                    : tr("Exportar ambos módulos", "Export both modules")}
                </span>
              </Button>
            </Help>
          </>
        }
        primary={
          <>
            {isProposal ? (
              <ProposalAction>
                <Plus size={17} aria-hidden="true" />
                {t("createProposal")}
              </ProposalAction>
            ) : (
              <DocumentAction kind="quotation">
                <Plus size={17} aria-hidden="true" />
                {t("createQuotation")}
              </DocumentAction>
            )}
          </>
        }
        activeFilterCount={
          Number(!!filters.search.trim()) +
          Number(filters.status !== "all") +
          Object.keys(columnFilters.view.filters).length +
          Number(!!columnFilters.view.sort)
        }
        onClear={() => {
          columnFilters.clear();
          update({ search: "", status: "all", page: 0 });
        }}
      />
      <div className={`invoice-body ${selected ? "with-details" : ""}`}>
        <div className="invoice-results">
          <ColumnFilterStatus control={columnFilters} />
          {(selection.ids.length > 1 || bulk.draft?.message) && (
            <div className="proposal-selection-summary" role="status">
              {selection.ids.length > 1 && (
                <>
                  <span>
                    {selection.ids.length} {t("invoiceRowsSelected")}
                  </span>
                  {isProposal && bulk.allowed && (
                    <Button
                      variant="ghost"
                      disabled={bulk.blocked || !selectedDrafts.length}
                      onClick={() => void removeSelectedDrafts()}
                    >
                      {tr(
                        `Eliminar borradores (${selectedDrafts.length})`,
                        `Delete drafts (${selectedDrafts.length})`,
                      )}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => select(null)}>
                    {t("invoiceClearSelection")}
                  </Button>
                </>
              )}
              {bulk.draft?.message && <span>{bulk.draft.message}</span>}
            </div>
          )}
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
            <State>
              {t(isProposal ? "proposalEmpty" : "presupuestoEmpty")}
            </State>
          ) : (
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {(
                      [
                        "number",
                        "client",
                        "date",
                        "status",
                        isProposal ? "title" : "total",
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
                    <th data-column="actions">
                      <span className="sr-only">
                        {locale === "es" ? "Acciones" : "Actions"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      data-selected={
                        selection.ids.includes(row.id) || undefined
                      }
                      aria-selected={selection.ids.includes(row.id)}
                      onMouseDown={(event) => {
                        if (
                          (event.ctrlKey || event.metaKey || event.shiftKey) &&
                          !(event.target as HTMLElement).closest(
                            '[data-column="actions"]',
                          )
                        )
                          event.preventDefault();
                      }}
                      onClick={(event) => selectRow(event, row.id)}
                    >
                      <td>
                        <button className="row-link">
                          {row.presupuestoNumber || t("draft")}
                        </button>
                      </td>
                      <td>{row.clientName}</td>
                      <td>{date(row.issueDate || row.createdAt)}</td>
                      <td>
                        <span className="status-badge">{t(row.status)}</span>
                      </td>
                      <td data-column={isProposal ? "title" : "total"}>
                        {isProposal
                          ? typeof row.proposalTemplate?.title === "string"
                            ? row.proposalTemplate.title
                            : "—"
                          : formatMoney(
                              row.totals?.total ?? null,
                              row.currency,
                              locale,
                            )}
                      </td>
                      <td
                        data-column="actions"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <RowActions name={row.presupuestoNumber || t("draft")}>
                          {row.status !== "void" &&
                            (row.kind === "document" ? (
                              <ProposalAction id={row.id} menuItem />
                            ) : (
                              <DocumentAction
                                kind="quotation"
                                id={row.id}
                                menuItem
                              />
                            ))}
                          <Button
                            role="menuitem"
                            variant="ghost"
                            onClick={() => select(row.id)}
                          >
                            {locale === "es"
                              ? "Ver detalles y acciones"
                              : "View details and actions"}
                          </Button>
                        </RowActions>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
          {!query.isPending && !query.isError && (
            <div className="pagination">
              <span>
                {matching.length} {t(module)}
              </span>
              <div className="quotation-pagination-controls">
                <span>
                  {t("page")} {page + 1} / {pageCount}
                </span>
                <Button
                  variant="ghost"
                  disabled={page === 0}
                  onClick={() => update({ page: page - 1 })}
                >
                  {t("previous")}
                </Button>
                <Button
                  variant="ghost"
                  disabled={page + 1 >= pageCount}
                  onClick={() => update({ page: page + 1 })}
                >
                  {t("next")}
                </Button>
              </div>
            </div>
          )}
        </div>
        {selected && (
          <DocumentDetail
            key={selected.id}
            kind="quotation"
            id={selected.id}
            ids={rows.map((row) => row.id)}
            onSelect={select}
            onClose={() => select(null)}
          />
        )}
      </div>
    </TableWorkspaceLayout>
  );
}
