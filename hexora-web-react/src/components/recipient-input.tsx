import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { z } from "zod";
import { useLocale } from "@/i18n";
import "./recipient-input.css";

const SEPARATOR = /[;,\n]/;
const isEmail = (value: string) => z.email().safeParse(value).success;

/**
 * Email recipient field with removable chips. The owner keeps the plain
 * comma-separated string (its existing validation/sending contract); chips are
 * derived from it. While focused, the text after the last separator stays
 * editable in the textbox; on blur every entry becomes a chip.
 */
export function RecipientInput({
  label,
  value,
  onChange,
  readOnly = false,
  action,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  /** Optional trailing control, e.g. the Cc/Cco toggle. */
  action?: ReactNode;
  placeholder?: string;
}) {
  const { locale } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  // Converting typed text to a chip changes the row's layout. If the blur comes
  // from a tap elsewhere, wait until that tap's click has landed.
  const pointerDown = useRef(false);
  useEffect(() => {
    const down = () => { pointerDown.current = true; };
    const up = () => { setTimeout(() => { pointerDown.current = false; }, 0); };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
    };
  }, []);
  const blur = () => {
    if (!pointerDown.current) return setFocused(false);
    const settle = () => {
      document.removeEventListener("click", settle);
      document.removeEventListener("pointercancel", settle, true);
      setFocused(input.current === document.activeElement);
    };
    document.addEventListener("click", settle);
    document.addEventListener("pointercancel", settle, true);
  };
  const parts = value.split(SEPARATOR).map((part) => part.trim());
  const editing = focused && !readOnly && !SEPARATOR.test(value.slice(-1));
  const chips = (editing ? parts.slice(0, -1) : parts).filter(Boolean);
  const draft = editing ? parts.at(-1) ?? "" : "";
  const invalid = chips.filter((chip) => !isEmail(chip));
  const write = (next: string[], text = "") =>
    onChange([...next, ...(text ? [text] : [])].join(", "));
  return (
    <div className="recipient-field" data-invalid={invalid.length > 0 || undefined}>
      <div className="recipient-row" onClick={() => input.current?.focus()}>
        <label className="recipient-label" htmlFor={`${errorId}-input`}>
          {label}
        </label>
        <div className="recipient-chips" data-has-chips={chips.length > 0 || undefined}>
          {chips.map((chip, index) => (
            <span
              key={`${chip}-${index}`}
              className="recipient-chip"
              data-invalid={!isEmail(chip) || undefined}
            >
              {chip}
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`${tr("Remove", "Quitar")} ${chip}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    write(chips.filter((_, i) => i !== index), draft);
                  }}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
          {!readOnly && (
            <input
              ref={input}
              id={`${errorId}-input`}
              type="email"
              inputMode="email"
              autoComplete="email"
              multiple
              aria-label={label}
              aria-invalid={invalid.length > 0 || undefined}
              aria-describedby={invalid.length ? errorId : undefined}
              placeholder={chips.length ? undefined : placeholder}
              value={draft}
              onFocus={() => setFocused(true)}
              onBlur={blur}
              onChange={(event) => write(chips, event.target.value)}
              onKeyDown={(event) => {
                if ((event.key === "Enter" || event.key === "Tab") && draft.trim()) {
                  if (event.key === "Enter") event.preventDefault();
                  onChange(`${[...chips, draft.trim()].join(", ")}, `);
                } else if (event.key === "Backspace" && !draft && chips.length) {
                  event.preventDefault();
                  write(chips.slice(0, -1));
                }
              }}
            />
          )}
        </div>
        {action}
      </div>
      {invalid.length > 0 && (
        <p id={errorId} className="recipient-error" role="alert">
          {tr("Check these addresses:", "Revisa estas direcciones:")} {invalid.join(", ")}
        </p>
      )}
    </div>
  );
}
