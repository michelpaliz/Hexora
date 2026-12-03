import { useRef, useState, type ComponentType, type RefObject } from "react";
import {
  ArrowLeft,
  ChevronRight,
  CirclePlay,
  Megaphone,
  Newspaper,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  TriangleAlert,
  Wrench,
  type LucideProps,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import {
  CompactPageToolbar,
  ToolbarAction,
} from "@/components/compact-page-toolbar";
import {
  MasterDetailLayout,
  useMasterDetail,
} from "@/components/master-detail-layout";
import {
  homeNewsSchema,
  newsCategory,
  newsCategoryFilters,
  newsHasNextPage,
  safeHttpsUrl,
  safeTime,
  type HomeAnnouncement,
  type NewsCategory,
} from "./home-data";
import "./home-news.css";

const PAGE_SIZE = 6;
const DETAIL_ID = "home-news-detail";
const categoryLabels: Record<NewsCategory, [string, string]> = {
  feature: ["New feature", "Nueva función"],
  improvement: ["Improvement", "Mejora"],
  fix: ["Fix", "Corrección"],
  security: ["Security", "Seguridad"],
  notice: ["Notice", "Aviso"],
  general: ["General", "General"],
};
const categoryIcons: Record<NewsCategory, ComponentType<LucideProps>> = {
  feature: Sparkles,
  improvement: TrendingUp,
  fix: Wrench,
  security: ShieldCheck,
  notice: TriangleAlert,
  general: Megaphone,
};
const filterLabels: Record<
  (typeof newsCategoryFilters)[number],
  [string, string]
> = {
  feature: ["New features", "Nuevas funciones"],
  improvement: ["Improvements", "Mejoras"],
  bug_fix: ["Fixes", "Correcciones"],
  maintenance: ["Notices", "Avisos"],
};
type Filter = (typeof newsCategoryFilters)[number] | "";

function announcementId(item: HomeAnnouncement) {
  return item.id || item._id || null;
}
/** Selection key; announcements without an id remain selectable on their page. */
function itemKey(item: HomeAnnouncement, page: number, index: number) {
  return announcementId(item) ?? `${page}-${index}`;
}

export function HomeNews() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const scope = `${entityId(user)}:${entityId(business)}`;
  const client = useQueryClient();
  // Filter, page and selection live in the workspace store so they survive
  // switching between internal Home tabs; they reset with the business scope.
  const view = useWorkspace((s) => s.newsView);
  const setView = useWorkspace((s) => s.setNewsView);
  const category = (
    (newsCategoryFilters as readonly string[]).includes(view.category)
      ? view.category
      : ""
  ) as Filter;
  const page = Math.max(1, view.page);
  const { ref: layoutRef, split, node: layoutNode } = useMasterDetail();
  const [narrowView, setNarrowView] = useState<"list" | "detail">("list");
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const opener = useRef<{ key: string; scrollTop: number } | null>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const queryKey = ["business", scope, "homeNews", locale, category, page];
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) =>
      homeNewsSchema.parse(
        await api.request(
          `/announcements?${new URLSearchParams({
            language: locale,
            placement: "home",
            limit: String(PAGE_SIZE),
            page: String(page),
            ...(category ? { category } : {}),
          })}`,
          { signal },
        ),
      ),
    retry: false,
    placeholderData: (previous) => previous,
  });
  const data = query.data;
  const items =
    query.isPending || query.isError ? [] : (data?.announcements ?? []);
  const keys = items.map((item, index) => itemKey(item, page, index));
  const selectedIndex = keys.indexOf(view.selected);
  // Split view always shows something: an unmatched selection (new filter/page)
  // falls back to the first visible announcement. Stacked view keeps the list.
  const activeIndex =
    selectedIndex >= 0 ? selectedIndex : split && items.length ? 0 : -1;
  const active = activeIndex >= 0 ? items[activeIndex] : null;
  const activeKey = activeIndex >= 0 ? keys[activeIndex] : null;
  const stackedView = narrowView === "detail" && active ? "detail" : "list";

  const date = (value?: string | null) =>
    safeTime(value)
      ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
          new Date(value!),
        )
      : null;
  const scroller = () =>
    (layoutNode?.closest(".workspace-content") as HTMLElement | null) ??
    (document.scrollingElement as HTMLElement | null);
  const markRead = (item: HomeAnnouncement) => {
    const id = announcementId(item);
    // Mirrors the Flutter detail view: explicitly opening an unread item records
    // it as read. The automatic first-item display in split view does not.
    if (!id || item.isRead !== false) return;
    api
      .request(`/announcements/${encodeURIComponent(id)}/read`, {
        method: "POST",
      })
      .then(() =>
        client.setQueryData(queryKey, (current?: typeof data) =>
          current && {
            ...current,
            announcements: current.announcements.map((a) =>
              announcementId(a) === id ? { ...a, isRead: true } : a,
            ),
          },
        ),
      )
      .catch(() => undefined);
  };
  const select = (item: HomeAnnouncement, key: string) => {
    setView({ selected: key });
    markRead(item);
    if (split) return;
    opener.current = { key, scrollTop: scroller()?.scrollTop ?? 0 };
    setNarrowView("detail");
    requestAnimationFrame(() => detailHeading.current?.focus());
  };
  const back = () => {
    setNarrowView("list");
    const from = opener.current;
    // Return to the same list position and row without moving the feed.
    requestAnimationFrame(() => {
      const owner = scroller();
      if (owner && from) owner.scrollTop = from.scrollTop;
      if (from) rows.current.get(from.key)?.focus({ preventScroll: true });
    });
  };
  const setCategory = (next: Filter) => setView({ category: next, page: 1 });
  const setPage = (next: number) => setView({ page: next });
  const pages = data?.pagination?.pages;
  const hasPagination =
    !query.isError &&
    (page > 1 || (!!data && newsHasNextPage(data, page, PAGE_SIZE)));

  const list = query.isPending ? (
    <State>{t("loading")}</State>
  ) : query.isError ? (
    <State error>
      {t("error")}
      <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
    </State>
  ) : !items.length ? (
    <div className="home-news-empty" role="status">
      <Newspaper size={22} strokeWidth={1.75} aria-hidden="true" />
      <p>
        {category
          ? tr(
              "There are no updates in this category.",
              "No hay novedades en esta categoría.",
            )
          : t("welcomeNoNews")}
      </p>
      {category && (
        <Button variant="secondary" onClick={() => setCategory("")}>
          {tr("Show all updates", "Ver todas las novedades")}
        </Button>
      )}
    </div>
  ) : (
    <div className="home-news-master">
      <ul
        className="home-news-list"
        aria-label={tr("Announcements", "Anuncios")}
        aria-busy={query.isFetching || undefined}
      >
        {items.map((item, index) => {
          const key = keys[index];
          const kind = newsCategory(item.category);
          const Icon = kind ? categoryIcons[kind] : Newspaper;
          const published = date(item.publishedAt);
          const label = kind ? tr(...categoryLabels[kind]) : null;
          const current = split && key === activeKey;
          return (
            <li key={key}>
              <button
                type="button"
                ref={(node) => {
                  if (node) rows.current.set(key, node);
                  else rows.current.delete(key);
                }}
                className="home-news-item"
                aria-current={current || undefined}
                aria-controls={split ? DETAIL_ID : undefined}
                onClick={() => select(item, key)}
              >
                <span
                  className="home-news-icon"
                  data-category={kind ?? undefined}
                  aria-hidden="true"
                >
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <span className="home-news-body">
                  {(label || published || item.isRead === false) && (
                    <span className="home-news-meta">
                      {label && (
                        <span data-category={kind ?? undefined}>{label}</span>
                      )}
                      {published && (
                        <time dateTime={item.publishedAt!}>{published}</time>
                      )}
                      {item.isRead === false && (
                        <span className="home-news-unread">
                          {tr("New", "Nuevo")}
                        </span>
                      )}
                    </span>
                  )}
                  <strong className="home-news-title">{item.title}</strong>
                  {item.description && (
                    <span className="home-news-description">
                      {item.description}
                    </span>
                  )}
                </span>
                <ChevronRight
                  className="home-news-chevron"
                  size={14}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
      {hasPagination && (
        <div className="pagination home-news-pagination">
          <span>
            {t("page")} {page}
            {pages ? ` / ${pages}` : ""}
          </span>
          <Button
            variant="ghost"
            disabled={page === 1 || query.isFetching}
            onClick={() => setPage(page - 1)}
          >
            {t("previous")}
          </Button>
          <Button
            variant="ghost"
            disabled={
              query.isFetching ||
              !data ||
              !newsHasNextPage(data, page, PAGE_SIZE)
            }
            onClick={() => setPage(page + 1)}
          >
            {t("next")}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <section id="home-news" className="home-section home-news-feed">
      <CompactPageToolbar
        className="home-news-toolbar"
        tabs={
          <h2 className="home-news-heading">
            <Megaphone size={18} strokeWidth={1.75} aria-hidden="true" />
            {tr("What’s new", "Novedades")}
          </h2>
        }
        filters={
          <select
            aria-label={tr("Category", "Categoría")}
            value={category}
            onChange={(event) => setCategory(event.target.value as Filter)}
          >
            <option value="">
              {tr("All categories", "Todas las categorías")}
            </option>
            {newsCategoryFilters.map((value) => (
              <option key={value} value={value}>
                {tr(...filterLabels[value])}
              </option>
            ))}
          </select>
        }
        activeFilterCount={category ? 1 : 0}
        onClear={() => setCategory("")}
      />
      <MasterDetailLayout
        layoutRef={layoutRef}
        split={split}
        view={stackedView}
        className="home-news-workspace"
        list={list}
        detail={
          active &&
          activeKey && (
            <NewsArticle
              item={active}
              motionKey={activeKey}
              headingRef={detailHeading}
              label={(() => {
                const kind = newsCategory(active.category);
                return kind ? tr(...categoryLabels[kind]) : null;
              })()}
              published={date(active.publishedAt)}
              onBack={split ? undefined : back}
            />
          )
        }
      />
    </section>
  );
}

function NewsArticle({
  item,
  motionKey,
  headingRef,
  label,
  published,
  onBack,
}: {
  item: HomeAnnouncement;
  motionKey: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  label: string | null;
  published: string | null;
  /** Present only in the stacked (narrow) layout. */
  onBack?: () => void;
}) {
  const { locale } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const kind = newsCategory(item.category);
  const Icon = kind ? categoryIcons[kind] : Newspaper;
  const image = safeHttpsUrl(item.imageUrl);
  const video = safeHttpsUrl(item.videoUrl);
  const titleId = `${DETAIL_ID}-title`;
  return (
    <article
      id={DETAIL_ID}
      className="home-news-article"
      aria-labelledby={titleId}
      // MotionRuntime applies the 120ms content transition when this key changes.
      data-motion-key={motionKey}
      onKeyDown={(event) => {
        if (!onBack || event.key !== "Escape") return;
        event.preventDefault();
        onBack();
      }}
    >
      <header className="home-news-article-header">
        {onBack && (
          <ToolbarAction
            label={tr("Back to updates", "Volver a novedades")}
            onClick={onBack}
          >
            <ArrowLeft size={18} />
          </ToolbarAction>
        )}
        <span
          className="home-news-icon"
          data-category={kind ?? undefined}
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <span className="home-news-meta">
          {label && <span data-category={kind ?? undefined}>{label}</span>}
          {published && (
            <time dateTime={item.publishedAt!}>{published}</time>
          )}
        </span>
      </header>
      <div className="home-news-article-body">
        <h3 id={titleId} ref={headingRef} tabIndex={-1}>
          {item.title}
        </h3>
        {item.description && (
          <p className="home-news-article-lead">{item.description}</p>
        )}
        {image && failedImage !== image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedImage(image)}
          />
        )}
        {item.content && <p className="home-prose">{item.content}</p>}
        {video && (
          <a
            className="button secondary"
            href={video}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CirclePlay size={17} aria-hidden="true" />
            {tr("Watch video", "Ver vídeo")}
          </a>
        )}
      </div>
    </article>
  );
}
