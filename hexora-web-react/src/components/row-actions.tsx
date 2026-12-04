import {
  useId,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";
import { Button } from "./ui/button";
import { Help } from "./ui/tooltip";
import { useLocale } from "@/i18n";
import "./data-table.css";

export function RowActionTrigger(props: ComponentProps<typeof Button>) {
  const { locale } = useLocale();
  const label = locale === "es" ? "Más acciones" : "More actions";
  return (
    <Help label={label}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        {...props}
        className="table-action-trigger"
      >
        <MoreVertical size={18} aria-hidden="true" />
      </Button>
    </Help>
  );
}

export function RowActions({
  children,
  name,
  triggerContent,
  sheet = false,
}: {
  children: ReactNode;
  name: string;
  triggerContent?: ReactNode;
  /** Opt-in: on phone widths the menu opens as a bottom sheet. */
  sheet?: boolean;
}) {
  const { locale } = useLocale();
  const label = locale === "es" ? "Más acciones" : "More actions";
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [asSheet, setAsSheet] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = (focus = false) => {
    setOpen(false);
    if (focus) trigger.current?.focus();
  };
  useLayoutEffect(() => {
    if (!open || !trigger.current || !menu.current) return;
    const position = () => {
      if (!trigger.current || !menu.current || asSheet) return;
      const anchor = trigger.current.getBoundingClientRect(),
        box = menu.current.getBoundingClientRect();
      menu.current.style.left = `${Math.max(8, Math.min(anchor.right - box.width, innerWidth - box.width - 8))}px`;
      menu.current.style.top = `${Math.max(8, Math.min(anchor.bottom + 4, innerHeight - box.height - 8))}px`;
    };
    position();
    menu.current
      .querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')
      ?.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
    };
  }, [open, asSheet]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (
        !menu.current?.contains(e.target as Node) &&
        !trigger.current?.contains(e.target as Node)
      )
        close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const Trigger = triggerContent ? Button : RowActionTrigger;
  return (
    <>
      <Trigger
        ref={trigger}
        // A menu trigger must never submit an enclosing form.
        type="button"
        aria-label={triggerContent ? name : `${label}: ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (!open) setAsSheet(sheet && matchMedia("(max-width: 700px)").matches);
          setOpen(!open);
        }}
      >
        {triggerContent}
      </Trigger>
      {open &&
        asSheet &&
        createPortal(
          <div className="row-actions-backdrop" aria-hidden="true" />,
          trigger.current?.closest("dialog") ?? document.body,
        )}
      {open &&
        createPortal(
          <div
            id={menuId}
            ref={menu}
            className={`table-context-menu${asSheet ? " row-actions-sheet" : ""}`}
            role="menu"
            aria-label={triggerContent ? name : `${label}: ${name}`}
            onClick={(event) => {
              event.stopPropagation();
              if ((event.target as Element).closest('[role="menuitem"]'))
                close();
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                close(true);
                return;
              }
              if (event.key === "Tab") {
                close(true);
                return;
              }
              const items = Array.from(
                menu.current?.querySelectorAll<HTMLElement>(
                  '[role="menuitem"]:not(:disabled)',
                ) ?? [],
              );
              const index = items.indexOf(
                document.activeElement as HTMLElement,
              );
              if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? items.length - 1
                      : (index +
                          (event.key === "ArrowDown" ? 1 : -1) +
                          items.length) %
                        items.length;
                items[next]?.focus();
              }
            }}
          >
            {asSheet && <p className="row-actions-sheet-title">{name}</p>}
            {children}
          </div>,
          // Keep the menu in the modal top layer and outside the inert background.
          trigger.current?.closest("dialog") ?? document.body,
        )}
    </>
  );
}
