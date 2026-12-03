import { useEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import {
  ChevronRight,
  CirclePlay,
  Megaphone,
  Newspaper,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  TriangleAlert,
  Wrench,
  X,
  type LucideProps,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import {
  CompactPageToolbar,
  ToolbarAction,
} from "@/components/compact-page-toolbar";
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

export function HomeNews() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const scope = `${entityId(user)}:${entityId(business)}`;
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<Filter>("");
  const [open, setOpen] = useState<HomeAnnouncement | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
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
  const date = (value?: string | null) =>
    safeTime(value)
      ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
          new Date(value!),
        )
      : null;
  const show = (item: HomeAnnouncement, trigger: HTMLButtonElement) => {
    opener.current = trigger;
    setOpen(item);
    const id = announcementId(item);
    // Mirrors the Flutter detail view: opening an unread item records it as read.
    if (id && item.isRead === false)
      api
        .request(`/announcements/${encodeURIComponent(id)}/read`, {
          method: "POST",
        })
        .then(() =>
          client.setQueryData(queryKey, (data?: typeof query.data) =>
            data && {
              ...data,
              announcements: data.announcements.map((a) =>
                announcementId(a) === id ? { ...a, isRead: true } : a,
              ),
            },
          ),
        )
        .catch(() => undefined);
  };
  const close = () => {
    setOpen(null);
    // Restore focus without moving the feed; the list keeps its scroll position.
    requestAnimationFrame(() =>
      opener.current?.focus({ preventScroll: true }),
    );
  };
  const data = query.data;
  const pages = data?.pagination?.pages;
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
          <label>
            <span>{tr("Category", "Categoría")}</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as Filter);
                setPage(1);
              }}
            >
              <option value="">{tr("All", "Todas")}</option>
              {newsCategoryFilters.map((value) => (
                <option key={value} value={value}>
                  {tr(...filterLabels[value])}
                </option>
              ))}
            </select>
          </label>
        }
        activeFilterCount={category ? 1 : 0}
        onClear={() => {
          setCategory("");
          setPage(1);
        }}
      />
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : !data!.announcements.length ? (
        <p className="home-news-empty">
          {category
            ? tr(
                "There are no updates in this category.",
                "No hay novedades en esta categoría.",
              )
            : t("welcomeNoNews")}
        </p>
      ) : (
        <ul
          className="home-news-list"
          aria-busy={query.isFetching || undefined}
        >
          {data!.announcements.map((item, index) => {
            const kind = newsCategory(item.category);
            const Icon = kind ? categoryIcons[kind] : Newspaper;
            const published = date(item.publishedAt);
            const label = kind ? tr(...categoryLabels[kind]) : null;
            return (
              <li key={announcementId(item) ?? `${page}-${index}`}>
                <button
                  type="button"
                  className="home-news-item"
                  aria-haspopup="dialog"
                  onClick={(event) => show(item, event.currentTarget)}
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
      )}
      {(page > 1 || (data && newsHasNextPage(data, page, PAGE_SIZE))) && (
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
      {open && (
        <NewsDetail
          item={open}
          label={(() => {
            const kind = newsCategory(open.category);
            return kind ? tr(...categoryLabels[kind]) : null;
          })()}
          published={date(open.publishedAt)}
          onClose={close}
        />
      )}
    </section>
  );
}

function NewsDetail({
  item,
  label,
  published,
  onClose,
}: {
  item: HomeAnnouncement;
  label: string | null;
  published: string | null;
  onClose: () => void;
}) {
  const { locale, t } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const kind = newsCategory(item.category);
  const Icon = kind ? categoryIcons[kind] : Newspaper;
  const image = safeHttpsUrl(item.imageUrl);
  const video = safeHttpsUrl(item.videoUrl);
  const titleId = "home-news-detail-title";
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="home-news-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        // The focused close button's tooltip may consume the native cancel.
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const r = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        )
          onClose();
      }}
    >
      <header className="home-news-dialog-header">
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
        <ToolbarAction label={t("close")} onClick={onClose}>
          <X size={18} />
        </ToolbarAction>
      </header>
      <div className="home-news-dialog-body">
        <h2 id={titleId}>{item.title}</h2>
        {item.description && (
          <p className="home-news-dialog-lead">{item.description}</p>
        )}
        {image && !imageFailed && (
          <img
            src={image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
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
            {locale === "es" ? "Ver vídeo" : "Watch video"}
          </a>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
