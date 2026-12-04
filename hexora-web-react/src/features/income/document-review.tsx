import { useId, useState, type ReactNode } from "react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/features/invoices/summary";
import {
  documentClient,
  type DocumentForm,
  type DocumentKind,
} from "./document-contracts";
import { derivedInvoiceLines } from "./invoice-groups";
import { validDate } from "./document-contracts";
import { invoiceDraftAmounts, invoiceDraftBreakdown } from "./invoice-draft-totals";
import { flutterUrl } from "@/app/session";
import "./document-review.css";
export function reviewAmounts(
  form: DocumentForm,
  kind: DocumentKind,
  dirty: boolean,
) {
  const confirmed = !!form.source && !dirty;
  if (confirmed)
    return {
      confirmed,
      subtotal:
        form.source!.totals?.subtotal ??
        (kind === "receipt" ? form.source!.total : null),
      taxTotal: kind === "receipt" ? null : form.source!.totals?.taxTotal,
      total: form.source!.totals?.total ?? form.source!.total,
    };
  if (kind !== "receipt") return { confirmed, ...invoiceDraftAmounts(form) };
  // Same receipt normalization rule as receiptController: keep explicit historical line totals,
  // otherwise quantity * unitPrice; no tax breakdown or additional rounding.
  let total = 0;
  for (const line of form.lines) {
    const stored = line.raw.lineTotal;
    const value =
      !line.numericDirty && stored != null
        ? Number(stored)
        : Number(line.quantity) * Number(line.price);
    if (!Number.isFinite(value) || value < 0)
      return { confirmed, total: null, subtotal: null };
    total += value;
  }
  return { confirmed, total, subtotal: total };
}
export function DocumentFinancialSummary({
  form,
  kind,
  dirty,
  compact = false,
}: {
  form: DocumentForm;
  kind: DocumentKind;
  dirty: boolean;
  compact?: boolean;
}) {
  const { t, locale } = useLocale(),
    amounts = reviewAmounts(form, kind, dirty),
    money = (v: unknown) =>
      formatMoney(
        v == null ? null : String(v),
        form.currency || form.source?.currency || "EUR",
        locale,
      );
  const breakdown = kind !== "receipt" && !compact ? invoiceDraftBreakdown(form) : null;
  // Detailed rates are shown only when they reconcile with the authoritative totals.
  const matchingBreakdown = breakdown && (amounts.subtotal != null && amounts.total != null && "taxTotal" in amounts && amounts.taxTotal != null) && Math.abs(breakdown.subtotal - Number(amounts.subtotal)) < 0.005 && Math.abs(breakdown.taxTotal - Number(amounts.taxTotal)) < 0.005 && Math.abs(breakdown.total - Number(amounts.total)) < 0.005;
  return (
    <div className={compact ? "review-total" : "review-financial"}>
      <small>
        {amounts.confirmed ? (locale === "es" ? "Importes guardados" : "Saved amounts") : t("invoiceEstimate")}
      </small>
      {!compact && kind !== "receipt" && (
        <>
          <span>
            {t("invoiceBase")}
            <b>{money(amounts.subtotal)}</b>
          </span>
          {matchingBreakdown ? breakdown!.buckets.map(bucket => <span key={bucket.rate}>{t("invoiceVat")} ({new Intl.NumberFormat(locale).format(bucket.rate)}%)<b>{money(bucket.tax)}</b></span>) : <span>
            {t("invoiceVat")}
            <b>{money("taxTotal" in amounts ? amounts.taxTotal : null)}</b>
          </span>}
        </>
      )}
      <span>
        {t("total")}
        <strong>{money(amounts.total)}</strong>
      </span>
    </div>
  );
}
export function DocumentReviewLayout({
  summary,
  preview,
}: {
  summary: ReactNode;
  preview: ReactNode;
}) {
  const { t, locale } = useLocale(),
    id = useId(),
    [tab, setTab] = useState("summary");
  return (
    <div className="document-review-layout" data-tab={tab}>
      <div
        className="review-panel-tabs"
        role="tablist"
        aria-label={t("documentReview")}
      >
        {["summary", "pdf"].map((value, index) => (
          <button
            type="button"
            role="tab"
            id={`${id}-${value}-tab`}
            aria-controls={`${id}-${value}`}
            aria-selected={tab === value}
            tabIndex={tab === value ? 0 : -1}
            key={value}
            onClick={() => setTab(value)}
            onKeyDown={(e) => {
              if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                e.preventDefault();
                const next =
                  e.key === "Home"
                    ? "summary"
                    : e.key === "End"
                      ? "pdf"
                      : index === 0
                        ? "pdf"
                        : "summary";
                setTab(next);
                document.getElementById(`${id}-${next}-tab`)?.focus();
              }
            }}
          >
            {value === "summary" ? t("detailSummary") : (locale === "es" ? "Vista PDF" : "PDF view")}
          </button>
        ))}
      </div>
      <div className="review-columns">
        <section
          className="review-summary"
          role="tabpanel"
          id={`${id}-summary`}
          aria-labelledby={`${id}-summary-tab`}
        >
          {summary}
        </section>
        <section
          className="review-preview"
          role="tabpanel"
          id={`${id}-pdf`}
          aria-labelledby={`${id}-pdf-tab`}
        >
          {preview}
        </section>
      </div>
    </div>
  );
}
export function DocumentReviewSummary({
  form,
  kind,
  dirty,
  clientName,
  onEdit,
  disabled,
}: {
  form: DocumentForm;
  kind: DocumentKind;
  dirty: boolean;
  clientName?: string;
  onEdit: (step: 0 | 1 | 2) => void;
  disabled: boolean;
}) {
  const { t, locale } = useLocale(),
    tr = (es: string, en: string) => (locale === "es" ? es : en);
  const money = (v: string) =>
    formatMoney(v, form.currency || form.source?.currency || "EUR", locale);
  const date = (v?: string) =>
    v && !Number.isNaN(Date.parse(v))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(v))
      : "—";
  const edit = (step: 0 | 1 | 2, label: string) => (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      onClick={() => onEdit(step)}
    >
      {label}
    </Button>
  );
  return (
    <>
      <section className="review-information">
        <header>
          <h3>{t("client")}</h3>
          {edit(0, tr("Editar cliente", "Edit client"))}
        </header>
        <strong>
          {clientName ||
            (form.source ? documentClient(form.source) : form.clientId) ||
            "—"}
        </strong>
        <header>
          <h3>{t("detailDates")}</h3>
          {edit(1, tr("Editar fechas", "Edit dates"))}
        </header>
        <dl className="review-info-grid">
          <div>
            <dt>{t("date")}</dt>
            <dd>{date(form.issueDate)}</dd>
          </div>
          {form.localDueDate && (
            <div>
              <dt>{t("detailDue")}</dt>
              <dd>
                {date(form.localDueDate)} <small>{t("invoiceDueLocal")}</small>
              </dd>
            </div>
          )}
          <div>
            <dt>{t("invoiceCurrency")}</dt>
            <dd>{form.currency || form.source?.currency || "EUR"}</dd>
          </div>
          <div>
            <dt>{t("status")}</dt>
            <dd>{form.source?.status === "draft" || !form.source ? tr("Borrador", "Draft") : t(form.source.status)}</dd>
          </div>
        </dl>
      </section>
      <section className="review-concepts">
        <header>
          <h3>{t("docLines")}</h3>
          {edit(2, tr("Editar líneas", "Edit lines"))}
        </header>
        {(kind === "invoice" &&
        ["date", "unit", "custom"].includes(form.groupingMode || "")
          ? derivedInvoiceLines(
              form.lines,
              form.groupingMode as "date" | "unit" | "custom",
            )
          : form.lines
        ).map((line) => {
          const type = String(line.raw.type || "item");
          const concepts = Array.isArray(line.raw.conceptItems)
            ? line.raw.conceptItems.filter(
                (v) => typeof v === "string" && v.trim(),
              )
            : [];
          const title =
            line.raw.groupKind === "date" &&
            validDate(String(line.raw.groupValue))
              ? new Intl.DateTimeFormat(locale, {
                  dateStyle: "long",
                  timeZone: "UTC",
                }).format(new Date(String(line.raw.groupValue)))
              : concepts.length
                ? concepts.join(" · ")
                : String(
                    line.raw.title ||
                      line.description ||
                      line.raw.text ||
                      line.raw.name ||
                      "",
                  );
          const details =
            line.description.trim() !== title.trim() ? line.description : "";
          const financial = kind === "receipt" || type === "item";
          return (
            <article
              className="review-concept"
              key={line.key}
              data-group={["section", "subsection"].includes(type) || undefined}
              data-member={!!line.raw.parentGroupId || undefined}
            >
              <strong>{title || "—"}</strong>
              {details && <p>{details}</p>}
              {!!line.raw.conceptTitle && (
                <small>
                  {t("invoiceProperty")}: {String(line.raw.conceptTitle)}
                </small>
              )}
              {financial && (
                <div className="review-concept-amount">
                  <span>
                    {new Intl.NumberFormat(locale, {
                      maximumFractionDigits: 4,
                    }).format(Number(line.quantity))}{" "}
                    × {money(line.price)}
                  </span>
                  {kind !== "receipt" && (
                    <span>
                      {t("invoiceVat")}{" "}
                      {new Intl.NumberFormat(locale).format(Number(line.tax))}%
                    </span>
                  )}
                  {Number(line.discount) > 0 && (
                    <span>
                      {t("docDiscount")}{" "}
                      {new Intl.NumberFormat(locale).format(
                        Number(line.discount),
                      )}
                      %
                    </span>
                  )}
                </div>
              )}
              {type === "checklist" && Array.isArray(line.raw.items) && (
                <ul>
                  {line.raw.items.map((item, index) => (
                    <li key={index}>
                      {item.checked ? "✓" : "○"} {String(item.text || "")}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </section>
      {form.notes && (
        <section className="review-notes">
          <h3>{t("docNotes")}</h3>
          <p>{form.notes}</p>
        </section>
      )}
      <DocumentFinancialSummary form={form} kind={kind} dirty={dirty} />
      {Number(form.source?.discountAmount) > 0 ||
      Number(form.source?.discountPercent) > 0 ? (
        <p className="review-chip">
          {t("docDiscount")}:{" "}
          {Number(form.source?.discountAmount) > 0
            ? money(String(form.source?.discountAmount))
            : `${form.source?.discountPercent}%`}
        </p>
      ) : null}
      <details className="review-help">
        <summary>
          {tr("Información del documento", "Document information")}
        </summary>
        <p>
          {t("docScope")} <a href={flutterUrl}>{t("legacy")} ↗</a>
        </p>
      </details>
    </>
  );
}
export function DocumentReviewFooter({ children }: { children: ReactNode }) {
  return <footer className="document-review-footer" data-toast-avoid>{children}</footer>;
}
