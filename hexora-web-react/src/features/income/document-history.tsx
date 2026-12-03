import { z } from "zod";
import { Pencil, ChevronDown } from "lucide-react";
import { useLocale } from "@/i18n";

const changeSchema = z.object({
  field: z.string().optional(), path: z.string().optional(),
  oldValue: z.unknown().optional(), newValue: z.unknown().optional(),
  added: z.unknown().optional(), removed: z.unknown().optional(), modified: z.unknown().optional(),
});
export const historySchema = z.object({
  invoiceId: z.string().optional(), receiptId: z.string().optional(), presupuestoId: z.string().optional(),
  history: z.array(changeSchema.extend({
    id: z.string().nullish(), _id: z.string().nullish(),
    changedAt: z.string().nullish(), createdAt: z.string().nullish(),
    reason: z.string().nullish(), eventType: z.string().nullish(), action: z.string().nullish(), type: z.string().nullish(),
    user: z.object({name:z.string().nullish(),userName:z.string().nullish()}).nullish(),
    userName: z.string().nullish(), changedByName: z.string().nullish(),
    changedFields: z.array(z.string()).nullish(), changes: z.array(changeSchema).nullish(),
    fromVersion: z.number().nullish(), previousVersion: z.number().nullish(), toVersion: z.number().nullish(), version: z.number().nullish(),
  })),
});
type Entry = z.infer<typeof historySchema>["history"][number];
const labels: Record<string, [string,string]> = {
  blocks:["Conceptos","Concepts"], lines:["Líneas","Lines"], notes:["Notas","Notes"], description:["Descripción","Description"],
  issueDate:["Fecha de emisión","Issue date"], dueDate:["Fecha de vencimiento","Due date"], totals:["Totales","Totals"], total:["Total","Total"],
  subtotal:["Base imponible","Taxable base"], taxTotal:["IVA","VAT"], taxRate:["IVA","VAT"], currency:["Moneda","Currency"],
  quantity:["Cantidad","Quantity"], qty:["Cantidad","Quantity"], unitPrice:["Precio unitario","Unit price"],
  discountAmount:["Descuento fijo","Fixed discount"], discountPercent:["Descuento porcentual","Discount percentage"],
  status:["Estado","Status"], paymentStatus:["Estado de pago","Payment status"], deliveryStatus:["Estado de envío","Delivery status"],
  clientId:["Cliente","Client"], clientSnapshot:["Datos fiscales del cliente","Client billing details"], issuerSnapshot:["Datos del emisor","Issuer details"],
  appearanceSnapshot:["Diseño del documento","Document appearance"],
};
export function DocumentHistory({ entries, document }: {entries: Entry[]; document: "invoice" | "receipt" | "quotation" | "proposal"}) {
  const {locale} = useLocale();
  const es = locale === "es";
  const tr = (spanish: string, english: string) => es ? spanish : english;
  const fieldLabel = (field: string) => {
    const parts = field.replace(/\[\d+\]/g, "").split(".");
    return (labels[parts.at(-1)!] || labels[parts[0]])?.[es ? 0 : 1] || field;
  };
  const value = (raw: unknown): string => raw == null || raw === "" ? tr("No establecido","Not set") : typeof raw === "object" ? JSON.stringify(raw, null, 2) : String(raw);
  const title = (entry: Entry) => {
    const event = (entry.eventType || entry.action || entry.type || "").toLowerCase();
    const noun = {invoice:tr("Factura","Invoice"),receipt:tr("Recibo","Receipt"),quotation:tr("Presupuesto","Quotation"),proposal:tr("Propuesta","Proposal")}[document];
    const feminine = document === "invoice" || document === "proposal";
    if (event.includes("pay")) return tr("Pago registrado","Payment recorded");
    const verb = event.includes("creat") ? tr(feminine ? "creada" : "creado","created") : event.includes("issu") ? tr(feminine ? "emitida" : "emitido","issued") : /send|sent/.test(event) ? tr(feminine ? "enviada" : "enviado","sent") : tr(feminine ? "modificada" : "modificado","changed");
    return `${noun} ${verb}`;
  };
  const date = (entry: Entry) => Date.parse(entry.changedAt || entry.createdAt || "") || 0;
  return <ol className="detail-history" aria-label={tr("Historial del documento","Document history")}>
    {[...entries].sort((a,b)=>date(b)-date(a)).map((entry,index) => {
      const changes = entry.changes || (entry.field || entry.path ? [entry] : []);
      const fields = [...new Set([...(entry.changedFields || []), ...changes.map(c=>c.field || c.path || "")].filter(Boolean).map(fieldLabel))];
      const from = entry.fromVersion ?? entry.previousVersion;
      const to = entry.toVersion ?? entry.version;
      return <li className="history-event" key={entry.id || entry._id || index}>
        <span className="history-marker" aria-hidden="true"><Pencil size={14}/></span>
        <div className="history-event-content">
          <header><strong>{title(entry)}</strong><time dateTime={date(entry) ? new Date(date(entry)).toISOString() : undefined}>{date(entry) ? new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short"}).format(date(entry)) : tr("Fecha no disponible","Date unavailable")}</time></header>
          <p>{entry.user?.name || entry.user?.userName || entry.userName || entry.changedByName || tr("Usuario desconocido","Unknown user")}</p>
          {!!fields.length && <p>{fields.slice(0,3).join(" · ")}{fields.length > 3 ? ` · +${fields.length - 3}` : ""}</p>}
          {entry.reason && <p className="history-reason">{entry.reason}</p>}
          {(from != null || to != null) && <p className="history-version">{tr("Versión","Version")} {from ?? "?"} → {to ?? "?"}</p>}
          {(changes.length > 0 || fields.length > 0) && <details className="history-changes">
            <summary><span className="history-show">{tr("Ver cambios","View changes")}</span><span className="history-hide">{tr("Ocultar cambios","Hide changes")}</span><ChevronDown size={16} aria-hidden="true"/></summary>
            <div className="history-change-list">
              {changes.length ? changes.map((change,i)=><section key={i} className="history-change"><strong>{fieldLabel(change.field || change.path || tr("Cambio","Change"))}</strong>
                {("oldValue" in change || "newValue" in change) && <dl><div><dt>{tr("Antes","Before")}</dt><dd>{value(change.oldValue)}</dd></div><div><dt>{tr("Después","After")}</dt><dd>{value(change.newValue)}</dd></div></dl>}
                {(["added","removed","modified"] as const).map((key,j)=>change[key] != null && <p key={key}>{[tr("Añadido","Added"),tr("Eliminado","Removed"),tr("Modificado","Modified")][j]}: {value(change[key])}</p>)}
              </section>) : <><p>{fields.join(" · ")}</p><p>{tr("Este registro no incluye los valores anteriores y nuevos.","This record does not include before and after values.")}</p></>}
            </div>
          </details>}
        </div>
      </li>;
    })}
  </ol>;
}
