import "./invoice-dates.css";
import { CalendarDays, Coins, LockKeyhole } from "lucide-react";
import { useLocale } from "@/i18n";
import { type DocumentForm } from "./document-contracts";

export function InvoiceDates({
  kind = "invoice",
  form,
  change,
}: {
  kind?: "invoice" | "quotation" | "receipt";
  form: DocumentForm;
  change: (patch: Partial<DocumentForm>) => void;
}) {
  const { t, locale } = useLocale();
  const invalidDue =
    !!form.localDueDate &&
    !!form.issueDate &&
    form.localDueDate < form.issueDate;
  return (
    <div className="invoice-terms">
      <header className="invoice-terms-heading">
        <span>
          <CalendarDays aria-hidden="true" size={22} />
        </span>
        <div>
          <h3>{t("invoiceTermsTitle")}</h3>
          <p>{kind === "receipt" ? (locale === "es" ? "Define la fecha del recibo antes de añadir sus conceptos." : "Set the receipt date before adding its lines.") : t(kind === "quotation" ? "quotationTermsIntro" : "invoiceTermsIntro")}</p>
        </div>
      </header>
      <div className="invoice-terms-fields">
        {kind !== "receipt" && <label className="invoice-currency">
          {t("invoiceCurrency")}
          <span>
            <Coins size={22} aria-hidden="true" />
            <input
              aria-label={t("invoiceCurrency")}
              value={form.currency ?? "EUR"}
              maxLength={3}
              pattern="[A-Z]{3}"
              required
              autoCapitalize="characters"
              spellCheck={false}
              onChange={(event) =>
                change({ currency: event.target.value.toUpperCase() })
              }
              aria-describedby="invoice-currency-help"
            />
          </span>
          <small id="invoice-currency-help">{t("invoiceCurrencyHelp")}</small>
        </label>}
        <label className="invoice-date-field">
          <CalendarDays size={20} aria-hidden="true" />
          <span>
            {t(kind !== "invoice" ? "date" : "invoiceIssueDate")}
            <input
              aria-label={t("date")}
              type="date"
              required
              value={form.issueDate}
              onChange={(event) => change({ issueDate: event.target.value })}
            />
          </span>
        </label>
        {kind === "invoice" && <label className="invoice-date-field">
          <CalendarDays size={20} aria-hidden="true" />
          <span>
            {t("detailDue")} <small>{t("invoiceOptional")}</small>
            <input
              aria-label={t("detailDue")}
              type="date"
              min={form.issueDate || undefined}
              value={form.localDueDate || ""}
              aria-invalid={invalidDue}
              aria-describedby="invoice-due-help"
              onChange={(event) => change({ localDueDate: event.target.value })}
            />
          </span>
        </label>}
      </div>
      {kind === "invoice" && <p id="invoice-due-help" className="invoice-terms-help">
        {t("invoiceDueLocal")}
      </p>}
      {invalidDue && <p role="alert">{t("invoiceDueInvalid")}</p>}
      {kind === "invoice" && form.source?.status !== "issued" && <section className="invoice-team-note">
        <header><LockKeyhole size={18} aria-hidden="true" /><h3>{locale === "es" ? "Nota para el equipo" : "Team note"}</h3><span>{locale === "es" ? "Interna" : "Internal"}</span></header>
        <p id="invoice-team-note-help">{locale === "es" ? "Solo para usuarios con acceso a esta factura. Se guarda con el borrador y no aparece en el PDF ni en el correo al cliente." : "For users with access to this invoice. Saved with the draft; excluded from the PDF and customer email."}</p>
        <label htmlFor="invoice-team-note">{locale === "es" ? "Indicaciones internas (opcional)" : "Internal instructions (optional)"}</label>
        <textarea id="invoice-team-note" rows={3} maxLength={1000} value={form.internalNotes || ""} aria-describedby="invoice-team-note-help invoice-team-note-count" placeholder={locale === "es" ? "Ej.: Confirmar los materiales con el encargado antes de enviar." : "E.g. Confirm materials with the supervisor before sending."} onChange={event => change({ internalNotes: event.target.value })} />
        <small id="invoice-team-note-count">{(form.internalNotes || "").length}/1000</small>
      </section>}

    </div>
  );
}
