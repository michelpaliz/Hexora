import { useState } from "react";
import { Check, ChevronDown, FileText, Mail, MapPin, Phone } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "@/i18n";
import { api } from "@/services/api";
import { clientSchema } from "@/features/clients/contracts";
import { formatMoney } from "@/features/invoices/summary";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import {
  documentId,
  documentNumber,
  parseDocument,
} from "./document-contracts";

export function InvoiceClientContext({
  clientId,
  groupId,
  scope,
}: {
  clientId: string;
  groupId: string;
  scope: string;
}) {
  const { t, locale } = useLocale();
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(0);
  const client = useQuery({
    queryKey: ["business", scope, "wizard-client", clientId],
    queryFn: async ({ signal }) => {
      const value = clientSchema.parse(
        await api.request(`/clients/${encodeURIComponent(clientId)}`, {
          signal,
        }),
      );
      if (value.groupId !== groupId || value.id !== clientId)
        throw new Error("Client scope mismatch");
      return value;
    },
  });
  const invoices = useQuery({
    queryKey: ["business", scope, "wizard-invoices"],
    queryFn: async ({ signal }) => {
      const data = await api.request<unknown>(
        `/invoices/group/${encodeURIComponent(groupId)}`,
        { signal },
      );
      if (!Array.isArray(data)) throw new Error("Invalid invoice list");
      return data.map((value) => parseDocument(value, groupId));
    },
  });
  const issued = (invoices.data || []).filter(
    (invoice) => invoice.clientId === clientId && invoice.status === "issued",
  );
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const current = issued.filter((invoice) =>
    invoice.issueDate?.startsWith(month),
  );
  const rows = [...(history ? issued : current)].sort((a, b) =>
    (b.issueDate || "").localeCompare(a.issueDate || ""),
  );
  return (
    <div className="invoice-client-context">
      <div>
        {client.isPending ? (
          <State>{t("loading")}</State>
        ) : client.isError ? (
          <State error>
            {t("error")}
            <Button type="button" onClick={() => void client.refetch()}>
              {t("retry")}
            </Button>
          </State>
        ) : (
          <>
            <div className="invoice-client-identity">
              <span className="invoice-client-avatar" aria-hidden="true">{client.data.name.trim().slice(0, 1).toLocaleUpperCase(locale)}</span>
              <div><p className="invoice-client-selected"><Check size={14} aria-hidden="true" />{t("invoiceSelectedClient")}</p><h3>{client.data.name}</h3>
              <p>{[client.data.billing?.legalName, client.data.billing?.taxId].filter(Boolean).join(" · ") || t("invoiceNoBillingDetails")}</p></div>
            </div>
            <details className="invoice-contact-details">
              <summary>{t("wizardClientDetails")}<ChevronDown size={18} aria-hidden="true" /></summary>
              {client.data.contact?.email && <p><Mail size={16} aria-hidden="true" /><span>{client.data.contact.email}</span></p>}
              {client.data.contact?.phone && <p><Phone size={16} aria-hidden="true" /><span>{client.data.contact.phone}</span></p>}
              {[client.data.billing?.addressStreet, client.data.billing?.addressExtra, client.data.billing?.addressCity, client.data.billing?.addressProvince, client.data.billing?.addressPostalCode, client.data.billing?.addressCountry].some(Boolean) && <p><MapPin size={16} aria-hidden="true" /><span>
                {[
                  client.data.billing?.addressStreet,
                  client.data.billing?.addressExtra,
                  client.data.billing?.addressCity,
                  client.data.billing?.addressProvince,
                  client.data.billing?.addressPostalCode,
                  client.data.billing?.addressCountry,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span></p>}
              {!client.data.contact?.email && !client.data.contact?.phone && !client.data.billing?.addressStreet && !client.data.billing?.addressCity && <p>{t("invoiceNoContactDetails")}</p>}
            </details>
          </>
        )}
      </div>
      <div>
        <h3 className="invoice-history-title"><FileText size={18} aria-hidden="true" />{t("invoiceClientActivity")}</h3>
        <div className="actions invoice-history-filters" aria-label={t("detailHistory")}>
          <Button
            type="button"
            variant={history ? "ghost" : "secondary"}
            aria-pressed={!history}
            onClick={() => {
              setHistory(false);
              setPage(0);
            }}
          >
            {t("wizardMonth")} {invoices.isSuccess ? `(${current.length})` : ""}
          </Button>
          <Button
            type="button"
            variant={history ? "secondary" : "ghost"}
            aria-pressed={history}
            onClick={() => {
              setHistory(true);
              setPage(0);
            }}
          >
            {t("detailHistory")} {invoices.isSuccess ? `(${issued.length})` : ""}
          </Button>
        </div>
        {invoices.isPending ? (
          <State>{t("loading")}</State>
        ) : invoices.isError ? (
          <State error>
            {t("error")}
            <Button type="button" onClick={() => void invoices.refetch()}>
              {t("retry")}
            </Button>
          </State>
        ) : rows.length ? (
          <>
            {rows.slice(page * 10, page * 10 + 10).map((invoice) => (
              <div className="invoice-history-row" key={documentId(invoice)}>
                <strong>{documentNumber(invoice)}</strong>
                <span>{invoice.issueDate?.slice(0, 10)}</span>
                <span>
                  {formatMoney(
                    invoice.totals?.total ?? invoice.total ?? null,
                    invoice.currency,
                    locale,
                  )}
                </span>
              </div>
            ))}
            {rows.length > 10 && (
              <div className="actions">
                <Button
                  type="button"
                  disabled={!page}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {t("previous")}
                </Button>
                <Button
                  type="button"
                  disabled={(page + 1) * 10 >= rows.length}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("next")}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="invoice-history-empty"><FileText size={28} aria-hidden="true" /><h4>{t("wizardNoInvoices")}</h4><p>{t("invoiceHistoryHint")}</p>
            {!history && issued.length > 0 && <Button type="button" variant="secondary" onClick={() => { setHistory(true); setPage(0); }}>{t("invoiceViewHistory")}</Button>}
          </div>
        )}
      </div>
    </div>
  );
}
