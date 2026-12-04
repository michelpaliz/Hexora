import { useRef } from "react";
import { StickyNote } from "lucide-react";
import { useLocale } from "@/i18n";
import { useAutosizeTextarea } from "@/components/chat/use-autosize-textarea";

/** Disclosure only; the owning document keeps the value when closed. */
export function DocumentNote({value, onChange, disabled = false}: {value: string; onChange: (value: string) => void; disabled?: boolean}) {
  const {locale, t} = useLocale();
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutosizeTextarea(ref, value);
  return <details className="document-note">
    <summary><StickyNote size={16} aria-hidden="true"/><strong>{locale === "es" ? "Nota del documento" : "Document note"}</strong><span className="document-note-preview">{value}</span><small>{locale === "es" ? "Visible en el PDF" : "Visible in PDF"}</small></summary>
    <label><span className="sr-only">{t("docNotes")}</span><textarea ref={ref} rows={1} aria-label={t("docNotes")} disabled={disabled} value={value} onChange={event => onChange(event.target.value)}/></label>
  </details>;
}
