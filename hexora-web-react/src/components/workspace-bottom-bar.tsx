import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Menu,
  MoreHorizontal,
  ArrowLeft,
  CloudSun,
  Download,
  SlidersHorizontal,
  Users,
  Building2,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { z } from "zod";
import { useLocale } from "@/i18n";
import { useSession, flutterUrl } from "@/app/session";
import { api } from "@/services/api";
import { entityId, type Business } from "@/services/contracts";
import { Button } from "./ui/button";
import { Help } from "./ui/tooltip";
import { NavigationIcon } from "./navigation-icon";
import { IdentityAvatar } from "./identity-avatar";
import { useDownloadJobs } from "@/features/downloads/use-download-jobs";
import { DownloadsPanel } from "@/features/downloads/downloads-panel";
import { useMobileNavigation } from "./mobile-navigation";
import "./global-bar.css";

export const weatherSchema = z.object({
  location: z.string(),
  forecast: z.array(
    z.object({
      date: z.string(),
      minTemp: z.number().finite(),
      maxTemp: z.number().finite(),
      skyDescription: z.string(),
    }),
  ),
});

export function WorkspaceBottomBar({
  onMenu,
  business,
  businesses,
  onBusiness,
  onBusinesses,
  onNotifications,
  onSignOut,
  canNotify,
  canMembers,
  onMembers,
  preferences,
  collapsed = false,
  barPosition,
  onTogglePosition,
  positionDisabled,
}: {
  onMenu?: () => void;
  business: Business;
  businesses: Business[];
  onBusiness: (id: string) => void;
  onBusinesses: () => void;
  onNotifications: () => void;
  onSignOut: () => void;
  canNotify: boolean;
  canMembers: boolean;
  onMembers?: () => void;
  preferences: ReactNode;
  collapsed?: boolean;
  barPosition: "top" | "bottom";
  onTogglePosition: () => void;
  positionDisabled: boolean;
}) {
  const { t, locale } = useLocale();
  // Phones: secondary actions start collapsed. The bar is not remounted on
  // navigation (only on business change), so the choice survives module changes.
  const [mobileActions, setMobileActions] = useState(false);
  const mobile = useMobileNavigation();
  const secondaryRef = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState(Infinity);
  const { user } = useSession();
  const moveLabel =
    locale === "es"
      ? barPosition === "top"
        ? "Mover barra abajo"
        : "Mover barra arriba"
      : barPosition === "top"
        ? "Move bar to bottom"
        : "Move bar to top";
  const barRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<
    "preferences" | "profile" | "downloads" | "members" | "overflow" | null
  >(null);
  // How many evenly distributed secondary actions fit in one row on phones.
  useLayoutEffect(() => {
    const node = secondaryRef.current;
    if (!mobile || !node) {
      setSlots(Infinity);
      return;
    }
    const measure = () => setSlots(Math.max(2, Math.floor(node.clientWidth / 58)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [mobile]);
  useLayoutEffect(() => {
    if (!panel) return;
    const bar = barRef.current;
    const popup = panelRef.current;
    if (!bar || !popup) return;
    const measure = () => {
      const rect = bar.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const isTop = matchMedia("(max-width: 700px)").matches ||
        bar
          .closest("[data-bar-position]")
          ?.getAttribute("data-bar-position") === "top";
      const available = isTop ? bottom - rect.bottom : rect.top - top;
      popup.style.setProperty(
        "--popover-available-height",
        `${Math.max(0, available - 16)}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  });
  useEffect(() => {
    if (!panel) return;
    panelRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setPanel(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        document.getElementById(`bottom-${panel}`)?.focus();
        setPanel(null);
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);
  const location = user.location?.trim();
  const weather = useQuery({
    queryKey: [
      "business",
      `${entityId(user)}:${entityId(business)}`,
      "weather",
      location,
    ],
    enabled: !!location,
    queryFn: async ({ signal }) =>
      weatherSchema.parse(
        await api.request(`/weather/${encodeURIComponent(location!)}?days=1`, {
          signal,
        }),
      ),
    staleTime: 600_000,
    retry: false,
  });
  const day = weather.data?.forecast[0];
  const name = user.name || user.userName;
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const downloads = useDownloadJobs({
    scope: `${entityId(user)}:${entityId(business)}`,
    groupId: entityId(business),
    tr,
  });
  // Files that become ready while the panel is open count as seen.
  useEffect(() => {
    if (panel === "downloads" && downloads.newReady) downloads.markSeen();
  }, [panel, downloads.newReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (value: typeof panel) => {
    if (value === "downloads" && panel !== "downloads") {
      downloads.markSeen();
      if (!downloads.jobs.isFetching) void downloads.jobs.refetch();
    }
    setPanel(panel === value ? null : value);
  };
  const downloadsState = [
    downloads.newReady
      ? tr(`${downloads.newReady} listas`, `${downloads.newReady} ready`)
      : "",
    downloads.active
      ? tr(`${downloads.active} en preparación`, `${downloads.active} in progress`)
      : "",
  ]
    .filter(Boolean)
    .join(", ");
  const downloadsLabel = downloadsState
    ? `${t("barDownloads")}: ${downloadsState}`
    : t("barDownloads");
  const label = (key: string, text: string) => (
    <span className="bar-label" aria-hidden="true" data-bar-label={key}>
      {text}
    </span>
  );
  type BarItem = "weather" | "downloads" | "members" | "preferences" | "profile" | "businesses";
  const short: Record<BarItem, string> = {
    weather: tr("Tiempo", "Weather"),
    downloads: t("barDownloads"),
    members: tr("Equipo", "Team"),
    preferences: tr("Ajustes", "Settings"),
    profile: t("barProfile"),
    businesses: t("chooseBusiness"),
  };
  // Phone secondary row, in display order; unauthorised actions are never listed.
  const mobileItems: BarItem[] = [
    "weather",
    "downloads",
    ...(canMembers ? (["members"] as const) : []),
    "preferences",
    "profile",
    "businesses",
  ];
  const overflowing = mobile && mobileItems.length > slots;
  const overflowKeys = overflowing ? mobileItems.slice(slots - 1) : [];
  const hidden = (key: BarItem) =>
    overflowKeys.includes(key) || undefined;
  const runItem = (key: BarItem) => {
    if (key === "weather") window.open(`${flutterUrl}#/profile-details`, "_blank", "noopener,noreferrer");
    else if (key === "businesses") onBusinesses();
    else if (key === "members" && onMembers) {
      setPanel(null);
      onMembers();
    } else toggle(key as "downloads" | "members" | "preferences" | "profile");
  };
  const weatherLabel = !location
    ? t("weatherNoLocation")
    : day
      ? `${weather.data?.location} · ${day.skyDescription}`
      : weather.isPending
        ? t("loading")
        : t("weatherUnavailable");
  const businessType = business.businessType?.trim();
  const notifications = (className: string) =>
    canNotify && (
      <Help className="bar-tooltip" label={t("notifications")}>
        <Button
          variant="ghost"
          size="icon"
          className={className}
          aria-label={t("notifications")}
          onClick={() => {
            setPanel(null);
            onNotifications();
          }}
        >
          <NavigationIcon destination="notifications" size={20} />
        </Button>
      </Help>
    );
  const moreLabel = locale === "es" ? "Más acciones" : "More actions";
  return (
    <footer
      ref={barRef}
      className={`global-bottom-bar ${mobileActions ? "mobile-actions-open" : ""} ${collapsed ? "bar-collapsed" : ""} ${panel ? "bar-panel-open" : ""}`}
      aria-label={t("workspaceBar")}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // Close the innermost layer first: an open panel, then the secondary row.
        if (panel) {
          document.getElementById(`bottom-${panel}`)?.focus();
          setPanel(null);
        } else if (mobileActions) {
          setMobileActions(false);
          barRef.current?.querySelector<HTMLButtonElement>(".bar-more-toggle")?.focus();
        }
      }}
    >
      <Help className="bar-tooltip" label={t("menu")}>
        <Button className="mobile-chrome-control" variant="ghost" size="icon" aria-label={t("menu")} onClick={onMenu}><Menu size={20}/></Button>
      </Help>
      <Help className="bar-tooltip" label={t("chooseBusiness")}>
        <Button
          variant="ghost"
          className="bottom-brand"
          onClick={onBusinesses}
          aria-label={t("chooseBusiness")}
        >
          <img src={`${import.meta.env.BASE_URL}assets/logo_icon.png`} alt="" />
        </Button>
      </Help>
      <span className="bottom-context-separator" aria-hidden="true" />
      <div className="bottom-business">
        <IdentityAvatar kind="business" name={business.name} photoUrl={business.photoUrl} className="bottom-business-photo" fallback={<Building2 size={18} />} />
        <span className="bottom-business-copy" aria-hidden="true">
          <span className="bottom-business-name">{business.name}</span>
          <span className="bottom-business-label">{businessType || t("business")}</span>
        </span>
        <ChevronDown className="bottom-business-chevron utility-context-chevron" size={14} strokeWidth={1.75} aria-hidden="true" />
        <Help className="bar-tooltip" label={`${t("chooseBusiness")} · ${business.name}`}>
          <select aria-label={t("business")} value={entityId(business)} onChange={(e) => {
            setPanel(null);
            onBusiness(e.target.value);
          }}>
            {businesses.map((group) => <option key={entityId(group)} value={entityId(group)}>{group.name}</option>)}
          </select>
        </Help>
      </div>
      {notifications("mobile-chrome-control bar-mobile-notifications")}
      <Help className="bar-tooltip" label={moreLabel}>
        <Button
          className="mobile-chrome-control bar-more-toggle"
          variant="ghost"
          size="icon"
          aria-label={moreLabel}
          aria-expanded={mobileActions}
          aria-controls="workspace-bar-secondary"
          onClick={() => {
            if (mobileActions && panel) setPanel(null);
            setMobileActions(!mobileActions);
          }}
        >
          <MoreHorizontal className="bar-more-icon" size={20} aria-hidden="true" />
          <ChevronUp className="bar-less-icon" size={20} aria-hidden="true" />
        </Button>
      </Help>
      {/* Desktop: `display: contents`, so weather and actions stay inline.
          Phones: one collapsible row that takes no space while closed. */}
      <div
        ref={secondaryRef}
        id="workspace-bar-secondary"
        className="bar-secondary"
        data-open={mobileActions || undefined}
        inert={mobile && !mobileActions ? true : undefined}
      >
        <div className="bar-secondary-content">
      <Help className="bar-tooltip" label={weatherLabel}>
        <a className="bottom-weather" data-bar-hidden={hidden("weather")} href={`${flutterUrl}#/profile-details`} target="_blank" rel="noopener noreferrer" aria-label={`${!location ? t("weatherNoLocation") : weather.data?.location || location} · ${t("welcomeProfile")}`}>
          <CloudSun size={20} aria-hidden="true" />
          {day ? <strong>{`${new Intl.NumberFormat(locale).format(day.minTemp)}–${new Intl.NumberFormat(locale).format(day.maxTemp)} °C`}</strong> : label("weather", short.weather)}
        </a>
      </Help>
      <div className="bottom-actions">
      <Help className="bar-tooltip" label={moveLabel}>
        <Button
          variant="ghost"
          size="icon"
          className="bottom-position bar-desktop-only"
          aria-label={moveLabel}
          disabled={positionDisabled}
          onClick={onTogglePosition}
        >
          {barPosition === "top" ? (
            <ChevronDown size={16} />
          ) : (
            <ChevronUp size={16} />
          )}
        </Button>
      </Help>

        {(
          [
            "downloads",
            ...(canMembers ? (["members"] as const) : []),
            "preferences",
          ] as const
        ).map((item) => (
          <Help className="bar-tooltip"
            key={item}
            label={t(
              item === "downloads"
                ? "barDownloads"
                : item === "members"
                  ? "barMembers"
                  : "barPreferences",
            )}
          >
            <Button
              id={`bottom-${item}`}
              variant="ghost"
              size="icon"
              data-bar-hidden={hidden(item)}
              aria-expanded={panel === item}
              aria-controls={panel === item ? "workspace-bar-panel" : undefined}
              aria-haspopup={item === "members" && onMembers ? undefined : "dialog"}
              aria-label={
                item === "downloads"
                  ? downloadsLabel
                  : t(item === "members" ? "barMembers" : "barPreferences")
              }
              className={item === "downloads" ? "bottom-downloads-button" : undefined}
              data-active={item === "downloads" && downloads.active ? true : undefined}
              onClick={() => {
                if (item === "members" && onMembers) { setPanel(null); onMembers(); }
                else toggle(item as "downloads" | "members" | "preferences");
              }}
            >
              {item === "downloads" ? (
                <>
                  <Download size={20} />
                  {downloads.newReady > 0 && (
                    <span className="bottom-downloads-badge" aria-hidden="true">
                      {downloads.newReady > 9 ? "9+" : downloads.newReady}
                    </span>
                  )}
                </>
              ) : item === "members" ? (
                <Users size={20} />
              ) : (
                <SlidersHorizontal size={20} />
              )}
              {label(item, short[item])}
            </Button>
          </Help>
        ))}
        {notifications("bar-desktop-only")}
        <Help className="bar-tooltip" label={`${t("barProfile")}: ${name}`}>
          <Button
            id="bottom-profile"
            variant="ghost"
            className="bottom-avatar"
            data-bar-hidden={hidden("profile")}
            aria-label={`${t("barProfile")}: ${name}`}
            aria-expanded={panel === "profile"}
            onClick={() => toggle("profile")}
          >
            <IdentityAvatar kind="person" name={name} photoUrl={user.photoUrl} />
            {label("profile", short.profile)}
          </Button>
        </Help>
        {/* Desktop already returns to businesses from the brand logo; phones hide that logo. */}
        <Help className="bar-tooltip" label={t("backToBusinesses")}>
          <Button
            variant="ghost"
            size="icon"
            className="bar-mobile-only"
            data-bar-hidden={hidden("businesses")}
            aria-label={t("backToBusinesses")}
            onClick={onBusinesses}
          >
            <ArrowLeft size={20} />
            {label("businesses", short.businesses)}
          </Button>
        </Help>
        {overflowing && (
          <Help className="bar-tooltip" label={moreLabel}>
            <Button
              id="bottom-overflow"
              variant="ghost"
              size="icon"
              className="bar-mobile-only bar-overflow-button"
              aria-label={`${moreLabel}: ${overflowKeys.map((key) => short[key]).join(", ")}`}
              aria-expanded={panel === "overflow"}
              aria-haspopup="menu"
              onClick={() => setPanel(panel === "overflow" ? null : "overflow")}
            >
              <MoreHorizontal size={20} />
              {label("overflow", tr("Más", "More"))}
            </Button>
          </Help>
        )}
      </div>
        </div>
      </div>
      {panel && (
        <section
          ref={panelRef}
          id="workspace-bar-panel"
          role="dialog"
          className={`bottom-popover ${panel === "preferences" ? "quick-popover" : ""}`}
          aria-label={
            panel === "overflow"
              ? moreLabel
              : t(
                  panel === "preferences"
                    ? "barPreferences"
                    : panel === "profile"
                      ? "barProfile"
                      : panel === "members"
                        ? "barMembers"
                        : "barDownloads",
                )
          }
        >
          <div className="bottom-popover-heading">
            <strong>
              {panel === "overflow"
                ? moreLabel
                : t(
                    panel === "preferences"
                      ? "barPreferences"
                      : panel === "profile"
                        ? "barProfile"
                        : panel === "members"
                          ? "barMembers"
                          : "barDownloads",
                  )}
            </strong>
            <Button
              variant="ghost"
              onClick={() => {
                document.getElementById(`bottom-${panel}`)?.focus();
                setPanel(null);
              }}
            >
              {t("close")}
            </Button>
          </div>
          {panel === "overflow" ? (
            <div className="bar-overflow-menu" role="menu">
              {overflowKeys.map((key) => (
                <Button
                  key={key}
                  role="menuitem"
                  variant="ghost"
                  onClick={() => {
                    if (["weather", "businesses", "members"].includes(key)) setPanel(null);
                    runItem(key);
                  }}
                >
                  {key === "weather" ? <CloudSun size={20} aria-hidden="true" />
                    : key === "downloads" ? <Download size={20} aria-hidden="true" />
                    : key === "members" ? <Users size={20} aria-hidden="true" />
                    : key === "preferences" ? <SlidersHorizontal size={20} aria-hidden="true" />
                    : key === "profile" ? <IdentityAvatar kind="person" name={name} photoUrl={user.photoUrl} />
                    : <ArrowLeft size={20} aria-hidden="true" />}
                  {key === "weather" ? weatherLabel : key === "businesses" ? t("backToBusinesses") : key === "members" ? t("barMembers") : key === "preferences" ? t("barPreferences") : short[key]}
                </Button>
              ))}
            </div>
          ) : panel === "preferences" ? (
            <div
              onClick={(event) => {
                if ((event.target as Element).closest(".quick-all"))
                  setPanel(null);
              }}
            >
              {preferences}
            </div>
          ) : panel === "profile" ? (
            <>
              <p>{name}</p>
              <a
                href={`${flutterUrl}#/profile-details`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("welcomeProfile")} ↗
              </a>
              <Button variant="ghost" onClick={onSignOut}>
                {t("signOut")}
              </Button>
            </>
          ) : panel === "downloads" ? (
            <DownloadsPanel downloads={downloads} locale={locale} tr={tr} />
          ) : (
            <>
              <p>{t("barLegacy")}</p>
              <a href={flutterUrl} target="_blank" rel="noopener noreferrer">
                {t("legacy")} ↗
              </a>
            </>
          )}
        </section>
      )}
    </footer>
  );
}
