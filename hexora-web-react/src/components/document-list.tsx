import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import "./document-list.css";

/** One document row. Owners supply already-localized, already-formatted values. */
export type DocumentListItem = {
  id: string;
  /** Document number or draft label; also the row's accessible name. */
  title: ReactNode;
  label: string;
  /** Counterparty (client, provider…). */
  subtitle?: ReactNode;
  /** Date or other secondary metadata. */
  meta?: ReactNode;
  /** Formatted amount; aligned to the end of the row. */
  amount?: ReactNode;
  /** Compact status chips. */
  badges?: ReactNode;
  /** Independent actions (e.g. a RowActions menu); never trigger row selection. */
  actions?: ReactNode;
  /** Group heading key (e.g. month). Rows are grouped when it changes. */
  group?: string;
  /** Selection is unavailable (e.g. a document being processed). */
  disabled?: boolean;
};

/**
 * Mobile/tablet document register: compact selectable rows instead of a wide
 * table. Presentation only — data, selection rules, permissions and actions
 * stay with the owning module (invoices, receipts, quotations, expenses…).
 */
export function DocumentList({
  items,
  selectedIds = [],
  groupLabel,
  onOpen,
  onToggle,
  toggleLabel,
  summary,
  label,
  className = "",
}: {
  items: DocumentListItem[];
  selectedIds?: string[];
  groupLabel?: (group: string) => ReactNode;
  /** Receives the click so owners can honour Ctrl/⌘/Shift selection rules. */
  onOpen: (id: string, event: MouseEvent) => void;
  /** Optional per-row selection (e.g. drafts for a selection action). */
  onToggle?: (id: string) => void;
  toggleLabel?: (item: DocumentListItem) => string;
  /** Totals or other content shown after the rows. */
  summary?: ReactNode;
  label: string;
  className?: string;
}) {
  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    const buttons = Array.from(
      event.currentTarget
        .closest(".document-list")
        ?.querySelectorAll<HTMLButtonElement>(".document-list-open") ?? [],
    );
    const next = buttons[buttons.indexOf(event.currentTarget) + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  };
  return (
    <div className={`document-list table-workspace-records ${className}`.trim()}>
      <ul aria-label={label}>
        {items.map((item, index) => {
          const heading =
            groupLabel &&
            item.group !== undefined &&
            (index === 0 || items[index - 1].group !== item.group);
          const selected = selectedIds.includes(item.id);
          return (
            <li key={item.id} className="document-list-entry">
              {heading && (
                <h3 className="document-list-group">{groupLabel(item.group!)}</h3>
              )}
              <div className="document-list-row" data-selected={selected || undefined}>
                {onToggle && (
                  <label className="document-list-check">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={item.disabled}
                      aria-label={toggleLabel?.(item) ?? item.label}
                      onChange={() => onToggle(item.id)}
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="document-list-open"
                  aria-label={item.label}
                  aria-current={selected || undefined}
                  onMouseDown={(event) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey) event.preventDefault();
                  }}
                  onClick={(event) => onOpen(item.id, event)}
                  onKeyDown={move}
                >
                  <span className="document-list-main">
                    <span className="document-list-title">{item.title}</span>
                    {item.subtitle && (
                      <span className="document-list-subtitle">{item.subtitle}</span>
                    )}
                    {(item.meta || item.badges) && (
                      <span className="document-list-meta">
                        {item.meta && <span>{item.meta}</span>}
                        {item.badges}
                      </span>
                    )}
                  </span>
                  {item.amount && (
                    <span className="document-list-amount">{item.amount}</span>
                  )}
                </button>
                {item.actions && (
                  <span className="document-list-actions">{item.actions}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {summary && <div className="document-list-summary">{summary}</div>}
    </div>
  );
}
