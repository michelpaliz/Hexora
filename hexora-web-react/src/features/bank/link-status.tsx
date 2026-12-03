import { Link, Link2Off } from "lucide-react";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { linkedIds, type BankEntry } from "./contracts";

export function BankLinkStatus({ row }: { row: BankEntry }) {
  const { locale } = useLocale();
  const reason = useWorkspace(s => s.incomeDrafts[`bank:${row._id}`]?.values.localReason);
  const es = locale.startsWith("es");
  const count = linkedIds(row).length;
  const label = reason ? (es ? "No procede (local)" : "Not applicable (local)")
    : !count ? (es ? "Sin vincular" : "Unlinked")
      : (row.amount ?? 0) < 0 ? (es ? "Gasto vinculado" : "Linked expense")
        : (es ? "Factura vinculada" : "Linked invoice");
  return <span className="bank-link-status" data-linked={count > 0 && !reason} title={reason || (es ? "Vínculo documental; no confirma pago completo." : "Document link; does not confirm full payment.")}>
    {count && !reason ? <Link size={14} aria-hidden="true" /> : <Link2Off size={14} aria-hidden="true" />}
    {label}{count > 1 && !reason ? ` (${count})` : ""}
  </span>;
}
