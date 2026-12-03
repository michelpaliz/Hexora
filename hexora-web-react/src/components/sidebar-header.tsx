import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useLocale } from "@/i18n";
import { Help } from "./ui/tooltip";

export function SidebarHeader({ compact, onToggle }: { compact: boolean; onToggle: () => void }) {
  const { t } = useLocale();
  const label = t(compact ? "expand" : "collapse");
  return (
    <Help label={label}>
      <button type="button" className="menu-control collapse-action sidebar-header" onClick={onToggle} aria-label={label} aria-expanded={!compact}>
        {!compact && <><Menu size={18} strokeWidth={1.75} aria-hidden="true" /><strong>{t("menu")}</strong></>}
        {compact ? <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden="true" /> : <PanelLeftClose className="sidebar-header-toggle" size={18} strokeWidth={1.75} aria-hidden="true" />}
      </button>
    </Help>
  );
}
