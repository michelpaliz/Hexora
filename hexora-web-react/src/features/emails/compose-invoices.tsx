import { confirmMessage } from "@/components/confirmation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Check, RefreshCw, Search } from "lucide-react";
import { CompactStepper } from "@/components/compact-stepper";
import { DocumentList } from "@/components/document-list";
import { SendingAttachment } from "@/features/income/sending-attachment";
import { parseSendingInvoices, recipientSchema, recipientEmail, inProgress } from "@/features/income/sending-contracts";
import { formatMoney } from "@/features/invoices/summary";
import { useMailDraft } from "./use-mail";

export function useComposeInvoices(m: ReturnType<typeof useMailDraft>, enabled: boolean) {
  const { canRead, canWriteDocuments } = useBusiness();
  const open = m.values.composeMode === "selective";
  const setOpen = (value: boolean) => m.change({ composeMode: value ? "selective" : "manual" });
  const allowed = canRead && canWriteDocuments;
  const ids = z.array(z.string()).parse(JSON.parse(m.values.invoiceIds || "[]"));
  const invoices = useQuery({
    queryKey: ["business", m.scope, "mail", "compose-invoices"],
    enabled: enabled && allowed && (open || ids.length > 0), retry: false,
    queryFn: async ({ signal }) => parseSendingInvoices(await m.api.request(`/invoices/group/${encodeURIComponent(m.groupId)}`, { signal }), m.groupId),
  });
  const clients = useQuery({
    queryKey: ["business", m.scope, "mail", "compose-clients"],
    enabled: enabled && allowed && open, retry: false,
    queryFn: async ({ signal }) => {
      const all: z.infer<typeof recipientSchema>[] = [];
      for (let skip = 0; ; skip += 100) {
        const rows = z.array(recipientSchema).parse(await m.api.request(`/clients?${new URLSearchParams({ groupId: m.groupId, skip: String(skip), limit: "100" })}`, { signal }));
        if (rows.some(row => row.groupId !== m.groupId)) throw new Error("Business mismatch");
        all.push(...rows);
        if (rows.length < 100) return all;
      }
    },
  });
  const selected = (invoices.data || []).filter(row => ids.includes(row.id));
  const valid = !ids.length || (allowed && invoices.isSuccess && selected.length === ids.length && ids.length <= 25 && selected.every(row => row.status === "issued" && !inProgress(row)));
  return { allowed, open, setOpen, ids, invoices, clients, selected, valid };
}

export function ComposeInvoices({ m, control, attachmentCount }: {
  m: ReturnType<typeof useMailDraft>;
  control: ReturnType<typeof useComposeInvoices>;
  /** Ordinary files attached in the composer, shown in the review summary. */
  attachmentCount: number;
}) {
  const { text, values: v } = m;
  const [search, setSearch] = useState("");
  const { ids, invoices, clients, selected } = control;
  const step = Number(v.invoicePickerStep || 0);
  const [customerSearch, setCustomerSearch] = useState("");
  const hideInactive = v.hideInactive !== "false";
  const customers = (clients.data || []).filter(row => (!hideInactive || row.isActive !== false) && `${row.name} ${recipientEmail(row)}`.toLocaleLowerCase().includes(customerSearch.toLocaleLowerCase()));
  const visible = (invoices.data || []).filter(row => row.status === "issued" && (!v.invoiceClient || row.clientId === v.invoiceClient) && `${row.invoiceNumber} ${row.clientName}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  // Invoices remain where the user left them; ones for another customer are flagged, never dropped silently.
  const foreign = selected.filter(row => v.invoiceClient && row.clientId && row.clientId !== v.invoiceClient);
  const remove = (id: string) => m.change({ invoiceIds: JSON.stringify(ids.filter(value => value !== id)) });
  const toggle = (id: string) => ids.includes(id) ? remove(id) : m.change({ invoiceIds: JSON.stringify([...ids, id]) });
  const loading = invoices.isFetching || clients.isFetching;
  const refresh = () => { void invoices.refetch(); void clients.refetch(); };
  async function chooseCustomer(client: z.infer<typeof recipientSchema>) {
    if (v.invoiceClient === client.id) return;
    const email = recipientEmail(client);
    const replacesTo = !!v.to?.trim() && email !== v.to;
    const others = selected.filter(row => row.clientId && row.clientId !== client.id);
    if (replacesTo || others.length) {
      const parts = [
        replacesTo ? text("replace the current To recipients with this customer's email", "sustituir los destinatarios de Para por el correo de este cliente") : "",
        others.length ? text(`remove ${others.length} invoice(s) from the previous customer (${others.map(row => row.invoiceNumber || row.id).join(", ")})`, `quitar ${others.length} factura(s) del cliente anterior (${others.map(row => row.invoiceNumber || row.id).join(", ")})`) : "",
      ].filter(Boolean);
      if (!(await confirmMessage(`${text("Change customer and", "¿Cambiar de cliente y")} ${parts.join(text(" and ", " y "))}${text("?", "?")}`, "replace"))) return;
    }
    m.change({
      to: z.email().safeParse(email).success ? email : replacesTo ? "" : v.to || "",
      invoiceClient: client.id,
      ...(others.length ? { invoiceIds: JSON.stringify(ids.filter(id => !others.some(row => row.id === id))) } : {}),
    });
  }
  if (!control.allowed && !ids.length) return null;
  const canContinue = step === 0 ? !!v.invoiceClient : !!ids.length && control.valid;
  const copies = [v.cc, v.bcc].filter(value => value?.trim());
  return <section className="mail-invoice-picker" data-step={step}>
    <h3 className="sr-only">{text("Attach invoices", "Adjuntar facturas")}</h3>
    <div className="mail-picker-progress">
      <CompactStepper
        label={text("Invoice attachment steps", "Pasos para adjuntar facturas")}
        current={step}
        steps={[text("Customer", "Cliente"), text("Documents", "Documentos"), text("Review", "Revisar")].map((label, index) => ({
          label,
          // Forward only to steps whose requirements are already met; back is always allowed.
          disabled: index > step && (index === 1 ? !v.invoiceClient : !ids.length || !control.valid || !v.invoiceClient),
        }))}
        onSelect={(index) => m.change({ invoicePickerStep: String(index) })}
      />
      {step < 2 && control.allowed && <Button
        variant="ghost"
        size="icon"
        className="mail-picker-refresh"
        aria-label={text("Refresh customers and invoices", "Actualizar clientes y facturas")}
        title={text("Refresh customers and invoices", "Actualizar clientes y facturas")}
        disabled={loading}
        onClick={refresh}
      >
        <RefreshCw size={16} aria-hidden="true" data-spinning={loading || undefined} />
      </Button>}
    </div>
    {loading && <p className="mail-picker-status" role="status">{text("Loading…", "Cargando…")}</p>}
    {(invoices.isError || clients.isError) && <p className="mail-picker-alert" role="alert">{text("Could not load customers or invoices.", "No se pudieron cargar clientes o facturas.")} <Button variant="ghost" onClick={refresh}>{m.t("retry")}</Button></p>}
    {control.open && control.allowed && step === 0 && <div className="mail-picker-step" data-motion-key="mail-step-0">
      <div className="mail-picker-filters">
        <label className="search mail-picker-search">
          <Search size={16} aria-hidden="true" />
          <input type="search" aria-label={text("Search customers", "Buscar clientes")} placeholder={text("Search customers…", "Buscar clientes…")} value={customerSearch} onChange={event => setCustomerSearch(event.target.value)} />
        </label>
        <label className="mail-check"><input type="checkbox" checked={hideInactive} onChange={event => m.change({ hideInactive: String(event.target.checked) })} />{text("Hide inactive customers", "Ocultar clientes inactivos")}</label>
      </div>
      <div className="mail-customer-list">
        {customers.map(client => {
          const email = recipientEmail(client);
          return <button type="button" className="mail-customer-row" key={client.id} aria-pressed={v.invoiceClient === client.id} onClick={() => void chooseCustomer(client)}>
            <span className="mail-customer-initial" aria-hidden="true">{Array.from(client.name)[0]}</span>
            <span className="mail-customer-copy"><strong>{client.name}</strong><small data-missing={!email || undefined}>{email || text("No registered email — enter it manually before sending", "Sin correo registrado — introdúcelo manualmente antes de enviar")}</small></span>
            <span className="mail-customer-check" aria-hidden="true">{v.invoiceClient === client.id && <Check size={18} />}</span>
          </button>;
        })}
        {clients.isSuccess && !customers.length && <p className="mail-picker-empty">{text("No customers match.", "No hay clientes que coincidan.")}</p>}
      </div>
    </div>}
    {control.open && control.allowed && step === 1 && <div className="mail-picker-step" data-motion-key="mail-step-1">
      <div className="mail-picker-filters">
        <label className="search mail-picker-search">
          <Search size={16} aria-hidden="true" />
          <input aria-label={text("Search issued invoices", "Buscar facturas emitidas")} placeholder={text("Search issued invoices…", "Buscar facturas emitidas…")} value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <p className="mail-picker-count" role="status">{text(`${ids.length} of 25 selected`, `${ids.length} de 25 seleccionadas`)}</p>
      </div>
      <p className="mail-picker-hint">{text("Issued invoices for the selected customer. PDFs are generated by the existing invoice service.", "Facturas emitidas del cliente seleccionado. El servicio existente genera los PDF.")}</p>
      {invoices.isSuccess && !visible.length ? <p className="mail-picker-empty">{text("No issued invoices match.", "No hay facturas emitidas que coincidan.")}</p> : (
        <DocumentList
          className="mail-invoice-options"
          label={text("Issued invoices", "Facturas emitidas")}
          selectedIds={ids}
          items={visible.map(row => {
            const amount = formatMoney(row.total, row.currency || "EUR", m.locale);
            return {
              id: row.id,
              label: `${row.invoiceNumber || row.id} · ${row.clientName} · ${amount}`,
              title: row.invoiceNumber || row.id,
              subtitle: row.clientName,
              meta: row.issueDate ? new Intl.DateTimeFormat(m.locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(row.issueDate)) : undefined,
              amount,
              badges: inProgress(row)
                ? <span className="status-badge">{text("Sending in progress", "Envío en curso")}</span>
                : <span className="status-badge" data-status="issued">{text("Issued", "Emitida")}</span>,
              disabled: inProgress(row) || (!ids.includes(row.id) && ids.length >= 25),
            };
          })}
          onToggle={toggle}
          onOpen={(id) => { const row = visible.find(item => item.id === id); if (row && !inProgress(row) && (ids.includes(id) || ids.length < 25)) toggle(id); }}
          toggleLabel={item => item.label}
        />
      )}
    </div>}
    {step === 2 && <div className="mail-picker-step mail-review" data-motion-key="mail-step-2">
      <dl className="mail-review-summary">
        <div><dt>{text("To", "Para")}</dt><dd data-missing={!v.to?.trim() || undefined}>{v.to?.trim() || text("Enter a recipient before sending.", "Introduce un destinatario antes de enviar.")}</dd></div>
        {copies.length > 0 && <div><dt>{text("Cc/Bcc", "Cc/Cco")}</dt><dd>{copies.join(", ")}</dd></div>}
        <div><dt>{text("Subject", "Asunto")}</dt><dd data-missing={!v.subject?.trim() || undefined}>{v.subject?.trim() || text("No subject yet", "Sin asunto todavía")}</dd></div>
        <div><dt>{text("Attachments", "Adjuntos")}</dt><dd>{text(`${ids.length} invoice PDF(s)${attachmentCount ? ` · ${attachmentCount} file(s)` : ""}`, `${ids.length} PDF de factura${attachmentCount ? ` · ${attachmentCount} archivo(s)` : ""}`)}</dd></div>
      </dl>
      <h3 className="mail-review-heading">{text("Invoice attachments", "Facturas adjuntas")} ({ids.length})</h3>
      <ul className="mail-review-documents">
        {ids.map(id => {
          const row = selected.find(item => item.id === id);
          const other = foreign.some(item => item.id === id);
          return <li key={id} data-foreign={other || undefined}>
            {row && control.allowed ? <SendingAttachment scope={m.scope} id={id} number={row.invoiceNumber || id} /> : <span>{id}</span>}
            {row && <small>{row.clientName}{row.total != null ? ` · ${formatMoney(row.total, row.currency || "EUR", m.locale)}` : ""}</small>}
            {other && <small className="mail-review-warning"><AlertTriangle size={13} aria-hidden="true" />{text("Belongs to a different customer", "Pertenece a otro cliente")}</small>}
            <Button variant="ghost" aria-label={`${text("Remove invoice", "Quitar factura")} ${row?.invoiceNumber || id}`} onClick={() => remove(id)}>{text("Remove", "Quitar")}</Button>
          </li>;
        })}
      </ul>
      {!control.valid && <p className="mail-picker-alert" role="alert">{text("Some invoices are unavailable or no longer eligible. Refresh or remove them before sending.", "Algunas facturas no están disponibles o ya no se pueden enviar. Actualiza o quítalas antes de enviar.")}</p>}
    </div>}
    <footer className="mail-picker-footer" data-toast-avoid>
      <Button variant="secondary" disabled={step === 0} onClick={() => m.change({ invoicePickerStep: String(step - 1) })}>{text("Back", "Atrás")}</Button>
      {step < 2 && <Button disabled={!canContinue} onClick={() => m.change({ invoicePickerStep: String(step + 1) })}>{text("Continue", "Continuar")}</Button>}
    </footer>
  </section>;
}
