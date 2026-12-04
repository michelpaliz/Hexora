import { confirmMessage } from "@/components/confirmation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  Eye,
  FileEdit,
  ReceiptText,
  Receipt,
  FileText,
  Search,
} from "lucide-react";
import { api, ApiError } from "@/services/api";
import { useBusiness } from "@/app/business-context";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { clientDocuments } from "@/features/invoices/client-invoice-contracts";
import {
  documentId,
  documentNumber,
  type DocumentRecord,
} from "@/features/income/document-contracts";
import { parsePresupuestos } from "@/features/presupuestos/contracts";
import {
  parseWorkers,
  parseWorkerTotals,
  workerMonthRange,
  workerName,
} from "@/features/workers/contracts";

const safeName = (value: string, fallback: string) =>
  value.trim().replace(/[^A-Za-z0-9._-]+/g, "-") || fallback;

/** Authorized PDF bytes from an existing endpoint; rejects non-PDF responses. */
async function loadPdf(path: string, signal?: AbortSignal) {
  const blob = await api.request<Blob>(path, { blob: true, signal });
  if ((await blob.slice(0, 5).text()) !== "%PDF-")
    throw new Error("Invalid PDF");
  return blob;
}

function useTr() {
  const { locale } = useLocale();
  return (es: string, en: string) => (locale === "es" ? es : en);
}

function money(value: unknown, currency: string | null | undefined, locale: string) {
  const amount = typeof value === "string" ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency || "EUR",
  }).format(amount);
}

function PickerDialog({
  title,
  busy,
  onClose,
  children,
  footer,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useLocale();
  const titleId = `telegram-picker-${title.replace(/\W+/g, "-")}`;
  useEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="record-editor telegram-picker"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
          {t("close")}
        </Button>
      </header>
      <div className="telegram-picker-body">{children}</div>
      <footer>{footer}</footer>
    </dialog>
  );
}

/** Keeps one blob URL alive for the in-dialog PDF preview and revokes it. */
function usePreview() {
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(
    null,
  );
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);
  return [preview, setPreview] as const;
}

function PdfPane({
  preview,
  onClose,
}: {
  preview: { url: string; name: string };
  onClose: () => void;
}) {
  const tr = useTr();
  return (
    <section className="telegram-picker-preview" aria-label={preview.name}>
      <Button type="button" variant="ghost" onClick={onClose}>
        {tr("Cerrar vista previa", "Close preview")}
      </Button>
      <HexoraPdfViewer url={preview.url} filename={preview.name} />
    </section>
  );
}

const clientSchema = z
  .looseObject({
    _id: z.string().optional(),
    id: z.string().optional(),
    groupId: z.string(),
    name: z.string(),
  })
  .refine((c) => !!(c._id || c.id))
  .transform((c) => ({ ...c, id: c._id || c.id! }));

type ClientDocType = "invoice" | "draft" | "receipt" | "quotation";
type ClientEntry = {
  key: string;
  type: ClientDocType;
  title: string;
  subtitle: string;
  fileName: string;
  path: string;
};

export function ClientDocumentPicker({
  scope,
  groupId,
  onClose,
  onAttach,
}: {
  scope: string;
  groupId: string;
  onClose: () => void;
  onAttach: (files: File[]) => void;
}) {
  const { t, locale } = useLocale();
  const tr = useTr();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [clientId, setClientId] = useState("");
  const [type, setType] = useState<ClientDocType>("invoice");
  // Insertion order is tick order, which is also the send order.
  const [selected, setSelected] = useState(new Map<string, ClientEntry>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = usePreview();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const clients = useQuery({
    queryKey: ["business", scope, "telegram-picker", "clients", debounced],
    queryFn: async ({ signal }) => {
      const rows = z
        .array(clientSchema)
        .parse(
          await api.request(
            `/clients?${new URLSearchParams({ groupId, q: debounced, limit: "50" })}`,
            { signal },
          ),
        );
      if (rows.some((c) => c.groupId !== groupId))
        throw new Error("Business scope mismatch");
      return rows;
    },
    retry: false,
  });
  const activeClient =
    clientId || (!debounced && clients.data?.[0]?.id) || "";
  const documents = useQuery({
    queryKey: ["business", scope, "telegram-picker", "documents", activeClient],
    enabled: !!activeClient,
    retry: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ groupId, clientId: activeClient });
      const quotationParams = new URLSearchParams({
        clientId: activeClient,
        presupuestoKind: "structured",
      });
      const [invoices, receipts, quotations] = await Promise.all([
        api.request(`/invoices/group/${encodeURIComponent(groupId)}`, { signal }),
        api.request(`/receipts?${params}`, { signal }),
        api.request(
          `/presupuestos/group/${encodeURIComponent(groupId)}?${quotationParams}`,
          { signal },
        ),
      ]);
      const entries: ClientEntry[] = [];
      const label = (row: DocumentRecord, ok: string) =>
        [
          row.status === "draft" ? tr("Borrador", "Draft") : ok,
          row.issueDate
            ? new Intl.DateTimeFormat(locale).format(new Date(row.issueDate))
            : "",
          money(row.totals?.total ?? row.total, row.currency, locale),
        ]
          .filter(Boolean)
          .join(" · ");
      for (const row of clientDocuments(invoices, groupId, activeClient)) {
        if (row.status === "void") continue;
        const id = documentId(row);
        const title = documentNumber(row) || tr("Borrador", "Draft");
        entries.push({
          key: `invoice:${id}`,
          type: row.status === "draft" ? "draft" : "invoice",
          title,
          subtitle: label(row, tr("Emitida", "Issued")),
          fileName: `${tr("factura", "invoice")}-${safeName(documentNumber(row), id)}.pdf`,
          path: `/invoices/${encodeURIComponent(id)}/pdf/preview`,
        });
      }
      for (const row of clientDocuments(receipts, groupId, activeClient)) {
        if (row.status === "void") continue;
        const id = documentId(row);
        entries.push({
          key: `receipt:${id}`,
          type: "receipt",
          title: documentNumber(row) || id,
          subtitle: label(row, tr("Emitido", "Issued")),
          fileName: `${tr("recibo", "receipt")}-${safeName(documentNumber(row), id)}.pdf`,
          path: `/receipts/${encodeURIComponent(id)}/pdf/preview`,
        });
      }
      for (const row of parsePresupuestos(quotations, groupId)) {
        if (row.status === "void" || row.kind !== "structured") continue;
        entries.push({
          key: `quotation:${row.id}`,
          type: "quotation",
          title: row.presupuestoNumber || row.id,
          subtitle: [
            row.status === "draft"
              ? tr("Borrador", "Draft")
              : tr("Emitido", "Issued"),
            row.issueDate || row.createdAt
              ? new Intl.DateTimeFormat(locale).format(
                  new Date((row.issueDate || row.createdAt)!),
                )
              : "",
            money(row.totals?.total, row.currency, locale),
          ]
            .filter(Boolean)
            .join(" · "),
          fileName: `${tr("presupuesto", "budget")}-${safeName(row.presupuestoNumber || "", row.id)}.pdf`,
          path: `/presupuestos/${encodeURIComponent(row.id)}/pdf/preview`,
        });
      }
      return entries;
    },
  });
  const tabs: [ClientDocType, string, typeof FileText][] = [
    ["invoice", tr("Facturas", "Invoices"), ReceiptText],
    ["draft", tr("Borradores", "Drafts"), FileEdit],
    ["receipt", tr("Recibos", "Receipts"), Receipt],
    ["quotation", tr("Presupuestos", "Budgets"), FileText],
  ];
  const visible = (documents.data ?? []).filter((e) => e.type === type);
  async function fetchFile(entry: ClientEntry) {
    controller.current?.abort();
    controller.current = new AbortController();
    const blob = await loadPdf(entry.path, controller.current.signal);
    return new File([blob], entry.fileName, { type: "application/pdf" });
  }
  async function previewEntry(entry: ClientEntry) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const file = await fetchFile(entry);
      setPreview({ url: URL.createObjectURL(file), name: entry.fileName });
    } catch {
      if (!controller.current?.signal.aborted) setError(t("tgPdfFailed"));
    } finally {
      setBusy(false);
    }
  }
  async function attach() {
    if (busy || !selected.size) return;
    setBusy(true);
    setError("");
    try {
      const files: File[] = [];
      for (const entry of selected.values()) files.push(await fetchFile(entry));
      onAttach(files);
    } catch {
      if (!controller.current?.signal.aborted) setError(t("tgPdfFailed"));
      setBusy(false);
    }
  }
  return (
    <PickerDialog
      title={t("tgAttachClientPdf")}
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <span>
            {tr("Seleccionados", "Selected")}: {selected.size}
          </span>
          <Button
            type="button"
            disabled={busy || !selected.size}
            onClick={() => void attach()}
          >
            {busy ? t("loading") : tr("Adjuntar PDF", "Attach PDF")}
          </Button>
        </>
      }
    >
      {error && <p role="alert">{error}</p>}
      {preview ? (
        <PdfPane preview={preview} onClose={() => setPreview(null)} />
      ) : (
        <div className="telegram-picker-split">
          <nav aria-label={tr("Clientes", "Clients")}>
            <label className="telegram-picker-search">
              <Search size={16} aria-hidden="true" />
              <input
                aria-label={tr("Buscar clientes", "Search clients")}
                placeholder={tr("Buscar clientes", "Search clients")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {clients.isPending ? (
              <State>{t("loading")}</State>
            ) : clients.isError ? (
              <State error>{t("error")}</State>
            ) : !clients.data.length ? (
              <State>{tr("No hay clientes.", "No clients.")}</State>
            ) : (
              <ul>
                {clients.data.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-pressed={c.id === activeClient}
                      onClick={() => setClientId(c.id)}
                    >
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </nav>
          <section>
            <div
              className="telegram-picker-tabs"
              role="tablist"
              aria-label={tr("Tipo de documento", "Document type")}
            >
              {tabs.map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={type === id}
                  onClick={() => setType(id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            {!activeClient ? (
              <State>{tr("Selecciona un cliente.", "Select a client.")}</State>
            ) : documents.isPending ? (
              <State>{t("loading")}</State>
            ) : documents.isError ? (
              <State error>
                {t(
                  documents.error instanceof ApiError &&
                    documents.error.status === 403
                    ? "denied"
                    : "error",
                )}
              </State>
            ) : !visible.length ? (
              <State>
                {tr("No hay documentos de este tipo.", "No documents of this type.")}
              </State>
            ) : (
              <ul className="telegram-picker-list">
                {visible.map((entry) => (
                  <li key={entry.key}>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.has(entry.key)}
                        disabled={busy}
                        onChange={(e) => {
                          const next = new Map(selected);
                          if (e.target.checked) next.set(entry.key, entry);
                          else next.delete(entry.key);
                          setSelected(next);
                        }}
                      />
                      <span>
                        <strong>{entry.title}</strong>
                        <small>{entry.subtitle}</small>
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label={`${t("tgPreviewPdf")}: ${entry.title}`}
                      title={t("tgPreviewPdf")}
                      onClick={() => void previewEntry(entry)}
                    >
                      <Eye size={18} />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </PickerDialog>
  );
}

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export function WorkerDocumentPicker({
  scope,
  groupId,
  onClose,
  onAttach,
}: {
  scope: string;
  groupId: string;
  onClose: () => void;
  onAttach: (file: File) => void;
}) {
  const { t, locale } = useLocale();
  const tr = useTr();
  const { canReadWorkers } = useBusiness();
  const [month, setMonth] = useState(currentMonth);
  const [search, setSearch] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = usePreview();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const base = `/groups/${encodeURIComponent(groupId)}/time-tracking`;
  const workers = useQuery({
    queryKey: ["business", scope, "telegram-picker", "workers", month],
    enabled: canReadWorkers && /^\d{4}-\d{2}$/.test(month),
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return {
          noHours: false,
          rows: parseWorkers(
            await api.request(
              `${base}/workers?${new URLSearchParams({ status: "active", month })}`,
              { signal },
            ),
            groupId,
          ),
        };
      } catch (e) {
        // Flutter parity: a month without entries still lists active workers.
        if (!(e instanceof ApiError && e.status === 404)) throw e;
        return {
          noHours: true,
          rows: parseWorkers(
            await api.request(
              `${base}/workers?${new URLSearchParams({ status: "active" })}`,
              { signal },
            ),
            groupId,
          ),
        };
      }
    },
  });
  const rows = [...(workers.data?.rows ?? [])]
    .sort((a, b) => workerName(a).localeCompare(workerName(b), locale))
    .filter((w) =>
      `${workerName(w)} ${w.roleTag || ""}`
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
    );
  const worker =
    rows.find((w) => w.id === workerId) ?? (workerId ? undefined : rows[0]);
  const fileName = (name: string) =>
    `${tr("horas-trabajadas", "worker-hours")}-${safeName(name, "worker")}-${month}.pdf`;
  async function load() {
    if (!worker) throw new Error("No worker");
    controller.current?.abort();
    controller.current = new AbortController();
    const signal = controller.current.signal;
    const range = workerMonthRange(month);
    const params = new URLSearchParams({ workerId: worker.id, month, ...range });
    let advance = worker.advanceAmount;
    try {
      advance =
        parseWorkerTotals(
          await api.request(`${base}/totals?${params}`, { signal }),
          worker.id,
        ).advanceAmount ?? advance;
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    const pdf = new URLSearchParams({ ...Object.fromEntries(params), lang: locale });
    if (advance != null && advance >= 0) pdf.set("advanceAmount", advance.toFixed(2));
    const blob = await loadPdf(`${base}/export/pdf/preview?${pdf}`, signal);
    return new File([blob], fileName(workerName(worker)), {
      type: "application/pdf",
    });
  }
  async function run(kind: "preview" | "attach") {
    if (busy || !worker) return;
    setBusy(true);
    setError("");
    try {
      const file = await load();
      if (kind === "attach") return onAttach(file);
      setPreview({ url: URL.createObjectURL(file), name: file.name });
    } catch (e) {
      if (!controller.current?.signal.aborted)
        setError(
          t(e instanceof ApiError && e.status === 403 ? "denied" : "tgPdfFailed"),
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <PickerDialog
      title={t("tgAttachWorkerPdf")}
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !worker}
            onClick={() => void run("preview")}
          >
            <Eye size={16} aria-hidden="true" />
            {t("tgPreviewPdf")}
          </Button>
          <Button
            type="button"
            disabled={busy || !worker}
            onClick={() => void run("attach")}
          >
            {busy ? t("loading") : tr("Adjuntar PDF", "Attach PDF")}
          </Button>
        </>
      }
    >
      {!canReadWorkers ? (
        <State>{t("denied")}</State>
      ) : preview ? (
        <PdfPane preview={preview} onClose={() => setPreview(null)} />
      ) : (
        <>
          <div className="telegram-picker-toolbar">
            <label>
              {tr("Mes", "Month")}
              <input
                type="month"
                value={month}
                disabled={busy}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
              />
            </label>
            <label className="telegram-picker-search">
              <Search size={16} aria-hidden="true" />
              <input
                aria-label={tr("Buscar trabajadores", "Search workers")}
                placeholder={tr("Buscar trabajadores", "Search workers")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          {workers.data?.noHours && (
            <p className="telegram-picker-note">
              {tr(
                "No se encontraron horas para este mes. Puedes cambiar el mes o elegir un trabajador igualmente.",
                "No hours were found for this month. You can switch months or still choose a worker.",
              )}
            </p>
          )}
          {workers.isPending ? (
            <State>{t("loading")}</State>
          ) : workers.isError ? (
            <State error>{t("error")}</State>
          ) : !rows.length ? (
            <State>{tr("No hay trabajadores activos.", "No active workers.")}</State>
          ) : (
            <ul className="telegram-picker-list" role="radiogroup" aria-label={tr("Trabajadores", "Workers")}>
              {rows.map((w) => (
                <li key={w.id}>
                  <label>
                    <input
                      type="radio"
                      name="telegram-worker"
                      checked={w.id === worker?.id}
                      disabled={busy}
                      onChange={() => setWorkerId(w.id)}
                    />
                    <span>
                      <strong>{workerName(w)}</strong>
                      {w.roleTag && <small>{w.roleTag}</small>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </PickerDialog>
  );
}

export function QuotationPicker({
  scope,
  groupId,
  onClose,
  onAttach,
}: {
  scope: string;
  groupId: string;
  onClose: () => void;
  onAttach: (rows: { id: string; label: string; draft: boolean }[]) => void;
}) {
  const { t, locale } = useLocale();
  const tr = useTr();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "draft" | "issued">("all");
  const [selected, setSelected] = useState(new Set<string>());
  const quotations = useQuery({
    queryKey: ["business", scope, "telegram-picker", "quotations"],
    retry: false,
    queryFn: async ({ signal }) =>
      parsePresupuestos(
        await api.request(`/presupuestos/group/${encodeURIComponent(groupId)}`, {
          signal,
        }),
        groupId,
      ).filter((row) => row.status !== "void"),
  });
  const label = (row: NonNullable<typeof quotations.data>[number]) =>
    row.presupuestoNumber || (row.status === "draft" ? tr("BORRADOR", "DRAFT") : row.id);
  const rows = (quotations.data ?? [])
    .filter((row) => status === "all" || row.status === status)
    .filter((row) =>
      [label(row), row.clientName]
        .join(" ")
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
    )
    .sort(
      (a, b) =>
        Date.parse(b.issueDate || b.createdAt || "") -
          Date.parse(a.issueDate || a.createdAt || "") || 0,
    );
  async function attach() {
    const chosen = (quotations.data ?? []).filter((row) => selected.has(row.id));
    const drafts = chosen.filter((row) => row.status === "draft").length;
    if (
      drafts &&
      !(await confirmMessage(drafts === 1
          ? tr(
              "Este presupuesto todavía es un borrador. ¿Quieres enviarlo igualmente?",
              "This budget is still a draft and may change. Do you want to send it anyway?",
            )
          : tr(
              `${drafts} presupuestos todavía son borradores. ¿Quieres enviarlos igualmente?`,
              `${drafts} budgets are still drafts and may change. Do you want to send them anyway?`,
            ), "send"))
    )
      return;
    onAttach(
      chosen.map((row) => ({
        id: row.id,
        label: `${tr("Presupuesto", "Budget")} ${label(row)} · ${row.clientName}`,
        draft: row.status === "draft",
      })),
    );
  }
  return (
    <PickerDialog
      title={t("tgAttachQuotations")}
      busy={false}
      onClose={onClose}
      footer={
        <>
          <span>
            {tr("Seleccionados", "Selected")}: {selected.size}
          </span>
          <Button type="button" disabled={!selected.size} onClick={attach}>
            {tr("Adjuntar", "Attach")}
          </Button>
        </>
      }
    >
      <div className="telegram-picker-toolbar">
        <label className="telegram-picker-search">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label={tr("Buscar presupuestos", "Search budgets")}
            placeholder={tr("Buscar presupuestos", "Search budgets")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="telegram-picker-tabs" role="group" aria-label={t("status")}>
          {(
            [
              ["all", tr("Todos", "All")],
              ["issued", tr("Emitidos", "Issued")],
              ["draft", tr("Borradores", "Drafts")],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={status === id}
              onClick={() => setStatus(id)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <p className="telegram-picker-note">
        {tr(
          "Hexora genera el PDF del presupuesto al enviarlo.",
          "Hexora generates the budget PDF when it is sent.",
        )}
      </p>
      {quotations.isPending ? (
        <State>{t("loading")}</State>
      ) : quotations.isError ? (
        <State error>{t("error")}</State>
      ) : !rows.length ? (
        <State>{tr("No hay presupuestos.", "There are no budgets.")}</State>
      ) : (
        <ul className="telegram-picker-list">
          {rows.map((row) => (
            <li key={row.id}>
              <label>
                <input
                  type="checkbox"
                  checked={selected.has(row.id)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(row.id);
                    else next.delete(row.id);
                    setSelected(next);
                  }}
                />
                <span>
                  <strong>
                    {label(row)}
                    {row.status === "draft" && (
                      <em className="telegram-picker-badge">
                        {tr("Borrador", "Draft")}
                      </em>
                    )}
                  </strong>
                  <small>
                    {[
                      row.clientName,
                      row.issueDate || row.createdAt
                        ? new Intl.DateTimeFormat(locale).format(
                            new Date((row.issueDate || row.createdAt)!),
                          )
                        : "",
                      money(row.totals?.total, row.currency, locale),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </PickerDialog>
  );
}
