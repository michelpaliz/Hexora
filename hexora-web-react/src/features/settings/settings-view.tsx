import { Monitor, Building2, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import BusinessProfile from "@/features/dashboard/business-profile";
import { BusinessMembers } from "@/features/dashboard/business-members";
import { BusinessDocuments } from "@/features/dashboard/business-documents";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { useWorkspace } from "@/stores/workspace";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n";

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
  const { user } = useSession();
  const { business } = useBusiness();
  const [section, setSection] = useState("preferences");
  const { canEdit } = useCalendarAccess();
  const busy = useWorkspace((s) =>
    Object.values(s.incomeDrafts).some((d) => d.busy),
  );
  const sections = [
    ["preferences", locale === "es" ? "Preferencias" : "Preferences"],
    ["profile", locale === "es" ? "Perfil de empresa" : "Business profile"],
    ...(canEdit
      ? [
          ["members", locale === "es" ? "Miembros" : "Members"],
          ["documents", locale === "es" ? "Documentos" : "Documents"],
        ]
      : []),
  ];
  return (
    <div
      className={`settings-page${["members", "documents"].includes(section) ? " table-workspace-host" : ""}`}
    >
      <header className="page-heading">
        <h1>{t("settings")}</h1>
      </header>
      <nav className="business-settings-tabs" aria-label={t("settings")}>
        {sections.map(([key, label]) => (
          <button
            key={key}
            className="button"
            aria-pressed={section === key}
            disabled={busy}
            onClick={() => setSection(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {section === "profile" && <BusinessProfile />}
      {section === "members" && canEdit && <BusinessMembers />}
      {section === "documents" && canEdit && <BusinessDocuments />}
      {section === "preferences" && (
        <>
          <p>{t("settingsIntro")}</p>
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
                <Button
                  variant="secondary"
                  onClick={() => setSection("profile")}
                >
                  {locale === "es"
                    ? "Ver perfil de empresa"
                    : "View business profile"}
                </Button>
              </EditingSurface>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
