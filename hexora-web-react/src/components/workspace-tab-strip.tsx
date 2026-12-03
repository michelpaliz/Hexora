import { TabDraftIndicator } from "./tab-draft-indicator";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, FolderOpen, X } from "lucide-react";
import { useLocale } from "@/i18n";
import type { Destination } from "@/stores/workspace";
import { Help } from "./ui/tooltip";

type Props = {
  tabs: Destination[];
  active: Destination;
  closed: Destination[];
  onSelect: (id: Destination) => void;
  onClose: (id: Destination) => void;
  children: ReactNode;
};

export function WorkspaceTabStrip({ tabs, active, closed, onSelect, onClose, children }: Props) {
  const { t } = useLocale();
  const list = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [scroll, setScroll] = useState({ overflow: false, back: false, forward: false });
  const revealActive = () => {
    const element = list.current;
    const tab = element?.querySelector('[aria-selected="true"]')?.closest('.workspace-tab');
    if (!element || !tab) return;
    const viewport = element.getBoundingClientRect();
    const bounds = tab.getBoundingClientRect();
    const delta = bounds.left < viewport.left ? bounds.left - viewport.left
      : bounds.right > viewport.right ? bounds.right - viewport.right : 0;
    if (delta) element.scrollLeft += delta;
  };
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const sync = () => setScroll({
      overflow: element.scrollWidth > element.clientWidth + 1,
      back: element.scrollLeft > 1,
      forward: element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
    });
    const observer = new ResizeObserver(() => { revealActive(); sync(); });
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    element.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => { observer.disconnect(); element.removeEventListener("scroll", sync); };
  }, [tabs.length]);
  useLayoutEffect(() => {
    revealActive();
  }, [active, tabs.length, scroll.overflow]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, []);
  const select = (id: Destination) => {
    if (menu.current) menu.current.open = false;
    onSelect(id);
    requestAnimationFrame(() => {
      const tab = document.getElementById(`workspace-tab-${id}`);
      if (tab?.getClientRects().length) tab.focus();
      else menu.current?.querySelector("summary")?.focus();
    });
  };
  const move = (direction: number) => list.current?.scrollBy({ left: direction * 220, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return <div className="tab-strip">
    <details ref={menu} className="tab-history">
      <summary aria-label={t("workspaceOpenTabs")} title={t("workspaceOpenTabs")}><FolderOpen size={20} /></summary>
      <div className="history-popover">
        <strong>{t("workspaceOpenTabs")}</strong>
        {tabs.map(id => <div className="workspace-switcher-row" key={id}><button aria-current={id === active ? "page" : undefined} onClick={() => select(id)}>{t(id)}<TabDraftIndicator destination={id}/></button>{id !== "home" && <button aria-label={`${t("close")} ${t(id)}`} onClick={() => onClose(id)}><X size={16}/></button>}</div>)}
        <strong>{t("closed")}</strong>
        {closed.length ? closed.map(id => <button key={id} onClick={() => select(id)}>{t(id)}</button>) : <span>{t("noRecent")}</span>}
      </div>
    </details>
    <span className="mobile-workspace-title">{t(active)}</span>
    {scroll.overflow && <Help label={t("workspaceScrollLeft")}><button className="tab-scroll" aria-label={t("workspaceScrollLeft")} disabled={!scroll.back} onClick={() => move(-1)}><ChevronLeft size={20} /></button></Help>}
    <div ref={list} className="workspace-tabs" role="tablist" aria-label={t("menu")}>{children}</div>
    {scroll.overflow && <Help label={t("workspaceScrollRight")}><button className="tab-scroll" aria-label={t("workspaceScrollRight")} disabled={!scroll.forward} onClick={() => move(1)}><ChevronRight size={20} /></button></Help>}
  </div>;
}
