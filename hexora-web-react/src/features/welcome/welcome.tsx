import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { lazy, Suspense, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  Building2,
  House,
  Megaphone,
  Search,
  Star,
  ArrowRight,
  UserRound,
  Plus,
  CircleHelp,
  Sunrise,
  X,
} from "lucide-react";
import { useSession, flutterUrl } from "@/app/session";
import { entityId, type Business } from "@/services/contracts";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { IdentityAvatar } from "@/components/identity-avatar";

const CreateGroup = lazy(() => import("@/features/groups/create-group"));

const newsSchema = z.object({
  announcements: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      content: z.string().optional(),
      publishedAt: z.string().nullish(),
    }),
  ),
});

export default function Welcome({
  businesses,
  onSelect,
}: {
  businesses: Business[];
  onSelect: (id: string) => void;
}) {
  const { user, signOut } = useSession();
  const { t, locale, setLocale } = useLocale();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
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
  const news = useQuery({
    queryKey: ["announcements", entityId(user), locale],
    queryFn: async ({ signal }) =>
      newsSchema.parse(
        await api.request(
          `/announcements?${new URLSearchParams({ language: locale, placement: "home", page: "1", limit: "3" })}`,
          { signal },
        ),
      ),
  });
  const name = user.name || user.userName;
  const now = new Date();
  const greeting =
    now.getHours() < 12
      ? "greetingMorning"
      : now.getHours() < 20
        ? "greetingAfternoon"
        : "greetingEvening";
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase(locale);
  const rows = businesses.filter(
    (b) =>
      normalize(b.name).includes(normalize(search.trim())) &&
      (!onlyFavorites || favorites.includes(entityId(b))),
  );
  const legacy = (path: string) => `${flutterUrl.split("#")[0]}#${path}`;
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
  return (
    <div className="welcome-page">
      <header className="welcome-nav">
        <a className="welcome-brand" href="#welcome-top">
          <img src={`${import.meta.env.BASE_URL}assets/logo_icon.png`} alt="" />
          Hexora
        </a>
        <nav aria-label={t("menu")}>
          <a href="#welcome-top">
            <House size={18} />
            {t("home")}
          </a>
          <a href="#business-picker">
            <Building2 size={18} />
            {t("chooseBusiness")}
          </a>
          <a href="#welcome-news">
            <Megaphone size={18} />
            {t("welcomeNews")}
          </a>
          <a href="#welcome-help">
            <CircleHelp size={18} />
            {t("welcomeHelp")}
          </a>
        </nav>
        <select
          aria-label={t("language")}
          value={locale}
          onChange={(event) => setLocale(event.target.value as "en" | "es")}
        >
          <option value="en">EN</option>
          <option value="es">ES</option>
        </select>
        <Button variant="ghost" onClick={signOut}>
          {t("signOut")}
        </Button>
      </header>
      <main id="welcome-top">
        <section className="welcome-greeting">
          <IdentityAvatar
            className="welcome-avatar"
            name={name}
            photoUrl={user.photoUrl}
          />
          <div>
            <h1>
              <Sunrise size={24} aria-hidden="true" /> {t(greeting)}, {name}
            </h1>
            <p>
              {new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(
                now,
              )}
            </p>
          </div>
        </section>
        <div className="welcome-columns">
          <div className="welcome-primary">
            <section id="welcome-news" className="welcome-panel">
              <h2>
                <Megaphone size={22} aria-hidden="true" />
                {t("welcomeNews")}
              </h2>
              {news.isPending ? (
                <State>{t("loading")}</State>
              ) : news.isError ? (
                <State error>
                  {t("error")}
                  <Button variant="ghost" onClick={() => void news.refetch()}>
                    {t("retry")}
                  </Button>
                </State>
              ) : !news.data.announcements.length ? (
                <p>{t("welcomeNoNews")}</p>
              ) : (
                <div className="welcome-news-grid">
                  {news.data.announcements.map((item, index) => (
                    <article className="welcome-news-item" key={index}>
                      <Megaphone size={24} aria-hidden="true" />
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                      {item.content && (
                        <details>
                          <summary>{t("select")}</summary>
                          <p>{item.content}</p>
                        </details>
                      )}
                      {item.publishedAt &&
                        Number.isFinite(Date.parse(item.publishedAt)) && (
                          <time dateTime={item.publishedAt}>
                            {new Intl.DateTimeFormat(locale, {
                              dateStyle: "medium",
                            }).format(new Date(item.publishedAt))}
                          </time>
                        )}
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section
              id="business-picker"
              className="business-picker"
              aria-labelledby="business-picker-title"
            >
              <header className="business-picker-heading">
                <span className="business-picker-symbol">
                  <Building2 size={24} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="business-picker-title">{t("selectBusiness")}</h2>
                  <p>{t("selectBusinessHint")}</p>
                </div>
              </header>
              <CompactPageToolbar
                search={
                  <>
                    <label className="search welcome-search">
                      <Search size={18} aria-hidden="true" />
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
                  </>
                }
                tabs={
                  <>
                    <div
                      className="business-picker-filters"
                      role="group"
                      aria-label={t("chooseBusiness")}
                    >
                      <button
                        aria-pressed={!onlyFavorites}
                        onClick={() => setOnlyFavorites(false)}
                      >
                        {t("all")} <span>({businesses.length})</span>
                      </button>
                      <button
                        aria-pressed={onlyFavorites}
                        onClick={() => setOnlyFavorites(true)}
                      >
                        <Star size={16} aria-hidden="true" />
                        {t("favorites")}{" "}
                        <span>
                          (
                          {
                            businesses.filter((b) =>
                              favorites.includes(entityId(b)),
                            ).length
                          }
                          )
                        </span>
                      </button>
                    </div>
                  </>
                }
              />
              <p className="business-picker-count" role="status">
                {t("chooseBusiness")}: {rows.length} / {businesses.length}
              </p>
              <ul className="welcome-business-grid">
                {rows.map((business) => {
                  const favorite = favorites.includes(entityId(business));
                  return (
                    <li
                      key={entityId(business)}
                      className="welcome-business-card"
                    >
                      <button
                        className="welcome-business-open"
                        aria-label={business.name}
                        onClick={() => onSelect(entityId(business))}
                      >
                        <IdentityAvatar
                          className="welcome-business-icon"
                          name={business.name}
                          photoUrl={business.photoUrl}
                          fit="contain"
                          fallback={<Building2 size={24} />}
                        />
                        <span className="welcome-business-copy">
                          <strong>{business.name}</strong>
                          {business.description && (
                            <span
                              className="welcome-business-description"
                              title={business.description}
                            >
                              {business.description}
                            </span>
                          )}
                        </span>
                        <span
                          className="welcome-business-enter"
                          aria-hidden="true"
                        >
                          <span>{t("businessOpen")}</span>
                          <ArrowRight size={18} />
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
                        onClick={() => toggle(entityId(business))}
                      >
                        <Star
                          size={18}
                          aria-hidden="true"
                          fill={favorite ? "currentColor" : "none"}
                        />
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {!rows.length && (
                <div className="business-picker-empty">
                  {onlyFavorites && !search ? (
                    <Star size={28} aria-hidden="true" />
                  ) : (
                    <Search size={28} aria-hidden="true" />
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
          </div>
          <aside className="welcome-secondary">
            <section className="welcome-promo">
              <Building2 size={34} aria-hidden="true" />
              <h2>{t("welcomeMore")}</h2>
              <p>{t("welcomeMoreBody")}</p>
              <Button asChild variant="secondary">
                <a href={legacy("/profile")}>
                  {t("welcomeProfile")} <ArrowRight size={18} />
                </a>
              </Button>
            </section>
            <section className="welcome-panel">
              <h2>{t("welcomeShortcuts")}</h2>
              <div className="welcome-shortcuts">
                <button
                  type="button"
                  className="create-group-trigger"
                  onClick={() => setCreating(true)}
                >
                  <Plus size={24} />
                  {t("welcomeCreate")}
                </button>
                <a href={legacy("/profile-details")}>
                  <UserRound size={24} />
                  {t("welcomeProfile")}
                </a>
                <a href="#business-picker">
                  <Building2 size={24} />
                  {t("selectBusiness")}
                </a>
              </div>
            </section>
            <section id="welcome-help" className="welcome-panel">
              <h2>
                <CircleHelp size={22} />
                {t("welcomeHelp")}
              </h2>
              <p>{t("welcomeHelpBody")}</p>
              <a href={flutterUrl}>{t("legacy")} ↗</a>
            </section>
          </aside>
        </div>
      </main>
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
