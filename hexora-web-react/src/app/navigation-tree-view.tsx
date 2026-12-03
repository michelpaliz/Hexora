import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, ExternalLink } from "lucide-react";
import { useLocale } from "@/i18n";
import { Help } from "@/components/ui/tooltip";
import { useWorkspace, type Destination } from "@/stores/workspace";
import {
  navigationAncestors,
  navigationCategory,
  setNavigationBranchOpen,
  setNavigationCategoryOpen,
  normalizeNavigationExpansion,
  revealNavigationPath,
  permittedNavigation,
  type NavigationNode,
} from "./navigation-tree";
import "./navigation-tree.css";
type Props = {
  active: Destination;
  onSelect: (id: Destination) => void;
  expanded: string[];
  toggle: (id: string) => void;
};
function NavigationBranch({
  node,
  active,
  onSelect,
  expanded,
  toggle,
  depth = 0,
}: Props & { node: NavigationNode; depth?: number }) {
  const { t } = useLocale();
  const Icon = node.icon;
  const isOpen = expanded.includes(node.id);
  const [mounted, setMounted] = useState(isOpen);
  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(
      () => setMounted(false),
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 140,
    );
    return () => window.clearTimeout(timer);
  }, [isOpen]);
  return (
    <li>
      <button
        className="tree-row"
        data-depth={Math.min(depth, 2)}
        title={node.children && navigationAncestors(active).includes(node.id)
          ? `${t(node.label)} — ${t(active)}` : t(node.destination ?? node.label)}
        aria-label={t(node.destination ?? node.label)}
        data-active-branch={node.children && navigationAncestors(active).includes(node.id)}
        aria-current={node.destination === active ? "page" : undefined}
        aria-expanded={node.children ? isOpen : undefined}
        onClick={() =>
          node.children ? toggle(node.id) : onSelect(node.destination)
        }
        onKeyDown={(event) => {
          if (
            node.children &&
            (event.key === "ArrowRight" || event.key === "ArrowLeft")
          ) {
            event.preventDefault();
            if ((event.key === "ArrowRight") !== isOpen) toggle(node.id);
          }
        }}
      >
        <Icon className="navigation-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>{t(node.label)}</span>
        {node.children ? (
          <ChevronRight className="tree-chevron" size={14} />
        ) : node.external ? (
          <ExternalLink size={12} aria-label={t("incomeLegacyBadge")} />
        ) : null}
      </button>
      {node.children && (isOpen || mounted) && (
        <ul className="tree-children" data-closing={!isOpen} inert={!isOpen}>
          {node.children.map((child) => (
            <NavigationBranch
              key={child.id}
              node={child}
              depth={depth + 1}
              active={active}
              onSelect={onSelect}
              expanded={expanded}
              toggle={toggle}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
function NavigationCategory({ label, open, activeLabel, onToggle, children }: {
  label: string; open: boolean; activeLabel?: string; onToggle: () => void; children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) { setMounted(true); return; }
    const timer = window.setTimeout(() => setMounted(false), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 140);
    return () => window.clearTimeout(timer);
  }, [open]);
  return <section className="tree-section">
    <button className="tree-category" aria-label={label} aria-expanded={open} data-active-category={!!activeLabel} onClick={onToggle}>
      <span>{label}{!open && activeLabel && <small>{activeLabel}</small>}</span>
      <ChevronRight className="tree-chevron" size={12} strokeWidth={1.75} aria-hidden="true" />
    </button>
    {(open || mounted) && <ul className="tree-category-items" data-closing={!open} inert={!open}>{children}</ul>}
  </section>;
}
export function NavigationTree({
  allowed,
  active,
  compact,
  onSelect,
  canManage,
  autoCollapse = true,
}: {
  allowed: Destination[];
  active: Destination;
  compact: boolean;
  onSelect: (id: Destination) => void;
  canManage: boolean;
  autoCollapse?: boolean;
}) {
  const { t } = useLocale();
  const scope = useWorkspace((s) => s.scope);
  const expanded = useWorkspace((s) => s.expandedNodes);
  const setExpanded = useWorkspace((s) => s.setExpandedNodes);
  const collapsedCategories = useWorkspace((s) => s.collapsedCategories);
  const setCollapsedCategories = useWorkspace((s) => s.setCollapsedCategories);
  const [flyout, setFlyout] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef<{scope: string; expanded: number; compact: number}>({scope, expanded: 0, compact: 0});
  const trigger = useRef<HTMLButtonElement | null>(null);
  const nodes = permittedNavigation(allowed, canManage);
  const toggle = (id: string) =>
    setExpanded(
      setNavigationBranchOpen(expanded, id, !expanded.includes(id), autoCollapse),
    );
  useEffect(() => {
    const current = useWorkspace.getState();
    const revealed = revealNavigationPath(autoCollapse ? normalizeNavigationExpansion(current.expandedNodes) : current.expandedNodes, active, autoCollapse);
    if (revealed.join("|") !== current.expandedNodes.join("|"))
      current.setExpandedNodes(revealed);
    const category = navigationCategory(navigationAncestors(active)[0] ?? active);
    const collapsed = setNavigationCategoryOpen(current.collapsedCategories, category, true, autoCollapse);
    if (collapsed.join("|") !== current.collapsedCategories.join("|")) current.setCollapsedCategories(collapsed);
    setFlyout(null);
  }, [active, scope, autoCollapse]);
  useEffect(() => { setFlyout(null); }, [compact]);
  useEffect(() => {
    if (!flyout) return;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const outside = (e: PointerEvent) => {
      if (
        !panel.current?.contains(e.target as Node) &&
        !trigger.current?.contains(e.target as Node)
      )
        setFlyout(null);
    };
    const close = () => setFlyout(null);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", close);
    };
  }, [flyout]);
  // Keep each mode's manual position; route changes alone reveal the active item.
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (!area) return;
    if (scrollPositions.current.scope !== scope)
      scrollPositions.current = {scope, expanded: 0, compact: 0};
    const mode = compact ? "compact" : "expanded";
    area.scrollTop = scrollPositions.current[mode];
  }, [compact, scope]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const area = scrollArea.current;
      const current = area?.querySelector<HTMLElement>('[aria-current="page"]')
        ?? area?.querySelector<HTMLElement>('[data-active-branch="true"]');
      if (!area || !current) return;
      const container = area.getBoundingClientRect(), item = current.getBoundingClientRect();
      if (item.top < container.top) area.scrollTop += item.top - container.top;
      else if (item.bottom > container.bottom) area.scrollTop += item.bottom - container.bottom;
    });
    return () => cancelAnimationFrame(frame);
  }, [active, scope, autoCollapse]);
  const selected = nodes.find((n) => n.id === flyout?.id);
  const select = (id: Destination) => {
    setFlyout(null);
    trigger.current?.focus();
    onSelect(id);
  };
  const renderNode = (node: NavigationNode) => (compact ? (
            <li key={node.id}>
              <Help label={t(node.label)}>
                <button
                  className="tree-row tree-icon"
                  data-active-branch={node.children && navigationAncestors(active).includes(node.id)}
                  aria-label={t(node.label)}
                  aria-current={
                    node.destination === active ? "page" : undefined
                  }
                  aria-expanded={
                    node.children ? flyout?.id === node.id : undefined
                  }
                  aria-haspopup={node.children ? "dialog" : undefined}
                  onClick={(e) => {
                    if (!node.children) {
                      select(node.destination);
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    trigger.current = e.currentTarget;
                    setFlyout(
                      flyout?.id === node.id
                        ? null
                        : {
                            id: node.id,
                            top: Math.max(
                              8,
                              Math.min(rect.top, window.innerHeight - 380),
                            ),
                            left: rect.right + 8,
                          },
                    );
                  }}
                >
                  <node.icon className="navigation-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </Help>
            </li>
          ) : (
            <NavigationBranch
              key={node.id}
              node={node}
              active={active}
              onSelect={onSelect}
              expanded={expanded}
              toggle={toggle}
            />
          ));
  const activeCategory = navigationCategory(navigationAncestors(active)[0] ?? active);
  const categories = [...new Set(nodes.map(node => navigationCategory(node.id)))];
  const renderCategory = (category: ReturnType<typeof navigationCategory>) => {
    const items = nodes.filter(node => navigationCategory(node.id) === category);
    return compact ? <ul key={category}>{items.map(renderNode)}</ul> :
      <NavigationCategory key={category} label={t(category)} open={!collapsedCategories.includes(category)}
        activeLabel={category === activeCategory ? t(active) : undefined}
        onToggle={() => setCollapsedCategories(setNavigationCategoryOpen(collapsedCategories, category, collapsedCategories.includes(category), autoCollapse))}>
        {items.map(renderNode)}
      </NavigationCategory>;
  };
  return (
    <nav ref={navigation} className="navigation-tree" aria-label={t("menu")} onKeyDown={(event) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])"))
        .filter((button) => !button.closest("[inert]"));
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (index < 0) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }}>
      <div ref={scrollArea} className="tree-scroll" onScroll={event => { scrollPositions.current[compact ? "compact" : "expanded"] = event.currentTarget.scrollTop; }}>{categories.filter(category => category !== "menuConfiguration").map(renderCategory)}</div>
      {categories.includes("menuConfiguration") && <div className="tree-footer">{renderCategory("menuConfiguration")}</div>}
      {selected?.children &&
        flyout &&
        createPortal(
          <div
            ref={panel}
            className="tree-flyout"
            role="dialog"
            aria-label={t(selected.label)}
            style={{ top: flyout.top, left: flyout.left, maxHeight: Math.min(540, window.innerHeight - flyout.top - 70) }}
            onBlur={(e) => {
              if (
                !e.currentTarget.contains(e.relatedTarget) &&
                e.relatedTarget !== trigger.current
              )
                setFlyout(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setFlyout(null);
                trigger.current?.focus();
              }
            }}
          >
            <strong>{t(selected.label)}</strong>
            <ul>
              {selected.children.map((node) => (
                <NavigationBranch
                  key={node.id}
                  node={node}
                  depth={1}
                  active={active}
                  onSelect={select}
                  expanded={expanded}
                  toggle={toggle}
                />
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </nav>
  );
}
