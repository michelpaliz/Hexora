import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { toast } from "@/components/toast/toast";
import { useLocale } from "@/i18n";
import { flutterUrl } from "@/app/session";
import { DocumentDetail } from "@/features/income/document-detail";
import {
  documentId,
  documentNumber,
  type DocumentKind,
} from "@/features/income/document-contracts";
import { fetchClientDocuments } from "@/features/invoices/client-invoice-contracts";
import { formatMoney } from "@/features/invoices/summary";
import type { Client } from "./contracts";

export function ClientStatus({ active }: { active: boolean }) {
  const { t } = useLocale();
  return (
    <span className="status-badge client-status" data-active={active}>
      {t(active ? "active" : "inactive")}
    </span>
  );
}

export function ClientDetailPanel({
  client,
  scope,
  canEdit,
  onEdit,
  onClose,
  width,
  onWidth,
}: {
  client: Client;
  scope: string;
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
  width: number;
  onWidth: (value: number) => void;
}) {
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [tab, setTab] = useState<"data" | DocumentKind>("data");
  const [overlay, setOverlay] = useState(
    () => matchMedia("(max-width: 1100px)").matches,
  );
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drag = useRef<{ x: number; width: number } | null>(null);
  useEffect(() => {
    const media = matchMedia("(max-width: 1100px)");
    const update = () => setOverlay(media.matches);
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    setTab("data");
    setClosing(false);
    clearTimeout(timer.current);
  }, [client.id]);
  useEffect(() => {
    const el = dialog.current;
    if (overlay) el?.showModal();
    return () => el?.close();
  }, [overlay]);
  function close() {
    if (closing) return;
    setClosing(true);
    timer.current = setTimeout(
      onClose,
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180,
    );
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(tr("Copiado", "Copied"));
    } catch {
      toast.error(
        tr(
          "No se pudo copiar. Selecciona el texto y cópialo manualmente.",
          "Could not copy. Select the text and copy it manually.",
        ),
      );
    }
  }
  const field = (label: string, value?: string | null, copyable = false) => (
    <div className="client-info-field" key={label}>
      <dt>{label}</dt>
      <dd>
        <span
          className={copyable ? "client-copy-value" : undefined}
          title={value || undefined}
        >
          {value || "—"}
        </span>
        {copyable && value && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${tr("Copiar", "Copy")} ${label}`}
            title={`${tr("Copiar", "Copy")} ${label}`}
            onClick={() => void copy(value)}
          >
            <Copy size={15} />
          </Button>
        )}
      </dd>
    </div>
  );
  const tabs = [
    { id: "data", label: tr("Datos", "Details") },
    { id: "invoice", label: t("invoices") },
    { id: "receipt", label: t("receipts") },
    { id: "quotation", label: t("presupuestos") },
  ] as const;
  const content = (
    <>
      <header className="client-detail-header">
        <Button
          className="client-detail-back"
          variant="ghost"
          size="icon"
          aria-label={tr("Volver a clientes", "Back to clients")}
          onClick={close}
        >
          <ArrowLeft size={19} />
        </Button>
        <div>
          <h2 id="client-detail-title">{client.name}</h2>
          <ClientStatus active={client.isActive} />
        </div>
        <Button
          className="client-detail-close"
          variant="ghost"
          size="icon"
          aria-label={t("closeDetail")}
          title={t("closeDetail")}
          onClick={close}
        >
          <X size={19} />
        </Button>
      </header>
      <div
        className="section-tabs client-detail-tabs"
        role="tablist"
        aria-label={tr("Información del cliente", "Client information")}
      >
        {tabs.map((item, index) => (
          <button
            key={item.id}
            id={`client-tab-${item.id}`}
            role="tab"
            aria-selected={tab === item.id}
            aria-pressed={tab === item.id}
            aria-controls="client-detail-content"
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : (index +
                        (event.key === "ArrowRight" ? 1 : -1) +
                        tabs.length) %
                      tabs.length;
              setTab(tabs[next].id);
              document.getElementById(`client-tab-${tabs[next].id}`)?.focus();
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        id="client-detail-content"
        className="client-detail-content"
        role="tabpanel"
        aria-labelledby={`client-tab-${tab}`}
      >
        {tab === "data" ? (
          <>
            <section>
              <h3>{tr("Contacto", "Contact")}</h3>
              <dl className="client-info-grid">
                {field(t("email"), client.contact?.email, true)}
                {field(t("phone"), client.contact?.phone)}
              </dl>
            </section>
            <section>
              <h3>{tr("Información fiscal", "Billing information")}</h3>
              <dl className="client-info-grid">
                {field(t("legalName"), client.billing?.legalName)}
                {field(t("taxId"), client.billing?.taxId, true)}
                {field(
                  t("address"),
                  [
                    client.billing?.addressStreet,
                    client.billing?.addressExtra,
                    client.billing?.addressPostalCode,
                    client.billing?.addressCity,
                    client.billing?.addressProvince,
                    client.billing?.addressCountry,
                  ]
                    .filter(Boolean)
                    .join(", "),
                )}
              </dl>
            </section>
            <p className="client-preferences">
              {tr("Documentos permitidos", "Allowed documents")}:{" "}
              {(client.documentTypes ?? ["invoice", "receipt"])
                .map((kind) =>
                  kind === "invoice" ? t("invoices") : t("receipts"),
                )
                .join(", ") || "—"}
            </p>
          </>
        ) : (
          <ClientDocuments
            key={`${client.id}:${tab}`}
            kind={tab}
            client={client}
            scope={scope}
          />
        )}
      </div>
      <footer className="client-detail-actions">
        {canEdit && (
          <Button onClick={onEdit}>
            {tr("Editar cliente", "Edit client")}
          </Button>
        )}
        <a href={flutterUrl}>{t("legacy")} ↗</a>
      </footer>
    </>
  );
  if (overlay)
    return (
      <dialog
        ref={dialog}
        className="client-detail-sheet"
        aria-labelledby="client-detail-title"
        data-closing={closing}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        {content}
      </dialog>
    );
  return (
    <aside
      className="client-detail-panel"
      aria-labelledby="client-detail-title"
      data-closing={closing}
      style={{ "--client-panel-width": `${width}px` } as CSSProperties}
    >
      <div
        className="client-panel-resize"
        role="separator"
        aria-label={tr("Ancho del detalle", "Detail panel width")}
        aria-orientation="vertical"
        aria-valuemin={320}
        aria-valuemax={520}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, width };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current)
            onWidth(
              Math.max(
                320,
                Math.min(520, drag.current.width + drag.current.x - e.clientX),
              ),
            );
        }}
        onPointerUp={(e) => {
          drag.current = null;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            onWidth(
              e.key === "Home"
                ? 320
                : e.key === "End"
                  ? 520
                  : Math.max(
                      320,
                      Math.min(520, width + (e.key === "ArrowLeft" ? 20 : -20)),
                    ),
            );
          }
        }}
      />
      {content}
    </aside>
  );
}

function ClientDocuments({
  kind,
  client,
  scope,
}: {
  kind: DocumentKind;
  client: Client;
  scope: string;
}) {
  const { t, locale } = useLocale();
  const [selected, setSelected] = useState("");
  const query = useQuery({
    queryKey: ["business", scope, "client-documents", kind, client.id],
    queryFn: ({ signal }) =>
      fetchClientDocuments(kind, client.groupId, client.id, signal),
  });
  if (query.isPending) return <State>{t("loading")}</State>;
  if (query.isError)
    return (
      <State error>
        {t("error")}
        <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
      </State>
    );
  return (
    <>
      {!query.data.length ? (
        <State>{t("empty")}</State>
      ) : (
        <ul className="client-document-list">
          {query.data.map((doc) => (
            <li key={documentId(doc)}>
              <button onClick={() => setSelected(documentId(doc))}>
                <span>
                  <strong>{documentNumber(doc) || t("draft")}</strong>
                  <small>
                    {doc.issueDate && Number.isFinite(Date.parse(doc.issueDate))
                      ? new Intl.DateTimeFormat(locale, {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        }).format(new Date(doc.issueDate))
                      : "—"}{" "}
                    · {t(doc.status)}
                  </small>
                </span>
                <strong>
                  {formatMoney(
                    doc.totals?.total ?? doc.total ?? null,
                    doc.currency,
                    locale,
                  )}
                </strong>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <DocumentDetail
          kind={kind}
          id={selected}
          ids={query.data.map(documentId)}
          onSelect={setSelected}
          onClose={() => setSelected("")}
        />
      )}
    </>
  );
}
