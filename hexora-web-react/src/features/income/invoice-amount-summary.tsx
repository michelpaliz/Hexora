import { useLocale } from "@/i18n";
import { formatMoney } from "@/features/invoices/summary";
import type { DocumentForm } from "./document-contracts";
import { invoiceDraftAmounts } from "./invoice-draft-totals";
export function InvoiceAmountSummary({ form }: { form: DocumentForm }) {
  const { t, locale } = useLocale();
  const currency = form.currency || form.source?.currency || "EUR";
  const confirmed =
    !!form.source &&
    !form.linesDirty &&
    form.source.currency === currency &&
    form.source.totals?.subtotal != null &&
    form.source.totals?.taxTotal != null;
  const totals = confirmed ? form.source?.totals : invoiceDraftAmounts(form);
  const money = (value: string | number | null | undefined) =>
    formatMoney(value ?? null, currency, locale);
  return (
    <div className="invoice-footer-amounts">
      <small>{confirmed ? (locale === "es" ? "Importes guardados" : "Saved amounts") : t("invoiceEstimate")}</small>
      <span>
        {t("invoiceBase")} <b>{money(totals?.subtotal)}</b>
      </span>
      <span>
        {t("invoiceVat")} <b>{money(totals?.taxTotal)}</b>
      </span>
      <span>
        {t("invoiceTotal")} <strong>{money(totals?.total)}</strong>
      </span>
    </div>
  );
}
