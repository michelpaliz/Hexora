import type { ReactNode } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { useLocale } from "@/i18n";
import "./attachment-list.css";

export type AttachmentItem = {
  key: string;
  name: string;
  /** Short type label, e.g. "PDF" or "Factura". */
  type?: string;
  size?: number;
  /** Invoices and other Hexora documents use a document icon. */
  document?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
};

/** Compact attachment rows with filename, type, size and remove action. */
export function AttachmentList({ items, label, footer }: { items: AttachmentItem[]; label: string; footer?: ReactNode }) {
  const { locale } = useLocale();
  const size = (bytes?: number) =>
    bytes == null
      ? undefined
      : new Intl.NumberFormat(locale, {
          style: "unit",
          unit: bytes >= 1024 * 1024 ? "megabyte" : "kilobyte",
          unitDisplay: "short",
          maximumFractionDigits: 1,
        }).format(bytes >= 1024 * 1024 ? bytes / 1024 / 1024 : Math.max(0.1, bytes / 1024));
  if (!items.length && !footer) return null;
  return (
    <section className="attachment-list" aria-label={`${label} (${items.length})`}>
      {items.length > 0 && (
        <ul>
          {items.map((item) => {
            const Icon = item.document ? FileText : Paperclip;
            const meta = [item.type, size(item.size)].filter(Boolean).join(" · ");
            return (
              <li key={item.key} className="attachment-chip">
                <Icon size={16} aria-hidden="true" />
                <span className="attachment-name" title={item.name}>{item.name}</span>
                {meta && <span className="attachment-meta">{meta}</span>}
                {item.onRemove && (
                  <button type="button" aria-label={item.removeLabel ?? item.name} onClick={item.onRemove}>
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {footer}
    </section>
  );
}
