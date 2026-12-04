import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { RefreshCw, SlidersHorizontal, X } from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { ToolbarAction } from "@/components/compact-page-toolbar";
import { useMotionDismiss } from "@/components/motion/motion";

export type AppliedAnalyticsFilters = {
  batch: string;
  year: string;
  month: string;
  top: string;
};
export const defaultAnalyticsFilters: AppliedAnalyticsFilters = {
  batch: "all",
  year: "",
  month: "",
  top: "20",
};
export const validAnalyticsYear = (year: string) =>
  !year || (/^\d{4}$/.test(year) && Number(year) >= 1900);
const same = (a: AppliedAnalyticsFilters, b: AppliedAnalyticsFilters) =>
  a.batch === b.batch && a.year === b.year && a.month === b.month && a.top === b.top;

type Batch = { _id: string; originalName?: string | null; filename?: string | null };

/**
 * Report type switches immediately (it is a destination). Statement, period and
 * ranking size are edited as a pending draft and only reach the queries on
 * Apply, so no request is made per keystroke and the charts always describe the
 * applied chips.
 */
export function AnalyticsFilters({
  report,
  reports,
  onReport,
  applied,
  onApply,
  batches,
  showYear,
  showMonth,
  showTop,
  refreshing,
  onRefresh,
}: {
  report: string;
  reports: [string, string][];
  onReport: (report: string) => void;
  applied: AppliedAnalyticsFilters;
  onApply: (next: AppliedAnalyticsFilters) => void;
  batches?: Batch[];
  showYear: boolean;
  showMonth: boolean;
  showTop: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t, locale } = useLocale();
  const tr = (en: string, es: string) => (locale.startsWith("es") ? es : en);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState(applied);
  const appliedKey = `${applied.batch}|${applied.year}|${applied.month}|${applied.top}`;
  useEffect(() => setDraft(applied), [appliedKey]);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = (width: number) => setNarrow(width < 760);
    measure(node.getBoundingClientRect().width);
    const observer = new ResizeObserver(([e]) => measure(e.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!narrow) setSheet(false);
  }, [narrow]);

  const validDraft = validAnalyticsYear(draft.year);
  const dirty = !same(draft, applied);
  const monthName = (m: number) =>
    new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2026, m - 1, 1)),
    );
  const batchName = (id: string) => {
    const b = batches?.find((x) => x._id === id);
    return b ? b.originalName || b.filename || b._id : id;
  };
  const chips = [
    applied.batch !== "all" && {
      id: "batch",
      text: `${tr("Statement", "Extracto")}: ${batchName(applied.batch)}`,
      clear: { batch: "all" },
    },
    showYear && applied.year && {
      id: "year",
      text: `${tr("Year", "Año")}: ${applied.year}`,
      clear: { year: "", month: "" },
    },
    showMonth && applied.month && {
      id: "month",
      text: `${tr("Month", "Mes")}: ${monthName(Number(applied.month))}`,
      clear: { month: "" },
    },
    showTop && applied.top !== "20" && {
      id: "top",
      text: `${tr("Top results", "Resultados principales")}: ${applied.top}`,
      clear: { top: "20" },
    },
  ].filter(Boolean) as { id: string; text: string; clear: Partial<AppliedAnalyticsFilters> }[];

  const apply = (event?: FormEvent) => {
    event?.preventDefault();
    if (!validDraft) return;
    onApply(draft);
    if (sheet) closeSheet(true);
  };
  const clear = () => {
    setDraft(defaultAnalyticsFilters);
    onApply(defaultAnalyticsFilters);
    if (sheet) closeSheet(true);
  };
  const closeSheet = (keep = false) => {
    if (!keep) setDraft(applied);
    setSheet(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };

  const fields = (
    <AnalyticsFilterFields
      draft={draft}
      setDraft={setDraft}
      batches={batches}
      showYear={showYear}
      showMonth={showMonth}
      showTop={showTop}
      validYear={validDraft}
      monthName={monthName}
    />
  );
  const actions = (
    <>
      {(chips.length > 0 || dirty) && (
        <Button type="button" variant="ghost" onClick={clear}>
          {t("clear")}
        </Button>
      )}
      <Button type="submit" disabled={!dirty || !validDraft}>
        {tr("Apply", "Aplicar")}
      </Button>
    </>
  );

  return (
    <div className="analytics-filters" ref={root} data-narrow={narrow || undefined}>
      <div className="analytics-filter-bar">
        <label className="analytics-report-picker">
          <span>{tr("Report", "Informe")}</span>
          <select
            aria-label={tr("Report", "Informe")}
            value={report}
            onChange={(e) => onReport(e.target.value)}
          >
            {reports.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {narrow ? (
          <Button
            ref={trigger}
            type="button"
            variant="secondary"
            className="compact-filter-trigger"
            aria-haspopup="dialog"
            aria-expanded={sheet}
            data-active={chips.length > 0 || undefined}
            onClick={() => setSheet(true)}
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
            {t("rangeFilters")}
            {chips.length > 0 && (
              <span className="compact-filter-count">
                <span className="sr-only">: </span>
                {chips.length}
              </span>
            )}
          </Button>
        ) : (
          <form className="analytics-filter-form" onSubmit={apply}>
            {fields}
            <div className="analytics-filter-actions">{actions}</div>
          </form>
        )}
        <ToolbarAction
          label={t("refresh")}
          disabled={refreshing}
          onClick={onRefresh}
          className="analytics-refresh"
        >
          <RefreshCw size={17} data-spinning={refreshing || undefined} />
        </ToolbarAction>
      </div>
      {chips.length > 0 && (
        <ul className="analytics-chips" aria-label={tr("Applied filters", "Filtros aplicados")}>
          {chips.map((chip) => (
            <li key={chip.id}>
              <span>{chip.text}</span>
              <button
                type="button"
                aria-label={`${tr("Remove filter", "Quitar filtro")} ${chip.text}`}
                title={tr("Remove filter", "Quitar filtro")}
                onClick={() => onApply({ ...applied, ...chip.clear })}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {sheet && (
        <FilterSheet title={t("rangeFilters")} onClose={() => closeSheet()}>
          <form className="analytics-sheet-form" onSubmit={apply}>
            <div className="compact-filter-fields">{fields}</div>
            <footer>{actions}</footer>
          </form>
        </FilterSheet>
      )}
    </div>
  );
}

function AnalyticsFilterFields({
  draft,
  setDraft,
  batches,
  showYear,
  showMonth,
  showTop,
  validYear,
  monthName,
}: {
  draft: AppliedAnalyticsFilters;
  setDraft: (next: AppliedAnalyticsFilters) => void;
  batches?: Batch[];
  showYear: boolean;
  showMonth: boolean;
  showTop: boolean;
  validYear: boolean;
  monthName: (m: number) => string;
}) {
  const { t, locale } = useLocale();
  const tr = (en: string, es: string) => (locale.startsWith("es") ? es : en);
  const yearError = useId();
  const set = (patch: Partial<AppliedAnalyticsFilters>) => setDraft({ ...draft, ...patch });
  return (
    <>
      <label>
        <span>{tr("Statement", "Extracto")}</span>
        <select
          aria-label={tr("Statement", "Extracto")}
          value={draft.batch}
          onChange={(e) => set({ batch: e.target.value })}
        >
          <option value="all">{t("all")}</option>
          {draft.batch !== "all" && !batches?.some((b) => b._id === draft.batch) && (
            <option value={draft.batch}>{draft.batch}</option>
          )}
          {batches?.map((b) => (
            <option key={b._id} value={b._id}>
              {b.originalName || b.filename || b._id}
            </option>
          ))}
        </select>
      </label>
      {showYear && (
        <label className="analytics-year-field">
          <span>{tr("Year", "Año")}</span>
          <input
            type="number"
            inputMode="numeric"
            min="1900"
            max="9999"
            placeholder={t("all")}
            value={draft.year}
            aria-invalid={!validYear || undefined}
            aria-describedby={!validYear ? yearError : undefined}
            onChange={(e) => set({ year: e.target.value, month: "" })}
          />
          {!validYear && (
            <small id={yearError} className="analytics-field-error">
              {tr("Enter a year from 1900 to 9999.", "Introduce un año entre 1900 y 9999.")}
            </small>
          )}
        </label>
      )}
      {showMonth && (
        <label>
          <span>{tr("Month", "Mes")}</span>
          <select
            aria-label={tr("Month", "Mes")}
            disabled={!draft.year}
            value={draft.month}
            onChange={(e) => set({ month: e.target.value })}
          >
            <option value="">{t("all")}</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {monthName(i + 1)}
              </option>
            ))}
          </select>
        </label>
      )}
      {showTop && (
        <label>
          <span>{tr("Top results", "Resultados principales")}</span>
          <select
            aria-label={tr("Top results", "Resultados principales")}
            value={draft.top}
            onChange={(e) => set({ top: e.target.value })}
          >
            {[5, 10, 20, 50, 100].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

/** Bottom sheet on phones (shared filter-dialog styling); modal focus handling is native. */
function FilterSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useMotionDismiss(dialog, onClose);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="compact-filter-dialog analytics-sheet"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          close();
      }}
    >
      <header>
        <strong>{title}</strong>
        <ToolbarAction label={t("close")} onClick={() => close()}>
          <X size={18} />
        </ToolbarAction>
      </header>
      {children}
    </dialog>
  );
}
