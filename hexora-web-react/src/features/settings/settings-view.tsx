import { Monitor, Building2, UserRound, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { EditingSurface } from "@/components/surfaces";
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
  return (
    <div className="settings-page">
      <header className="page-heading">
        <h1>{t("settings")}</h1>
      </header>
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
                    onChange={(e) => setLocale(e.target.value as "es" | "en")}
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
            {user.name && <p className="settings-username">@{user.userName}</p>}
          </EditingSurface>
          <EditingSurface className="settings-section">
            <h2>
              <Building2 size={20} aria-hidden="true" />
              {t("business")}
            </h2>
            <strong>{business.name}</strong>
            <p>{t("settingsBusinessNote")}</p>
            <a
              href={flutterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="settings-legacy"
            >
              {t("legacy")}
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          </EditingSurface>
        </aside>
      </div>
    </div>
  );
}
