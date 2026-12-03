import type { Ref } from "react";
import { PanelsTopLeft, RefreshCw, Maximize, Minimize } from "lucide-react";
import { useLocale } from "@/i18n";
export type PreviewHeaderOptions = { draft?: boolean; onRefresh?: () => void; refreshing?: boolean };
export function PreviewHeader({ draft, onRefresh, refreshing, onExpand, expanded, expandRef }: PreviewHeaderOptions & { onExpand?: () => void; expanded?: boolean; expandRef?: Ref<HTMLButtonElement> }) {
  const { locale } = useLocale();
  const tr = (en: string, es: string) => locale.startsWith("es") ? es : en;
  const expandLabel = expanded ? tr("Restore preview", "Reducir vista previa") : tr("Expand preview", "Ampliar vista previa");
  return <header className="pdf-preview-header">
    <div className="pdf-preview-title"><PanelsTopLeft size={20} aria-hidden="true"/><strong>{tr("PDF preview", "Vista previa del PDF")}</strong>{draft && <span className="pdf-preview-draft">{tr("Draft", "Borrador")}</span>}</div>
    <div className="pdf-preview-actions">
      <button type="button" disabled={!onRefresh || refreshing} onClick={onRefresh} aria-label={tr("Refresh PDF", "Actualizar PDF")} title={tr("Refresh PDF", "Actualizar PDF")}><RefreshCw size={16} aria-hidden="true"/><span>{tr("Refresh", "Actualizar")}</span></button>
      <button type="button" ref={expandRef} disabled={!onExpand} onClick={onExpand} aria-label={expandLabel} title={expandLabel}>{expanded ? <Minimize size={18}/> : <Maximize size={18}/>}</button>
    </div>
  </header>;
}
