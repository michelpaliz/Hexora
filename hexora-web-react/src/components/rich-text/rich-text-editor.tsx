import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Bold, Italic, CornerDownLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { RowActions } from "@/components/row-actions";
import { useLocale } from "@/i18n";
import "./rich-text-editor.css";

/**
 * Shared contextual formatting for Markdown-marker text fields.
 * Fields keep their own values; the toolbar only edits the focused field.
 */
export type RichTextCapabilities = {
  bold?: boolean;
  italic?: boolean;
  lineBreak?: boolean;
  variables?: boolean;
};
type ActiveEditor = {
  id: string;
  label: string;
  capabilities: RichTextCapabilities;
  insert: (before: string, after?: string) => void;
};
type Scope = {
  active: ActiveEditor | null;
  activate: (editor: ActiveEditor) => void;
  release: (id: string) => void;
};
const RichTextContext = createContext<Scope | null>(null);

export function RichTextScope({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveEditor | null>(null);
  const activate = useCallback((editor: ActiveEditor) => setActive(editor), []);
  const release = useCallback(
    (id: string) => setActive((current) => (current?.id === id ? null : current)),
    [],
  );
  const scope = useMemo(
    () => ({ active, activate, release }),
    [active, activate, release],
  );
  return (
    <RichTextContext.Provider value={scope}>{children}</RichTextContext.Provider>
  );
}

/** Keeps focus/selection in the editor while pressing a toolbar button. */
const keepFocus = (event: { preventDefault: () => void }) =>
  event.preventDefault();

export function RichTextToolbar({
  variables = [],
  className = "",
}: {
  variables?: string[];
  className?: string;
}) {
  const scope = useContext(RichTextContext);
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const active = scope?.active;
  const can = (key: keyof RichTextCapabilities) =>
    !!active?.capabilities[key];
  const format = tr("Formato", "Formatting");
  const lineBreak = tr("Salto de línea", "Line break");
  return (
    <div
      className={`rich-text-toolbar ${className}`}
      role="toolbar"
      aria-label={format}
    >
      <span className="rich-text-target" aria-live="polite">
        {active
          ? active.label
          : tr("Selecciona un campo para darle formato", "Select a field to format")}
      </span>
      <div className="rich-text-tools">
        <Help label={`${tr("Negrita", "Bold")} (Ctrl/⌘+B)`}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={tr("Negrita", "Bold")}
            disabled={!can("bold")}
            onMouseDown={keepFocus}
            onClick={() => active?.insert("**", "**")}
          >
            <Bold size={16} aria-hidden="true" />
          </Button>
        </Help>
        <Help label={`${tr("Cursiva", "Italic")} (Ctrl/⌘+I)`}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={tr("Cursiva", "Italic")}
            disabled={!can("italic")}
            onMouseDown={keepFocus}
            onClick={() => active?.insert("*", "*")}
          >
            <Italic size={16} aria-hidden="true" />
          </Button>
        </Help>
        <span className="rich-text-secondary">
          <Help label={lineBreak}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={lineBreak}
              disabled={!can("lineBreak")}
              onMouseDown={keepFocus}
              onClick={() => active?.insert("\n")}
            >
              <CornerDownLeft size={16} aria-hidden="true" />
            </Button>
          </Help>
        </span>
        <span className="rich-text-divider" aria-hidden="true" />
        <select
          aria-label={tr("Insertar variable", "Insert variable")}
          value=""
          disabled={!can("variables") || !variables.length}
          onChange={(event) => {
            if (event.target.value) active?.insert(`[${event.target.value}]`);
          }}
        >
          <option value="">{tr("Insertar variable", "Insert variable")}</option>
          {variables.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
        <span className="rich-text-overflow">
          <RowActions name={format}>
            <Button
              role="menuitem"
              variant="ghost"
              disabled={!can("lineBreak")}
              onClick={() => active?.insert("\n")}
            >
              <CornerDownLeft size={16} aria-hidden="true" />
              {lineBreak}
            </Button>
          </RowActions>
        </span>
      </div>
    </div>
  );
}

/** Auto-growing textarea that registers with the nearest RichTextScope. */
export function RichTextField({
  label,
  value,
  onChange,
  capabilities = { bold: true, italic: true, variables: true },
  minRows = 1,
  maxRows = 12,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  capabilities?: RichTextCapabilities;
  minRows?: number;
  maxRows?: number;
}) {
  const id = useId();
  const scope = useContext(RichTextContext);
  const field = useRef<HTMLTextAreaElement>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const selection = useRef({ start: value.length, end: value.length });
  const pending = useRef<{ start: number; end: number } | null>(null);
  useLayoutEffect(() => {
    const element = field.current;
    if (element) {
      // Grow with content between minRows and maxRows without a large empty box.
      const styles = getComputedStyle(element);
      const line = parseFloat(styles.lineHeight) || 20;
      const chrome =
        parseFloat(styles.paddingTop) +
        parseFloat(styles.paddingBottom) +
        parseFloat(styles.borderTopWidth) +
        parseFloat(styles.borderBottomWidth);
      element.style.height = "auto";
      const height = Math.min(
        Math.max(element.scrollHeight, line * minRows + chrome),
        line * maxRows + chrome,
      );
      element.style.height = `${Math.ceil(height)}px`;
    }
    const next = pending.current;
    if (!next || !element) return;
    pending.current = null;
    element.focus();
    element.setSelectionRange(next.start, next.end);
    selection.current = next;
  }, [value, minRows, maxRows]);
  const insert = useCallback((before: string, after = "") => {
    const { value: current, onChange: change } = latest.current;
    const start = Math.min(selection.current.start, current.length);
    const end = Math.min(selection.current.end, current.length);
    pending.current = {
      start: start + before.length,
      end: (after ? end : start) + before.length,
    };
    change(
      current.slice(0, start) +
        before +
        (after ? current.slice(start, end) : "") +
        after +
        current.slice(end),
    );
  }, []);
  const capabilityKey = JSON.stringify(capabilities);
  const editor = useMemo(
    () => ({ id, label, capabilities, insert }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, label, capabilityKey, insert],
  );
  useLayoutEffect(() => {
    // Keep label/capabilities current while active; release on unmount.
    if (scope?.active?.id === id && scope.active !== editor)
      scope.activate(editor);
  });
  const release = scope?.release;
  useLayoutEffect(() => () => release?.(id), [id, release]);
  const active = scope?.active?.id === id;
  return (
    <div className="rich-text-field" data-active={active || undefined}>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        ref={field}
        rows={minRows}
        value={value}
        onFocus={() => scope?.activate(editor)}
        onSelect={(event) => {
          selection.current = {
            start: event.currentTarget.selectionStart,
            end: event.currentTarget.selectionEnd,
          };
        }}
        onKeyDown={(event) => {
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
          const key = event.key.toLowerCase();
          if (key === "b" && capabilities.bold) {
            event.preventDefault();
            insert("**", "**");
          } else if (key === "i" && capabilities.italic) {
            event.preventDefault();
            insert("*", "*");
          }
        }}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
