import { useWorkspace } from "@/stores/workspace";
import { InvoiceBankLink } from "@/features/bank/invoice-bank-link";
import { DocumentHistory, historySchema } from "./document-history";
import { presupuestoKind } from "@/features/presupuestos/contracts";
import { ProposalOperations } from "@/features/presupuestos/proposal-operations";
import { ProposalAction } from "@/features/presupuestos/proposal-action";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  LockKeyhole,
  Send,
  X,
} from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { entityId } from "@/services/contracts";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { formatMoney } from "@/features/invoices/summary";
import { DocumentAction } from "./document-actions";
import {
  documentRoutes,
  parseDocument,
  documentNumber,
  documentClient,
  type DocumentKind,
} from "./document-contracts";

const amount = z
  .union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/)])
  .nullish();
const detailFields = z.object({
  presupuestoKind: z.string().nullish(),
  proposalTemplate: z.record(z.string(), z.unknown()).nullish(),
  updatedAt: z.string().nullish(),
  paidAmount: amount,
  paymentStatus: z.string().nullish(),
  internalNotes: z.string().nullish(),
  deliveryStatus: z.string().nullish(),
  deliveryChannel: z.string().nullish(),
  deliveryError: z.string().nullish(),
  sentAt: z.string().nullish(),
  createdAt: z.string().nullish(),
  dueDate: z.string().nullish(),
});
export function detailPdfPath(
  kind: DocumentKind,
  id: string,
  doc: {
    status: string;
    presupuestoKind?: unknown;
    proposalTemplate?: unknown;
  },
) {
  const template =
    kind === "quotation" &&
    presupuestoKind(doc) === "document";
  return `${documentRoutes[kind].api}/${encodeURIComponent(id)}/${template ? "template-pdf" : "pdf"}${doc.status === "draft" ? "/preview" : ""}`;
}
export function DocumentDetail({
  kind,
  id,
  ids,
  onSelect,
  onClose,
}: {
  kind: DocumentKind;
  id: string;
  ids: string[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const linkBusy = useWorkspace(s => !!s.incomeDrafts[`invoice-bank-link:${id}`]?.busy);
  const [tab, setTab] = useState("summary");
  const [section, setSection] = useState("data");
  const [pdfUrl, setPdfUrl] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = () => { if (!useWorkspace.getState().incomeDrafts[`invoice-bank-link:${id}`]?.busy) onClose(); };
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const base = `${documentRoutes[kind].api}/${encodeURIComponent(id)}`;
  const key = [
    "business",
    `${entityId(user)}:${groupId}`,
    "document-detail",
    kind,
    id,
  ];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const doc = parseDocument(
        await api.request(base, { signal }),
        groupId,
        id,
      );
      return { ...doc, ...detailFields.parse(doc) };
    },
  });
  const doc = query.isError ? undefined : query.data;
  const history = useQuery({
    queryKey: [...key, "history"],
    enabled: tab === "history" && !!doc,
    queryFn: async ({ signal }) => {
      const result = historySchema.parse(
        await api.request(`${base}/history`, { signal }),
      );
      const owner =
        result.invoiceId ?? result.receiptId ?? result.presupuestoId;
      if (owner !== id) throw new Error("History scope mismatch");
      return result.history;
    },
  });
  const pdf = useQuery({
    queryKey: [...key, "pdf", doc?.updatedAt],
    enabled: tab === "preview" && !!doc,
    gcTime: 300_000,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const blob = await api.request<Blob>(detailPdfPath(kind, id, doc!), {
        blob: true,
        signal,
      });
      if ((await blob.slice(0, 5).text()) !== "%PDF-")
        throw new Error("Invalid PDF");
      return blob;
    },
  });
  useEffect(() => {
    setPdfUrl("");
    if (!pdf.data || tab !== "preview" || !doc) return;
    const url = URL.createObjectURL(pdf.data);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pdf.data, tab, doc]);
  const date = (value: string | null | undefined) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";
  const timestamp = (value: string | null | undefined) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(value))
      : "—";
  const money = (value: unknown) =>
    formatMoney(
      typeof value === "number" ||
        (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value))
        ? value
        : null,
      doc?.currency,
      locale,
    );
  const index = ids.indexOf(id);
  const total = doc?.totals?.total ?? doc?.total;
  const percent =
    doc?.paidAmount != null && total != null && Number(total) > 0
      ? Math.max(
          0,
          Math.min(100, (Number(doc.paidAmount) / Number(total)) * 100),
        )
      : null;
  const lines =
    kind === "receipt"
      ? doc?.lines
      : doc?.blocks?.length
        ? doc.blocks
        : doc?.lines;
  return (
    <aside
      className="document-drawer"
      role="region"
      aria-label={t("detailTitle")}
    >
      <header className="detail-header">
        <Button
          size="icon"
          variant="ghost"
          title={t("previous")}
          aria-label={t("previous")}
          disabled={linkBusy || index <= 0}
          onClick={() => onSelect(ids[index - 1])}
        >
          <ChevronLeft size={18} />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          title={t("next")}
          aria-label={t("next")}
          disabled={linkBusy || index < 0 || index >= ids.length - 1}
          onClick={() => onSelect(ids[index + 1])}
        >
          <ChevronRight size={18} />
        </Button>
        <div className="detail-heading">
          <h2>
            {doc ? documentNumber(doc) || t("draft") : t("detailTitle")}{" "}
            {doc && (
              <span className="status-badge">
                {doc.deliveryStatus === "sent"
                  ? t("detailSent")
                  : t(doc.status)}
              </span>
            )}
          </h2>
          <p>
            {doc && documentClient(doc)}
            {doc?.issueDate && ` · ${date(doc.issueDate)}`}
          </p>
        </div>
        <Button
          ref={closeRef}
          size="icon"
          variant="ghost"
          title={t("closeDetail")}
          aria-label={t("closeDetail")}
          disabled={linkBusy}
          onClick={onClose}
        >
          <X size={18} />
        </Button>
      </header>
      <nav className="detail-tabs" aria-label={t("detailTitle")}>
        {(["summary", "preview", "history"] as const).map((value) => (
          <button
            key={value}
            disabled={linkBusy}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {t(
              value === "summary"
                ? "detailSummary"
                : value === "preview"
                  ? "detailPreview"
                  : "detailHistory",
            )}
          </button>
        ))}
      </nav>
      <div className="detail-scroll">
        {query.isPending ? (
          <State>{t("loading")}</State>
        ) : query.isError ? (
          <State error>
            {t("error")}
            <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
          </State>
        ) : (
          doc && (
            <>
              {tab === "summary" && (
                <>
                  <div className="detail-segments">
                    {(["data", "lines", "links"] as const).map((value) => (
                      <button
                        key={value}
                        disabled={linkBusy}
                        aria-pressed={section === value}
                        onClick={() => setSection(value)}
                      >
                        {t(
                          value === "data"
                            ? "detailData"
                            : value === "lines"
                              ? "docLines"
                              : "detailLinks",
                        )}
                      </button>
                    ))}
                  </div>
                  {section === "data" && (
                    <>
                      <div className="detail-card detail-total">
                        <strong>{t("total")}</strong>
                        <strong>{money(total)}</strong>
                      </div>
                      <section className="detail-card">
                        <h3>
                          <CalendarDays size={18} />
                          {t("detailDates")}
                        </h3>
                        <dl>
                          <dt>{t("date")}</dt>
                          <dd className="detail-accent">
                            {date(doc.issueDate)}
                          </dd>
                          {doc.dueDate && (
                            <>
                              <dt>{t("detailDue")}</dt>
                              <dd>{date(doc.dueDate)}</dd>
                            </>
                          )}
                          {doc.sentAt && (
                            <>
                              <dt>{t("detailSent")}</dt>
                              <dd>{timestamp(doc.sentAt)}</dd>
                            </>
                          )}
                        </dl>
                      </section>
                      {kind === "invoice" && (
                        <section className="detail-card">
                          <h3>
                            <Clock size={18} />
                            {t("payment")}
                            <span className="status-badge">
                              {["paid", "partial", "unpaid"].includes(
                                doc.paymentStatus || "",
                              )
                                ? t(
                                    doc.paymentStatus as
                                      "paid" | "partial" | "unpaid",
                                  )
                                : "—"}
                            </span>
                          </h3>
                          <div className="detail-total">
                            <span>
                              {money(doc.paidAmount)} / {money(total)}
                            </span>
                            <span>
                              {percent == null
                                ? "—"
                                : `${Math.round(percent)}%`}
                            </span>
                          </div>
                          {percent != null && (
                            <progress
                              aria-label={t("payment")}
                              max={100}
                              value={percent}
                            />
                          )}
                        </section>
                      )}
                      <section className="detail-card">
                        <h3>
                          <Send size={18} />
                          {t("detailDelivery")}
                          <span className="status-badge">
                            {doc.deliveryStatus === "sent"
                              ? t("detailSent")
                              : doc.deliveryStatus === "not_sent"
                                ? t("detailNotSent")
                                : "—"}
                          </span>
                        </h3>
                        <p>
                          {timestamp(doc.sentAt)}
                          {doc.deliveryChannel && ` · ${doc.deliveryChannel}`}
                        </p>
                        {doc.deliveryError && (
                          <p role="alert">{doc.deliveryError}</p>
                        )}
                      </section>
                      {kind === "invoice" && (
                        <section className="detail-card">
                          <h3>
                            <LockKeyhole size={18} />
                            {t("detailInternal")}
                          </h3>
                          <p className="detail-note">
                            {doc.internalNotes || t("detailNoNote")}
                          </p>
                        </section>
                      )}
                      {doc.notes && (
                        <section className="detail-card">
                          <h3>{t("docNotes")}</h3>
                          <p className="detail-note">{doc.notes}</p>
                        </section>
                      )}
                    </>
                  )}
                  {section === "lines" && (
                    <>
                      {!lines?.length ? (
                        <State>{t("detailNoLines")}</State>
                      ) : (
                        <div className="detail-lines">
                          {lines.map((line, i) => (
                            <section className="detail-card" key={i}>
                              <strong>
                                {typeof line.description === "string"
                                  ? line.description
                                  : typeof line.title === "string"
                                    ? line.title
                                    : t("docLine")}
                              </strong>
                              {(!line.type || line.type === "item") && (
                                <dl>
                                  <dt>{t("docQuantity")}</dt>
                                  <dd>
                                    {typeof (line.qty ?? line.quantity) ===
                                      "number" ||
                                    typeof (line.qty ?? line.quantity) ===
                                      "string"
                                      ? String(line.qty ?? line.quantity)
                                      : "—"}
                                  </dd>
                                  <dt>{t("docPrice")}</dt>
                                  <dd>{money(line.unitPrice)}</dd>
                                  <dt>{t("total")}</dt>
                                  <dd>{money(line.lineTotal ?? line.total)}</dd>
                                </dl>
                              )}
                            </section>
                          ))}
                        </div>
                      )}
                      <div className="detail-card detail-total">
                        <strong>{t("total")}</strong>
                        <strong>{money(total)}</strong>
                      </div>
                    </>
                  )}
                  {section === "links" && (kind === "invoice" ? <InvoiceBankLink key={`${groupId}:${id}`} id={id} number={documentNumber(doc)} status={doc.status} /> : (
                    <section className="detail-card">
                      <h3>{t("detailLinks")}</h3>
                      <p>{t("detailLinksHelp")}</p>
                      <a href={flutterUrl}>{t("legacy")} ↗</a>
                    </section>
                  ))}
                  <footer className="detail-actions">
                    {doc.status !== "void" && (
                      kind === "quotation" && presupuestoKind(doc) === "document" ? <ProposalAction id={id}/> : <DocumentAction kind={kind} id={id} />
                    )}
                    {kind === "quotation" ? <ProposalOperations id={id} status={doc.status} document={presupuestoKind(doc) === "document"} onDeleted={onClose}/> : <a href={flutterUrl}>{t("detailMore")} ↗</a>}
                  </footer>
                </>
              )}
              {tab === "preview" &&
                (pdf.isPending ? (
                  <State>{t("loading")}</State>
                ) : pdf.isError ? (
                  <State error>
                    {t("error")}
                    <Button onClick={() => void pdf.refetch()}>
                      {t("retry")}
                    </Button>
                  </State>
                ) : (
                  pdfUrl && (
                    <div className="detail-preview">
                      <HexoraPdfViewer url={pdfUrl} filename={`${(documentNumber(doc) || kind).replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`} />
                    </div>
                  )
                ))}
              {tab === "history" &&
                (history.isPending ? (
                  <State>{t("loading")}</State>
                ) : history.isError ? (
                  <State error>
                    {t("error")}
                    <Button onClick={() => void history.refetch()}>
                      {t("retry")}
                    </Button>
                  </State>
                ) : !history.data?.length ? (
                  <State>{t("detailNoHistory")}</State>
                ) : (
                  <DocumentHistory entries={history.data} document={kind === "quotation" && presupuestoKind(doc) === "document" ? "proposal" : kind} />
                ))}
            </>
          )
        )}
      </div>
    </aside>
  );
}
