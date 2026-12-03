import { useMotionDismiss } from "./motion/motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Filter } from "lucide-react";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import {
  cellKey,
  emptyTableView,
  filterTable,
  normalizeFilter,
  type ColumnRule,
  type FilterColumn,
} from "@/lib/column-filters";
import { Button } from "./ui/button";

export function useColumnFilters<T>(
  id: string,
  source: T[],
  columns: FilterColumn<T>[],
  onChange?: () => void,
  loadedPage = false,
) {
  const { locale } = useLocale();
  const view = useWorkspace((s) => s.tableViews[id] ?? emptyTableView);
  const setView = useWorkspace((s) => s.setTableView);
  const set = (next: typeof view) => {
    setView(id, next);
    onChange?.();
  };
  // Column definitions are fixed for each table; formatting follows locale.
  const rows = useMemo(
    () => filterTable(source, columns, view),
    [source, view, locale],
  );
  return {
    source,
    columns,
    view,
    set,
    rows,
    loadedPage,
    active: Object.keys(view.filters).length > 0 || !!view.sort,
    clear: () => set(emptyTableView),
  };
}
type Controller<T> = ReturnType<typeof useColumnFilters<T>>;
export function ColumnFilterStatus<T>({ control }: { control: Controller<T> }) {
  const { t } = useLocale();
  if (!control.active) return null;
  return (
    <div className="column-filter-status" role="status">
      <span>
        {control.rows.length} / {control.source.length} ·{" "}
        {t(control.loadedPage ? "tableLoadedPage" : "tableFiltered")}
      </span>
      <Button variant="ghost" onClick={control.clear}>
        {t("tableClearAll")}
      </Button>
    </div>
  );
}
export function ColumnFilterHeader<T>({
  control,
  id,
}: {
  control: Controller<T>;
  id: string;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const column = control.columns.find((c) => c.id === id)!;
  const active = !!control.view.filters[id];
  const sort = control.view.sort?.id === id ? control.view.sort : undefined;
  const Icon = sort ? (sort.desc ? ArrowDown : ArrowUp) : Filter;
  return (
    <>
      <button
        ref={trigger}
        className="column-filter-trigger"
        data-active={active || !!sort || undefined}
        aria-haspopup="dialog"
        aria-description={sort ? t(sort.desc ? "tableDescending" : "tableAscending") : undefined}
        aria-expanded={open}
        title={`${t("tableFilterSort")}: ${column.label}`}
        aria-label={`${t("tableFilterSort")}: ${column.label}${active ? ` (${t("tableFilterActive")})` : ""}`}
        onClick={() => setOpen(true)}
      >
        {column.label}
        <Icon size={14} />
        {active && <span aria-hidden="true">•</span>}
      </button>
      {open &&
        createPortal(
          <FilterDialog
            control={control}
            column={column}
            close={() => {
              setOpen(false);
              requestAnimationFrame(() => trigger.current?.focus());
            }}
          />,
          document.body,
        )}
    </>
  );
}
function FilterDialog<T>({
  control,
  column,
  close: dismiss,
}: {
  control: Controller<T>;
  column: FilterColumn<T>;
  close: () => void;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useMotionDismiss(dialog, dismiss);
  const [rule, setRule] = useState<ColumnRule>(
    control.view.filters[column.id] ?? {},
  );
  const [sort, setSort] = useState(control.view.sort);
  const [search, setSearch] = useState("");
  const values = [
    ...new Set([
      ...control.source.map((row) => cellKey(column.value(row))),
      ...(rule.values ?? []),
    ]),
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const label = (value: string) =>
    value === "" ? t("tableBlank") : (column.format?.(value) ?? value);
  const matching = values.filter((v) =>
    normalizeFilter(label(v)).includes(normalizeFilter(search)),
  );
  const visible = matching.slice(0, 200);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const apply = () => {
    const filters = { ...control.view.filters };
    if (rule.text || rule.values || rule.min || rule.max)
      filters[column.id] = rule;
    else delete filters[column.id];
    control.set({ filters, sort });
    close(true);
  };
  return (
    <dialog
      ref={dialog}
      className="column-filter-dialog"
      aria-label={`${t("tableFilterSort")}: ${column.label}`}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <header>
          <strong>{column.label}</strong>
          <Button type="button" variant="ghost" onClick={close}>
            {t("close")}
          </Button>
        </header>
        <p className="muted">
          {t(control.loadedPage ? "tableLoadedPage" : "tableFilterScope")}
        </p>
        <div className="actions">
          {[false, true].map((desc) => (
            <Button
              key={String(desc)}
              type="button"
              variant="secondary"
              aria-pressed={sort?.id === column.id && sort.desc === desc}
              onClick={() => setSort({ id: column.id, desc })}
            >
              {t(desc ? "tableDescending" : "tableAscending")}
            </Button>
          ))}
        </div>
        <label>
          {t("tableContains")}
          <input
            value={rule.text ?? ""}
            onChange={(e) => setRule({ ...rule, text: e.target.value })}
          />
        </label>
        {column.type && column.type !== "text" && (
          <div className="column-filter-range">
            {(["min", "max"] as const).map((key) => (
              <label key={key}>
                {t(key === "min" ? "from" : "to")}
                <input
                  type={column.type === "date" ? "date" : "number"}
                  step="any"
                  min={key === "max" ? rule.min : undefined}
                  max={key === "min" ? rule.max : undefined}
                  value={rule[key] ?? ""}
                  onChange={(e) => setRule({ ...rule, [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
        )}
        <label>
          {t("tableSearchValues")}
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="actions">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setRule({ ...rule, values: undefined })}
          >
            {t("tableSelectAll")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setRule({ ...rule, values: [] })}
          >
            {t("tableSelectNone")}
          </Button>
        </div>
        <div className="column-filter-values">
          {visible.map((value) => (
            <label key={value}>
              <input
                type="checkbox"
                checked={!rule.values || rule.values.includes(value)}
                onChange={(e) => {
                  const next = new Set(rule.values ?? values);
                  if (e.target.checked) next.add(value);
                  else next.delete(value);
                  setRule({ ...rule, values: [...next] });
                }}
              />
              {label(value)}
            </label>
          ))}
          {!visible.length && <p>{t("empty")}</p>}
        </div>
        {matching.length > visible.length && <p>{t("tableRefineValues")}</p>}
        <footer>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              const filters = { ...control.view.filters };
              delete filters[column.id];
              control.set({
                filters,
                sort:
                  control.view.sort?.id === column.id
                    ? undefined
                    : control.view.sort,
              });
              close(true);
            }}
          >
            {t("clear")}
          </Button>
          <Button type="submit">{t("tableApply")}</Button>
        </footer>
      </form>
    </dialog>
  );
}
