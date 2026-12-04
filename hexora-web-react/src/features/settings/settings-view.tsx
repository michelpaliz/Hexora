import {
  Monitor,
  Building2,
  UserRound,
  SlidersHorizontal,
  Users,
  FileText,
  Palette,
  FolderOpen,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import BusinessProfile from "@/features/dashboard/business-profile";
import { BusinessMembers } from "@/features/dashboard/business-members";
import { BusinessDocuments } from "@/features/dashboard/business-documents";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { useWorkspace } from "@/stores/workspace";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { confirmMessage } from "@/components/confirmation";
import { useLocale } from "@/i18n";
import {
  DESIGN_DRAFT,
  DocumentDesignWorkspace,
} from "./document-design-workspace";
import "./settings.css";

type Tab = { id: string; label: string; icon: LucideIcon };

/** Accessible horizontal tablist; on narrow screens it scrolls and keeps the
 *  selected tab visible. Shared by the Settings sections and Documentos views. */
function SettingsTabs({
  tabs,
  active,
  label,
  idPrefix,
  disabled,
  onSelect,
  className = "",
}: {
  tabs: Tab[];
  active: string;
  label: string;
  idPrefix: string;
  disabled?: boolean;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      className={`settings-tabs ${className}`.trim()}
    >
      {tabs.map(({ id, label: text, icon: Icon }, index) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${id}`}
          aria-selected={active === id}
          aria-controls={`${idPrefix}-panel-${id}`}
          tabIndex={active === id ? 0 : -1}
          disabled={disabled}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
              return;
            event.preventDefault();
            const next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? tabs.length - 1
                  : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
                    tabs.length;
            onSelect(tabs[next].id);
            list.current
              ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
              [next]?.focus();
          }}
        >
          <Icon size={16} aria-hidden="true" />
          {text}
        </button>
      ))}
    </div>
  );
}

export default function SettingsView({
  theme,
  onThemeChange,
  compact,
  onToggleCompact,
  quickSettings,
}: {
  quickSettings?: ReactNode;
  theme: string;
  onThemeChange: (value: string) => void;
  compact: boolean;
  onToggleCompact: () => void;
}) {
  const { t, locale, setLocale } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const { user } = useSession();
  const { business, canWriteDocuments } = useBusiness();
  const { canEdit } = useCalendarAccess();
  const busy = useWorkspace((s) =>
    Object.values(s.incomeDrafts).some((d) => d.busy),
  );
  const remembered = useWorkspace((s) => s.settingsView);
  const setRemembered = useWorkspace((s) => s.setSettingsView);
  const [params, setParams] = useSearchParams();

  const sections: Tab[] = [
    { id: "preferences", label: tr("Preferences", "Preferencias"), icon: SlidersHorizontal },
    { id: "profile", label: tr("Business profile", "Perfil de empresa"), icon: Building2 },
    ...(canEdit ? [{ id: "members", label: tr("Members", "Miembros"), icon: Users }] : []),
    ...(canEdit || canWriteDocuments
      ? [{ id: "documents", label: tr("Documents", "Documentos"), icon: FileText }]
      : []),
  ];
  const documentViews: Tab[] = [
    ...(canWriteDocuments ? [{ id: "design", label: tr("Design", "Diseño"), icon: Palette }] : []),
    ...(canEdit ? [{ id: "files", label: tr("Files", "Archivos"), icon: FolderOpen }] : []),
  ];
  // The URL (direct links, browser history) wins; otherwise restore the last
  // section. Unavailable sections fall back without changing permissions.
  const requested = params.get("section") || remembered.section;
  const section = sections.some((s) => s.id === requested) ? requested : "preferences";
  const requestedView = params.get("view") || remembered.documents;
  const documentView = documentViews.some((v) => v.id === requestedView)
    ? requestedView
    : documentViews[0]?.id ?? "";
  const designOpen = section === "documents" && documentView === "design";

  const go = async (next: { section?: string; view?: string }) => {
    const target = { section: next.section ?? section, view: next.view ?? documentView };
    const leavingDesign =
      designOpen && !(target.section === "documents" && target.view === "design");
    if (leavingDesign) {
      const draft = useWorkspace.getState().incomeDrafts[DESIGN_DRAFT];
      if (draft?.busy) return;
      if (draft?.dirty) {
        if (!(await confirmMessage(t("docLeave"), "discard"))) return;
        // Discarded on request; an unconfirmed save stays locked until reload.
        if (!draft.uncertain)
          useWorkspace
            .getState()
            .setIncomeDraft(DESIGN_DRAFT, { values: {}, dirty: false, message: "" });
      }
    }
    setRemembered({ section: target.section, documents: target.view });
    const search = new URLSearchParams(params);
    search.set("section", target.section);
    if (target.section === "documents") search.set("view", target.view);
    else search.delete("view");
    setParams(search);
  };

  const fill = designOpen
    ? " workspace-fill"
    : section === "members" || (section === "documents" && documentView === "files")
      ? " table-workspace-host"
      : "";
  return (
    <div className={`settings-page${fill}`} data-section={section}>
      <header className="page-heading">
        <h1>{t("settings")}</h1>
      </header>
      <SettingsTabs
        tabs={sections}
        active={section}
        label={t("settings")}
        idPrefix="settings"
        disabled={busy}
        onSelect={(id) => void go({ section: id })}
        className="business-settings-tabs"
      />
      <div
        role="tabpanel"
        id={`settings-panel-${section}`}
        aria-labelledby={`settings-tab-${section}`}
        className={`settings-panel${fill ? " table-workspace-body" : ""}`}
      >
        {section === "profile" && <BusinessProfile />}
        {section === "members" && canEdit && <BusinessMembers />}
        {section === "documents" && (
          <>
            {documentViews.length > 1 && (
              <SettingsTabs
                tabs={documentViews}
                active={documentView}
                label={tr("Documents", "Documentos")}
                idPrefix="settings-documents"
                disabled={busy}
                onSelect={(id) => void go({ view: id })}
                className="settings-subtabs"
              />
            )}
            <div
              role={documentViews.length > 1 ? "tabpanel" : undefined}
              id={`settings-documents-panel-${documentView}`}
              aria-labelledby={
                documentViews.length > 1
                  ? `settings-documents-tab-${documentView}`
                  : undefined
              }
              className="settings-documents-panel"
            >
              {documentView === "design" && canWriteDocuments && (
                <DocumentDesignWorkspace
                  onOpenProfile={() => void go({ section: "profile" })}
                />
              )}
              {documentView === "files" && canEdit && <BusinessDocuments />}
            </div>
          </>
        )}
        {section === "preferences" && (
          <>
            <p className="settings-intro">{t("settingsIntro")}</p>
            <div className="settings-layout">
              <div className="settings-preferences">
                {quickSettings || (
                  <EditingSurface className="settings-section">
                    <h2>
                      <Monitor size={20} aria-hidden="true" />
                      {t("settingsAppearance")}
                    </h2>
                    <p>{t("settingsSession")}</p>
                    <div className="settings-controls">
                      <label htmlFor="settings-language">
                        {t("language")}
                        <select
                          id="settings-language"
                          aria-label={t("language")}
                          value={locale}
                          onChange={(e) =>
                            setLocale(e.target.value as "es" | "en")
                          }
                        >
                          <option value="es">Español</option>
                          <option value="en">English</option>
                        </select>
                      </label>
                      <label htmlFor="settings-theme">
                        {t("theme")}
                        <select
                          id="settings-theme"
                          aria-label={t("theme")}
                          value={theme}
                          onChange={(e) => onThemeChange(e.target.value)}
                        >
                          <option value="system">{t("system")}</option>
                          <option value="light">{t("light")}</option>
                          <option value="dark">{t("dark")}</option>
                        </select>
                      </label>
                      <label className="settings-toggle">
                        <input
                          type="checkbox"
                          checked={compact}
                          onChange={onToggleCompact}
                        />
                        {t("settingsCompact")}
                      </label>
                    </div>
                  </EditingSurface>
                )}
              </div>
              <aside className="settings-context">
                <EditingSurface className="settings-section">
                  <h2>
                    <UserRound size={20} aria-hidden="true" />
                    {t("settingsAccount")}
                  </h2>
                  <strong>{user.name || user.userName}</strong>
                  {user.name && (
                    <p className="settings-username">@{user.userName}</p>
                  )}
                </EditingSurface>
                <EditingSurface className="settings-section">
                  <h2>
                    <Building2 size={20} aria-hidden="true" />
                    {t("business")}
                  </h2>
                  <strong>{business.name}</strong>
                  <div className="settings-context-actions">
                    <Button
                      variant="secondary"
                      onClick={() => void go({ section: "profile" })}
                    >
                      {tr("View business profile", "Ver perfil de empresa")}
                    </Button>
                    {canWriteDocuments && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          void go({ section: "documents", view: "design" })
                        }
                      >
                        <Palette size={16} aria-hidden="true" />
                        {tr("Document design", "Diseño de documentos")}
                      </Button>
                    )}
                  </div>
                </EditingSurface>
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
