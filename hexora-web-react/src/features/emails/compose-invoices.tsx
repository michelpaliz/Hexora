import { confirmMessage } from "@/components/confirmation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { Button } from "@/components/ui/button";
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

export function ComposeInvoices({ m, control }: { m: ReturnType<typeof useMailDraft>; control: ReturnType<typeof useComposeInvoices> }) {
  const { text } = m;
  const [search, setSearch] = useState("");
  const { ids, invoices, clients, selected } = control;
  const step = Number(m.values.invoicePickerStep || 0);
  const [customerSearch, setCustomerSearch] = useState("");
  const hideInactive = m.values.hideInactive !== "false";
  const customers = (clients.data || []).filter(row => (!hideInactive || row.isActive !== false) && `${row.name} ${recipientEmail(row)}`.toLocaleLowerCase().includes(customerSearch.toLocaleLowerCase()));
  const visible = (invoices.data || []).filter(row => row.status === "issued" && (!m.values.invoiceClient || row.clientId === m.values.invoiceClient) && `${row.invoiceNumber} ${row.clientName}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const remove = (id: string) => m.change({ invoiceIds: JSON.stringify(ids.filter(value => value !== id)) });
  if (!control.allowed && !ids.length) return null;
  return <section className="mail-invoice-picker">
    <h3>{text("Attach invoices", "Adjuntar facturas")}</h3>
    <nav className="mail-picker-steps" aria-label={text("Invoice attachment steps", "Pasos para adjuntar facturas")}>
      {[text("Customer", "Cliente"), text("Documents", "Documentos"), text("Review", "Revisar")].map((label, index) => <Button key={label} variant="ghost" aria-current={step === index ? "step" : undefined} disabled={index > step} onClick={() => m.change({ invoicePickerStep: String(index) })}>{index + 1} {label}</Button>)}
    </nav>
    {control.open && control.allowed && <div>
      {step === 0 && <>
        <input type="search" aria-label={text("Search customers", "Buscar clientes")} placeholder={text("Search customers…", "Buscar clientes…")} value={customerSearch} onChange={event => setCustomerSearch(event.target.value)} />
        <label className="mail-check"><input type="checkbox" checked={hideInactive} onChange={event => m.change({ hideInactive: String(event.target.checked) })} />{text("Hide inactive customers", "Ocultar clientes inactivos")}</label>
        <div className="mail-customer-list">
          {customers.map(client => <button type="button" className="mail-customer-row" key={client.id} aria-pressed={m.values.invoiceClient === client.id} onClick={async () => {
            const email = recipientEmail(client);
            if (m.values.to?.trim() && email !== m.values.to && !(await confirmMessage(text("Replace the current To recipients with this customer's email?", "¿Sustituir los destinatarios actuales por el correo de este cliente?"), "replace"))) return;
            m.change({ to: z.email().safeParse(email).success ? email : "", invoiceClient: client.id });
          }}>
            <span className="mail-customer-initial" aria-hidden="true">{Array.from(client.name)[0]}</span><span><strong>{client.name}</strong><small>{recipientEmail(client) || text("No registered email — enter it manually", "Sin correo registrado — introdúcelo manualmente")}</small></span>
          </button>)}
          {clients.isSuccess && !customers.length && <p>{text("No customers match.", "No hay clientes que coincidan.")}</p>}
        </div>
      </>}
      {step === 1 && <>
      <label>{text("Search issued invoices", "Buscar facturas emitidas")}<input value={search} onChange={event => setSearch(event.target.value)} /></label>
      <p>{text("Select up to 25 issued invoices. PDFs are generated by the existing invoice service. Check the recipient for every attachment.", "Selecciona hasta 25 facturas emitidas. El servicio existente genera los PDF. Revisa el destinatario de cada adjunto.")}</p>
      <div className="mail-invoice-options">
        {invoices.isSuccess && !visible.length && <p>{text("No issued invoices match.", "No hay facturas emitidas que coincidan.")}</p>}
        {visible.map(row => <label key={row.id} className="mail-check">
          <input type="checkbox" checked={ids.includes(row.id)} disabled={inProgress(row) || (!ids.includes(row.id) && ids.length >= 25)} onChange={event => event.target.checked ? m.change({ invoiceIds: JSON.stringify([...ids, row.id]) }) : remove(row.id)} />
          {row.invoiceNumber || row.id} · {row.clientName} · {formatMoney(row.total, row.currency || "EUR", m.locale)}
        </label>)}
      </div>
      </>}
      <Button variant="ghost" disabled={invoices.isFetching || clients.isFetching} onClick={() => { void invoices.refetch(); void clients.refetch(); }}>{text("Refresh customers and invoices", "Actualizar clientes y facturas")}</Button>
      {invoices.isFetching || clients.isFetching ? <p role="status">{text("Loading…", "Cargando…")}</p> : null}
      {(invoices.isError || clients.isError) && <p role="alert">{text("Could not load customers or invoices.", "No se pudieron cargar clientes o facturas.")} <Button variant="ghost" onClick={() => { void invoices.refetch(); void clients.refetch(); }}>{m.t("retry")}</Button></p>}
    </div>}
    {step === 2 && <div>
      <p>{text("To", "Para")}: {m.values.to || text("Enter a recipient before sending.", "Introduce un destinatario antes de enviar.")}</p>
      <h3>{text("Invoice attachments", "Facturas adjuntas")} ({ids.length})</h3>
      {ids.map(id => { const row = selected.find(item => item.id === id); return <div key={id}>
        {row && control.allowed ? <SendingAttachment scope={m.scope} id={id} number={row.invoiceNumber || id} /> : <p>{id}</p>}
        {row && <p>{row.clientName}</p>}
        <Button variant="ghost" aria-label={`${text("Remove invoice", "Quitar factura")} ${row?.invoiceNumber || id}`} onClick={() => remove(id)}>{text("Remove", "Quitar")}</Button>
      </div>; })}
      {!control.valid && <p role="alert">{text("Some invoices are unavailable or no longer eligible. Refresh or remove them before sending.", "Algunas facturas no están disponibles o ya no se pueden enviar. Actualiza o quítalas antes de enviar.")}</p>}
    </div>}
    <footer className="mail-picker-footer">
      <Button variant="secondary" disabled={step === 0} onClick={() => m.change({ invoicePickerStep: String(step - 1) })}>{text("Back", "Atrás")}</Button>
      {step < 2 && <Button disabled={step === 0 ? !m.values.invoiceClient : !ids.length || !control.valid} onClick={() => m.change({ invoicePickerStep: String(step + 1) })}>{text("Continue", "Continuar")}</Button>}
    </footer>
  </section>;
}
