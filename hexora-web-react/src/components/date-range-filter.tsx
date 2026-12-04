import { useMotionDismiss } from "./motion/motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "./ui/button";
import "./date-range-filter.css";

export type DateRange = { from: string; to: string };
export const datePresets = [
  "rangeToday",
  "rangeWeek",
  "rangeMonth",
  "rangePreviousMonth",
  "rangeQuarter",
  "rangeYear",
  "rangeLast30",
] as const;
export function presetRange(
  preset: (typeof datePresets)[number],
  now = new Date(),
): DateRange {
  const y = now.getFullYear(),
    m = now.getMonth(),
    d = now.getDate();
  let start = new Date(y, m, d),
    end = new Date(y, m, d);
  if (preset === "rangeWeek") {
    start.setDate(d - ((now.getDay() + 6) % 7));
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  }
  if (preset === "rangeMonth") {
    start = new Date(y, m, 1);
    end = new Date(y, m + 1, 0);
  }
  if (preset === "rangePreviousMonth") {
    start = new Date(y, m - 1, 1);
    end = new Date(y, m, 0);
  }
  if (preset === "rangeQuarter") {
    const q = Math.floor(m / 3) * 3;
    start = new Date(y, q, 1);
    end = new Date(y, q + 3, 0);
  }
  if (preset === "rangeYear") {
    start = new Date(y, 0, 1);
    end = new Date(y, 11, 31);
  }
  if (preset === "rangeLast30") start.setDate(d - 29);
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return { from: iso(start), to: iso(end) };
}
export function DateRangeFilter({
  value,
  onChange,
  compact = false,
  activeCount = 0,
  children,
  className = "",
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  compact?: boolean;
  activeCount?: number;
  children?: ReactNode;
  className?: string;
}) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const format = (date: string) =>
    date
      ? new Intl.DateTimeFormat(locale, {
          day: "2-digit",
          month: "2-digit",
          ...(value.from.slice(0, 4) !== value.to.slice(0, 4)
            ? { year: "2-digit" as const }
            : {}),
        }).format(new Date(`${date}T12:00:00`))
      : "…";
  const active = compact ? activeCount > 0 : !!(value.from || value.to);
  return (
    <>
      <Button
        ref={trigger}
        className={`range-trigger ${className}`}
        variant="secondary"
        data-active={active || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        title={compact ? t("rangeFilters") : t("date")}
      >
        {compact ? <SlidersHorizontal size={16} /> : <CalendarDays size={16} />}
        <span>
          {compact
            ? t("rangeFilters")
            : active
              ? `${format(value.from)} – ${format(value.to)}`
              : t("date")}
        </span>
        {compact && <span className="range-count">{activeCount || ""}</span>}
        <ChevronDown size={14} />
      </Button>
      {open &&
        createPortal(
          <RangeDialog
            value={value}
            onChange={onChange}
            anchor={trigger.current}
            close={() => {
              setOpen(false);
              requestAnimationFrame(() => trigger.current?.focus());
            }}
            title={t(compact ? "rangeFilters" : "date")}
          >
            {children}
          </RangeDialog>,
          document.body,
        )}
    </>
  );
}
function RangeDialog({
  value,
  onChange,
  anchor,
  close: dismiss,
  title,
  children,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  anchor: HTMLElement | null;
  close: () => void;
  title: string;
  children?: ReactNode;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useMotionDismiss(dialog, dismiss);
  const [draft, setDraft] = useState(value);
  const [preset, setPreset] = useState<string>("rangeCustom");
  const invalid = !!(draft.from && draft.to && draft.from > draft.to);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const position = () => {
      if (window.innerWidth <= 600) {
        node.style.removeProperty("left");
        node.style.removeProperty("top");
        return;
      }
      const rect = anchor?.getBoundingClientRect();
      node.style.left = `${Math.max(8, Math.min(rect?.left ?? 8, window.innerWidth - node.offsetWidth - 8))}px`;
      node.style.top = `${Math.max(8, Math.min((rect?.bottom ?? 0) + 6, window.innerHeight - node.offsetHeight - 8))}px`;
    };
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [anchor]);
  return (
    <dialog
      ref={dialog}
      className="date-range-dialog"
      aria-label={title}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) {
            onChange(draft);
            close(true);
          }
        }}
      >
        <header>
          <strong>{title}</strong>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("close")}
            title={t("close")}
            onClick={close}
          >
            <X size={18} />
          </Button>
        </header>
        {children}
        <div className="date-range-presets">
          {[...datePresets, "rangeCustom" as const].map((key) => (
            <Button
              key={key}
              type="button"
              variant="ghost"
              aria-pressed={preset === key}
              onClick={() => {
                setPreset(key);
                if (key !== "rangeCustom") setDraft(presetRange(key));
              }}
            >
              {t(key)}
            </Button>
          ))}
        </div>
        <div className="date-range-inputs">
          {(["from", "to"] as const).map((key) => (
            <label key={key}>
              {t(key)}
              <input
                type="date"
                value={draft[key]}
                min={key === "to" ? draft.from || undefined : undefined}
                onChange={(e) => {
                  setPreset("rangeCustom");
                  setDraft({ ...draft, [key]: e.target.value });
                }}
              />
            </label>
          ))}
        </div>
        {invalid && <p role="alert">{t("rangeInvalid")}</p>}
        <footer>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onChange({ from: "", to: "" });
              close(true);
            }}
          >
            {t("rangeClear")}
          </Button>
          <Button type="submit" disabled={invalid}>
            {t("tableApply")}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
