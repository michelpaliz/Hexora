import { useMotionDismiss } from "./motion/motion";
import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import { createPortal } from "react-dom";
import { FilterX, SlidersHorizontal, X } from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "./ui/button";
import { Help } from "./ui/tooltip";
import { cn } from "@/lib/utils";
import "./compact-page-toolbar.css";
import { RowActions } from "./row-actions";

function hasContent(node: ReactNode): boolean {
  return Children.toArray(node).some((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? hasContent(child.props.children)
      : child !== null,
  );
}

/** Page-level controls in semantic order; data, permissions and handlers stay with the feature. */
export function CompactPageToolbar({
  tabs,
  search,
  filters,
  actions,
  primary,
  activeFilterCount = 0,
  filterMode = "auto",
  onClear,
  children,
  className = "",
  ...props
}: Omit<ComponentProps<"div">, "onReset"> & {
  tabs?: ReactNode;
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  primary?: ReactNode;
  activeFilterCount?: number;
  filterMode?: "auto" | "menu";
  onClear?: () => void;
}) {
  const { t, locale } = useLocale();
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [narrow, setNarrow] = useState(false),
    [open, setOpen] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setNarrow(entry.contentRect.width < 760),
    );
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!narrow && filterMode !== "menu") setOpen(false);
  }, [narrow, filterMode]);
  const collapsedFilters = narrow || filterMode === "menu";
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  return (
    <div
      {...props}
      ref={root}
      className={cn("toolbar compact-page-toolbar", className)}
      data-narrow={narrow || undefined}
      data-filtered={activeFilterCount > 0 || undefined}
    >
      {hasContent(tabs) && <div className="compact-toolbar-tabs">{tabs}</div>}
      {hasContent(search) && (
        <div className="compact-toolbar-search">{search}</div>
      )}
      {hasContent(filters) &&
        (collapsedFilters ? (
          <Button
            ref={trigger}
            variant="secondary"
            className="compact-filter-trigger"
            aria-label={t("rangeFilters")}
            aria-description={
              activeFilterCount
                ? `${activeFilterCount} ${locale === "es" ? "filtros activos" : "active filters"}`
                : undefined
            }
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            data-active={activeFilterCount > 0 || undefined}
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
            {t("rangeFilters")}
            {activeFilterCount > 0 && (
              <span className="compact-filter-count">{activeFilterCount}</span>
            )}
          </Button>
        ) : (
          <div className="compact-toolbar-filters">{filters}</div>
        ))}
      {onClear && activeFilterCount > 0 && (
        <ToolbarAction label={t("clear")} onClick={onClear}>
          <FilterX size={17} />
        </ToolbarAction>
      )}
      {children}
      {hasContent(actions) && (
        <div className="compact-toolbar-actions">{actions}</div>
      )}
      {hasContent(primary) && (
        <div className="compact-toolbar-primary">{primary}</div>
      )}
      {collapsedFilters &&
        open &&
        createPortal(
          <FilterDialog title={t("rangeFilters")} close={close}>
            {filters}
          </FilterDialog>,
          document.body,
        )}
    </div>
  );
}
function FilterDialog({
  title,
  children,
  close: dismiss,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const { t } = useLocale(),
    dialog = useRef<HTMLDialogElement>(null);
  const close = useMotionDismiss(dialog, dismiss);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="compact-filter-dialog"
      aria-label={title}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const r = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        )
          close();
      }}
    >
      <header>
        <strong>{title}</strong>
        <ToolbarAction label={t("close")} onClick={close}>
          <X size={18} />
        </ToolbarAction>
      </header>
      <div className="compact-filter-fields">{children}</div>
      <footer>
        <Button onClick={close}>{t("close")}</Button>
      </footer>
    </dialog>
  );
}
export function ToolbarAction({
  label,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "size"> & { label: string }) {
  return (
    <Help label={label}>
      <Button
        variant="ghost"
        {...props}
        size="icon"
        aria-label={label}
        title={label}
      >
        {children}
      </Button>
    </Help>
  );
}

export function ToolbarOverflowMenu({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return <RowActions name={label}>{children}</RowActions>;
}
