import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  House,
  LogOut,
  Megaphone,
  Plus,
  Search,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { useSession, flutterUrl } from "@/app/session";
import { entityId, type Business } from "@/services/contracts";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { State } from "@/components/surfaces";
import { IdentityAvatar } from "@/components/identity-avatar";
import {
  homeNewsSchema,
  newsHasNextPage,
  safeTime,
} from "@/features/dashboard/home-data";
import "./welcome.css";

const CreateGroup = lazy(() => import("@/features/groups/create-group"));
const NEWS_PAGE = 10;

/** Demonstration businesses are provisioned with a "(Demo)" name suffix. No
 *  API flag exists, so only that explicit marker is recognised. */
const DEMO_SUFFIX = /\s*\(demo\)\s*$/i;
const isDemoBusiness = (name: string) => DEMO_SUFFIX.test(name);

export default function Welcome({
  businesses,
  onSelect,
}: {
  businesses: Business[];
  onSelect: (id: string) => void;
}) {
  const { user, signOut } = useSession();
  const { t, locale, setLocale } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState("welcome-top");
  const [allNews, setAllNews] = useState(false);
  const [openNews, setOpenNews] = useState<string>();
  const searchInput = useRef<HTMLInputElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const favoritesKey = `hexora.react.favorites.${entityId(user)}`;
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return z
        .array(z.string())
        .parse(JSON.parse(localStorage.getItem(favoritesKey) || "[]"));
    } catch {
      return [];
    }
  });
  const news = useInfiniteQuery({
    queryKey: ["announcements", entityId(user), locale, "welcome"],
    initialPageParam: 1,
    queryFn: async ({ signal, pageParam }) =>
      homeNewsSchema.parse(
        await api.request(
          `/announcements?${new URLSearchParams({ language: locale, placement: "home", page: String(pageParam), limit: String(NEWS_PAGE) })}`,
          { signal },
        ),
      ),
    getNextPageParam: (last, pages) =>
      newsHasNextPage(last, pages.length, NEWS_PAGE)
        ? pages.length + 1
        : undefined,
  });
  const announcements = news.data?.pages.flatMap((p) => p.announcements) ?? [];
  const shownNews = allNews ? announcements : announcements.slice(0, 1);

  // The profile menu closes on Escape (returning focus) and outside presses.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (
        !menu.current?.contains(target) &&
        !target.closest?.("[data-profile-trigger]")
      )
        setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    menu.current?.querySelector<HTMLElement>("a, button, select")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [menuOpen]);

  const name = user.name || user.userName;
  const now = new Date();
  const greeting =
    now.getHours() < 12
      ? "greetingMorning"
      : now.getHours() < 20
        ? "greetingAfternoon"
        : "greetingEvening";
  const normalize = (value: string) =>
    value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase(locale);
  const favoriteCount = businesses.filter((b) =>
    favorites.includes(entityId(b)),
  ).length;
  const rows = businesses.filter(
    (b) =>
      normalize(b.name).includes(normalize(search.trim())) &&
      (!onlyFavorites || favorites.includes(entityId(b))),
  );
  const legacy = (path: string) => `${flutterUrl.split("#")[0]}#${path}`;
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
      new Date(value),
    );
  function toggle(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((value) => value !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(next));
    } catch {
      /* Memory-only favorites. */
    }
  }
  const jump = (id: string) => {
    setSection(id);
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };
  const bottomItems = [
    { id: "welcome-top", label: tr("Home", "Inicio"), icon: House },
    { id: "business-picker", label: t("chooseBusiness"), icon: Building2 },
    { id: "welcome-news", label: tr("News", "Novedades"), icon: Megaphone },
  ];

  return (
    <div className="welcome-page">
      <header className="welcome-nav">
        <a className="welcome-brand" href="#welcome-top">
          <img src={`${import.meta.env.BASE_URL}assets/logo_icon.png`} alt="" />
          Hexora
        </a>
        <nav aria-label={t("menu")} className="welcome-nav-links">
          <a href="#business-picker">
            <Building2 size={18} aria-hidden="true" />
            {t("chooseBusiness")}
          </a>
          <a href="#welcome-news">
            <Megaphone size={18} aria-hidden="true" />
            {t("welcomeNews")}
          </a>
        </nav>
        <button
          ref={menuButton}
          type="button"
          className="welcome-profile-trigger"
          data-profile-trigger
          aria-label={tr(`Profile menu: ${name}`, `Menú de perfil: ${name}`)}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <IdentityAvatar
            className="welcome-avatar"
            name={name}
            photoUrl={user.photoUrl}
          />
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {menuOpen && (
          <div
            ref={menu}
            id={menuId}
            className="welcome-profile-menu"
            role="group"
            aria-label={tr("Profile", "Perfil")}
          >
            <div className="welcome-profile-identity">
              <strong>{name}</strong>
              {user.name && <span>@{user.userName}</span>}
            </div>
            <a href={legacy("/profile-details")}>
              <UserRound size={18} aria-hidden="true" />
              {t("welcomeProfile")}
            </a>
            <label className="welcome-profile-language">
              {t("language")}
              <select
                aria-label={t("language")}
                value={locale}
                onChange={(event) =>
                  setLocale(event.target.value as "en" | "es")
                }
              >
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </label>
            <a href={flutterUrl}>
              <CircleHelp size={18} aria-hidden="true" />
              {t("welcomeHelp")}
            </a>
            <button type="button" onClick={signOut}>
              <LogOut size={18} aria-hidden="true" />
              {t("signOut")}
            </button>
          </div>
        )}
      </header>
      <main id="welcome-top">
        <section className="welcome-greeting">
          <h1>
            {t(greeting)}, {name}
          </h1>
          <p>
            {new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(now)}
          </p>
        </section>
        <section
          id="business-picker"
          className="business-picker"
          aria-labelledby="business-picker-title"
        >
          <header className="welcome-section-heading">
            <h2 id="business-picker-title">{t("selectBusiness")}</h2>
          </header>
          <CompactPageToolbar
            className="business-picker-tools"
            tabs={
              <div
                className="business-picker-filters"
                role="group"
                aria-label={t("chooseBusiness")}
              >
                <button
                  type="button"
                  aria-pressed={!onlyFavorites}
                  onClick={() => setOnlyFavorites(false)}
                >
                  {tr("All", "Todos")} <span>({businesses.length})</span>
                </button>
                <button
                  type="button"
                  aria-pressed={onlyFavorites}
                  onClick={() => setOnlyFavorites(true)}
                >
                  <Star size={14} aria-hidden="true" />
                  {t("favorites")} <span>({favoriteCount})</span>
                </button>
              </div>
            }
            search={
              <label className="search welcome-search">
                <Search size={16} aria-hidden="true" />
                <input
                  ref={searchInput}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label={t("businessSearch")}
                  placeholder={t("businessSearch")}
                />
                {search && (
                  <Button
                    variant="ghost"
                    className="business-search-clear"
                    aria-label={t("businessClearSearch")}
                    title={t("businessClearSearch")}
                    onClick={() => {
                      setSearch("");
                      searchInput.current?.focus();
                    }}
                  >
                    <X size={16} aria-hidden="true" />
                  </Button>
                )}
              </label>
            }
            primary={
              <Button
                className="create-group-trigger welcome-compact-button"
                aria-label={t("welcomeCreate")}
                title={t("welcomeCreate")}
                onClick={() => setCreating(true)}
              >
                <Plus size={16} aria-hidden="true" />
                {tr("Create", "Crear")}
              </Button>
            }
          />
          <p className="business-picker-count" role="status">
            {t("chooseBusiness")}: {rows.length} / {businesses.length}
          </p>
          <ul className="welcome-business-grid">
            {rows.map((business) => {
              const id = entityId(business);
              const favorite = favorites.includes(id);
              const demo = isDemoBusiness(business.name);
              return (
                <li
                  key={id}
                  className="welcome-business-card"
                  data-demo={demo || undefined}
                >
                  <button
                    type="button"
                    className="welcome-business-open"
                    aria-label={business.name}
                    onClick={() => onSelect(id)}
                  >
                    <IdentityAvatar
                      className="welcome-business-icon"
                      name={business.name}
                      photoUrl={business.photoUrl}
                      fit="contain"
                      fallback={<Building2 size={18} />}
                    />
                    <span className="welcome-business-copy">
                      <span className="welcome-business-name">
                        <strong>
                          {demo
                            ? business.name.replace(DEMO_SUFFIX, "")
                            : business.name}
                        </strong>
                        {demo && (
                          <span className="welcome-demo-badge">
                            {tr("Demo", "Demo")}
                          </span>
                        )}
                      </span>
                      {business.description && (
                        <span
                          className="welcome-business-description"
                          title={business.description}
                        >
                          {business.description}
                        </span>
                      )}
                    </span>
                  </button>
                  <Button
                    className="welcome-star"
                    variant="ghost"
                    aria-label={`${t(favorite ? "businessRemoveFavorite" : "businessAddFavorite")}: ${business.name}`}
                    title={t(
                      favorite
                        ? "businessRemoveFavorite"
                        : "businessAddFavorite",
                    )}
                    aria-pressed={favorite}
                    onClick={() => toggle(id)}
                  >
                    <Star
                      size={18}
                      aria-hidden="true"
                      fill={favorite ? "currentColor" : "none"}
                    />
                  </Button>
                  <ChevronRight
                    className="welcome-business-enter"
                    size={18}
                    aria-hidden="true"
                  />
                </li>
              );
            })}
          </ul>
          {!rows.length && (
            <div className="business-picker-empty">
              {onlyFavorites && !search ? (
                <Star size={24} aria-hidden="true" />
              ) : (
                <Search size={24} aria-hidden="true" />
              )}
              <h3>
                {t(
                  !businesses.length
                    ? "noBusiness"
                    : onlyFavorites && !search
                      ? "businessNoFavorites"
                      : "businessNoMatch",
                )}
              </h3>
              {businesses.length > 0 && (
                <>
                  <p>
                    {t(
                      onlyFavorites && !search
                        ? "businessFavoritesHint"
                        : "businessSearchHint",
                    )}
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch("");
                      setOnlyFavorites(false);
                      searchInput.current?.focus();
                    }}
                  >
                    {t("businessShowAll")}
                  </Button>
                </>
              )}
            </div>
          )}
        </section>
        <section
          id="welcome-news"
          className="welcome-news"
          aria-labelledby="welcome-news-title"
        >
          <header className="welcome-section-heading">
            <h2 id="welcome-news-title">{t("welcomeNews")}</h2>
            {announcements.length > 1 && (
              <Button
                variant="ghost"
                className="welcome-compact-button"
                aria-expanded={allNews}
                aria-controls="welcome-news-list"
                onClick={() => setAllNews((value) => !value)}
              >
                {allNews
                  ? tr("Show latest", "Ver la última")
                  : tr("View all", "Ver todas")}
              </Button>
            )}
          </header>
          {news.isPending ? (
            <State>{t("loading")}</State>
          ) : news.isError && !announcements.length ? (
            <State error>
              {t("error")}
              <Button variant="ghost" onClick={() => void news.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : !announcements.length ? (
            <p className="welcome-muted">{t("welcomeNoNews")}</p>
          ) : (
            <>
              <ul id="welcome-news-list" className="welcome-news-list">
                {shownNews.map((item, index) => {
                  const key = item.id || item._id || `news-${index}`;
                  const expanded = openNews === key;
                  const panel = `welcome-news-detail-${index}`;
                  return (
                    <li key={key} className="welcome-news-item">
                      <button
                        id={`${panel}-trigger`}
                        type="button"
                        className="welcome-news-row"
                        aria-expanded={expanded}
                        aria-controls={panel}
                        onClick={() => setOpenNews(expanded ? undefined : key)}
                      >
                        <Megaphone size={18} aria-hidden="true" />
                        <span className="welcome-news-copy">
                          <strong>{item.title}</strong>
                          {!expanded && <span>{item.description}</span>}
                        </span>
                        {safeTime(item.publishedAt) > 0 && (
                          <time dateTime={item.publishedAt!}>
                            {date(item.publishedAt!)}
                          </time>
                        )}
                        <ChevronDown
                          size={16}
                          aria-hidden="true"
                          className="welcome-news-chevron"
                        />
                      </button>
                      {expanded && (
                        <div
                          id={panel}
                          className="welcome-news-detail"
                          role="region"
                          aria-labelledby={`${panel}-trigger`}
                        >
                          <p>{item.description}</p>
                          {item.content && <p>{item.content}</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {allNews && news.hasNextPage && (
                <Button
                  variant="ghost"
                  className="welcome-compact-button"
                  disabled={news.isFetchingNextPage}
                  onClick={() => void news.fetchNextPage()}
                >
                  {news.isFetchingNextPage
                    ? t("loading")
                    : tr("Load more", "Cargar más")}
                </Button>
              )}
              {news.isError && (
                <State error>
                  {t("error")}
                  <Button variant="ghost" onClick={() => void news.refetch()}>
                    {t("retry")}
                  </Button>
                </State>
              )}
            </>
          )}
        </section>
        <section
          id="welcome-help"
          className="welcome-quick"
          aria-labelledby="welcome-quick-title"
        >
          <h2 id="welcome-quick-title" className="welcome-section-title">
            {t("welcomeShortcuts")}
          </h2>
          <div className="welcome-shortcuts">
            <a href={legacy("/profile-details")}>
              <UserRound size={18} aria-hidden="true" />
              {t("welcomeProfile")}
              <ChevronRight
                className="welcome-shortcut-arrow"
                size={16}
                aria-hidden="true"
              />
            </a>
            <a href={flutterUrl}>
              <CircleHelp size={18} aria-hidden="true" />
              {t("welcomeHelp")}
              <ChevronRight
                className="welcome-shortcut-arrow"
                size={16}
                aria-hidden="true"
              />
            </a>
          </div>
        </section>
      </main>
      <nav
        className="welcome-bottom-nav"
        aria-label={tr("Main sections", "Secciones principales")}
      >
        {bottomItems.map(({ id, label, icon: Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={section === id ? "location" : undefined}
            onClick={(event) => {
              event.preventDefault();
              jump(id);
            }}
          >
            <Icon size={20} aria-hidden="true" />
            {label}
          </a>
        ))}
        <button
          type="button"
          data-profile-trigger
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <UserRound size={20} aria-hidden="true" />
          {tr("Profile", "Perfil")}
        </button>
      </nav>
      {creating && (
        <Suspense fallback={<p role="status">{t("loading")}</p>}>
          <CreateGroup
            key={entityId(user)}
            onClose={() => setCreating(false)}
            onOpen={onSelect}
          />
        </Suspense>
      )}
    </div>
  );
}
