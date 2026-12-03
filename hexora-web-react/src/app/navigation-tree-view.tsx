import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, ExternalLink } from "lucide-react";
import { useLocale } from "@/i18n";
import { Help } from "@/components/ui/tooltip";
import { useWorkspace, type Destination } from "@/stores/workspace";
import {
  navigationAncestors,
  navigationCategory,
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
}: Props & { node: NavigationNode }) {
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
        title={t(node.destination ?? node.label)}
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
export function NavigationTree({
  allowed,
  active,
  compact,
  onSelect,
  canManage,
}: {
  allowed: Destination[];
  active: Destination;
  compact: boolean;
  onSelect: (id: Destination) => void;
  canManage: boolean;
}) {
  const { t } = useLocale();
  const scope = useWorkspace((s) => s.scope);
  const expanded = useWorkspace((s) => s.expandedNodes);
  const setExpanded = useWorkspace((s) => s.setExpandedNodes);
  const [flyout, setFlyout] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const nodes = permittedNavigation(allowed, canManage);
  const toggle = (id: string) =>
    setExpanded(
      expanded.includes(id)
        ? expanded.filter((value) => value !== id)
        : [...expanded, id],
    );
  useEffect(() => {
    const current = useWorkspace.getState();
    const ancestors = navigationAncestors(active).slice(0, -1);
    if (ancestors.some((id) => !current.expandedNodes.includes(id)))
      current.setExpandedNodes([
        ...new Set([...current.expandedNodes, ...ancestors]),
      ]);
    setFlyout(null);
  }, [active, compact, scope]);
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
  useEffect(() => {
    if (compact) return;
    const frame = requestAnimationFrame(() =>
      navigation.current
        ?.querySelector('[aria-current="page"]')
        ?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [active, compact]);
  const selected = nodes.find((n) => n.id === flyout?.id);
  const select = (id: Destination) => {
    setFlyout(null);
    trigger.current?.focus();
    onSelect(id);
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
      <ul>
        {nodes.map((node, index) => <Fragment key={node.id}>
          {!compact && (index === 0 || navigationCategory(nodes[index - 1].id) !== navigationCategory(node.id)) && <li className="tree-category">{t(navigationCategory(node.id))}</li>}
          {compact ? (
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
                  <node.icon className="navigation-icon" size={20} strokeWidth={1.75} aria-hidden="true" />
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
          )}
        </Fragment>)}
      </ul>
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
