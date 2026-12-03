import { useAppendMotion } from "@/components/motion/motion";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowLeft,
  Ban,
  Info,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Users,
} from "lucide-react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { ToolbarAction } from "@/components/compact-page-toolbar";
import { IdentityAvatar } from "@/components/identity-avatar";
import { conversationsSchema, parseMessages, membersSchema } from "./contracts";
import { ChatComposer } from "./chat-composer";
import { dayLabel, layoutMessages, listTime } from "./message-layout";
import "./business-chat.css";

const SIDEBAR_KEY = "hexora.react.businessChat.sidebar";
const readCollapsed = () => {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
};
const conversationIcon = (type: string) =>
  type === "general" || type === "announcement" ? Megaphone : Users;
const prefersReducedMotion = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function BusinessChat() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsedState] = useState(readCollapsed);
  const selection = useWorkspace((s) => s.chatSelection);
  const select = useWorkspace((s) => s.setChatSelection);
  const scope = `${entityId(user)}:${entityId(business)}`;
  const base = `/groups/${encodeURIComponent(entityId(business))}/chat`;
  const setCollapsed = (value: boolean) => {
    setCollapsedState(value);
    try {
      localStorage.setItem(SIDEBAR_KEY, value ? "collapsed" : "open");
    } catch {
      /* Per-viewer convenience only. */
    }
    requestAnimationFrame(() =>
      document
        .getElementById(value ? "chat-show-conversations" : "chat-hide-conversations")
        ?.focus(),
    );
  };
  const conversations = useQuery({
    queryKey: ["business", scope, "chat", "conversations"],
    queryFn: async ({ signal }) =>
      conversationsSchema.parse(
        await api.request(`${base}/conversations`, { signal }),
      ),
    retry: false,
  });
  const list = conversations.data?.conversations ?? [];
  const selected =
    !conversations.isError && list.find((c) => c.id === selection);
  const query = search.trim().toLocaleLowerCase();
  const visible = list.filter((c) =>
    (c.title || t("businessChat")).toLocaleLowerCase().includes(query),
  );
  const userId = entityId(user);
  const showConversations = (
    <ToolbarAction
      id="chat-show-conversations"
      className="chat-show-conversations"
      label={t("chatShowConversations")}
      aria-expanded={false}
      aria-controls="business-chat-directory"
      onClick={() => setCollapsed(false)}
    >
      <PanelLeftOpen size={18} />
    </ToolbarAction>
  );
  return (
    <section
      className="workspace-fill business-chat-workspace"
      data-collapsed={collapsed || undefined}
      data-open={!!selected || undefined}
    >
      {conversations.isPending ? (
        <>
          <h1 className="business-chat-title-standalone">{t("businessChat")}</h1>
          <State>{t("loading")}</State>
        </>
      ) : conversations.isError ? (
        <>
          <h1 className="business-chat-title-standalone">{t("businessChat")}</h1>
          <State error>
            {t(
              conversations.error instanceof ApiError &&
                conversations.error.status === 403
                ? "denied"
                : "error",
            )}
            <Button onClick={() => void conversations.refetch()}>
              {t("retry")}
            </Button>
          </State>
        </>
      ) : (
        <div className="chat-layout">
          {collapsed && (
            <h1 className="sr-only chat-collapsed-title">{t("businessChat")}</h1>
          )}
          <nav
            id="business-chat-directory"
            className="chat-directory"
            aria-label={t("chatConversations")}
          >
            <header className="chat-directory-header">
              <h1>{t("businessChat")}</h1>
              <AboutChat />
              <ToolbarAction
                id="chat-hide-conversations"
                className="chat-hide-conversations"
                label={t("chatHideConversations")}
                aria-expanded={true}
                aria-controls="business-chat-directory"
                onClick={() => setCollapsed(true)}
              >
                <PanelLeftClose size={18} />
              </ToolbarAction>
            </header>
            <div className="chat-directory-search">
              <input
                type="search"
                aria-label={t("chatSearch")}
                placeholder={t("chatSearch")}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <ToolbarAction
                label={t("refresh")}
                disabled={conversations.isFetching}
                onClick={() => void conversations.refetch()}
              >
                <RefreshCw size={16} />
              </ToolbarAction>
            </div>
            <ul className="chat-channels">
              {visible.map((c) => {
                const Icon = conversationIcon(c.type);
                const last = c.lastMessage;
                const previewId = `chat-preview-${c.id}`;
                const preview = last
                  ? last.isDeleted
                    ? t("chatDeleted")
                    : `${last.senderId && last.senderId === userId ? `${t("chatYou")}: ` : last.senderName ? `${last.senderName}: ` : ""}${last.body ?? ""}`
                  : "";
                const unread = c.unreadCount ?? 0;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="chat-channel"
                      aria-pressed={c.id === selection}
                      aria-label={c.title || t("businessChat")}
                      aria-describedby={
                        preview || unread ? previewId : undefined
                      }
                      onClick={() => select(c.id)}
                    >
                      <span className="chat-channel-icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span className="chat-channel-text">
                        <span className="chat-channel-row">
                          <strong>{c.title || t("businessChat")}</strong>
                          {last?.createdAt && (
                            <time dateTime={last.createdAt}>
                              {listTime(last.createdAt, locale)}
                            </time>
                          )}
                        </span>
                        {(preview || unread > 0) && (
                          <span className="chat-channel-row" id={previewId}>
                            <small data-deleted={last?.isDeleted || undefined}>
                              {preview}
                            </small>
                            {unread > 0 && (
                              <span className="chat-unread">
                                {unread}
                                <span className="sr-only">
                                  {" "}
                                  {locale === "es" ? "sin leer" : "unread"}
                                </span>
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!list.length && <State>{t("chatEmpty")}</State>}
            {!!list.length && !visible.length && (
              <State>{t("chatNoMatch")}</State>
            )}
          </nav>
          {selected ? (
            <Conversation
              key={selected.id}
              scope={scope}
              base={base}
              id={selected.id}
              type={selected.type}
              title={selected.title || t("businessChat")}
              userId={userId}
              leading={collapsed ? showConversations : null}
            />
          ) : (
            <div className="chat-conversation chat-placeholder">
              {collapsed && (
                <header className="chat-conversation-header">
                  {showConversations}
                </header>
              )}
              <State>{t("chatChoose")}</State>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Compact disclosure for the migration scope that used to take a full row. */
function AboutChat() {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node)
      ) {
        setOpen(false);
        if (event instanceof KeyboardEvent)
          root.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className="chat-about" ref={root}>
      <ToolbarAction
        label={t("chatAbout")}
        aria-expanded={open}
        aria-controls="business-chat-about"
        onClick={() => setOpen(!open)}
      >
        <Info size={16} />
      </ToolbarAction>
      {open && (
        <div id="business-chat-about" className="chat-about-panel" role="note">
          <strong>{t("chatCapabilities")}</strong>
          <p>{t("chatMigrationScope")}</p>
          <a href={flutterUrl}>{t("legacy")} ↗</a>
        </div>
      )}
    </div>
  );
}

function Conversation({
  scope,
  base,
  id,
  type,
  title,
  userId,
  leading,
}: {
  scope: string;
  base: string;
  id: string;
  type: string;
  title: string;
  userId: string;
  leading: ReactNode;
}) {
  const { t, locale } = useLocale();
  const members = useQuery({
    queryKey: ["business", scope, "chat", "member-photos"],
    queryFn: async ({ signal }) =>
      membersSchema.parse(await api.request(`${base}/members`, { signal }))
        .members,
    staleTime: 300_000,
    retry: false,
  });
  const scroller = useRef<HTMLOListElement>(null);
  const messages = useInfiniteQuery({
    queryKey: ["business", scope, "chat", "messages", id],
    initialPageParam: null as string | null,
    queryFn: async ({ signal, pageParam }) =>
      parseMessages(
        await api.request(
          `${base}/conversations/${encodeURIComponent(id)}/messages${pageParam ? `?${new URLSearchParams({ before: pageParam })}` : ""}`,
          { signal },
        ),
        id,
      ),
    getNextPageParam: (last, _pages, previous) =>
      last.hasMore && last.nextCursor !== previous
        ? last.nextCursor
        : undefined,
    retry: false,
  });
  const rows = [
    ...new Map(
      [...(messages.data?.pages ?? [])]
        .reverse()
        .flatMap((page) => page.messages)
        .map((message) => [message.id, message]),
    ).values(),
  ];
  useAppendMotion(scroller, rows.map(row => row.id), `${scope}:${id}`, messages.isSuccess);
  const items = layoutMessages(rows);
  const lastId = rows.at(-1)?.id;
  const firstId = rows[0]?.id;

  // Scrolling: start at the latest message, follow new messages only when the
  // reader is already near the bottom (or just sent), keep position otherwise.
  const initialised = useRef(false);
  const nearBottom = useRef(true);
  const forceBottom = useRef(false);
  const restore = useRef<{ height: number; top: number } | null>(null);
  const [showJump, setShowJump] = useState(false);
  const toBottom = (smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto",
    });
    nearBottom.current = true;
    setShowJump(false);
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !lastId) return;
    if (!initialised.current) {
      initialised.current = true;
      toBottom(false);
    } else if (forceBottom.current || nearBottom.current) {
      forceBottom.current = false;
      toBottom(true);
    } else setShowJump(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);
  useLayoutEffect(() => {
    const el = scroller.current,
      saved = restore.current;
    if (!el || !saved) return;
    restore.current = null;
    el.scrollTop = saved.top + el.scrollHeight - saved.height;
  }, [firstId]);
  const time = (value: string) =>
    new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(
      new Date(value),
    );
  const fullTime = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "full",
      timeStyle: "short",
    }).format(new Date(value));
  const Icon = conversationIcon(type);
  return (
    <section className="chat-conversation" aria-label={title}>
      <header className="chat-conversation-header">
        <ToolbarAction
          className="business-chat-back"
          label={t("chatConversations")}
          onClick={() => useWorkspace.getState().setChatSelection("")}
        >
          <ArrowLeft size={18} />
        </ToolbarAction>
        {leading}
        <span className="chat-channel-icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <h2>{title}</h2>
        <ToolbarAction
          label={t("chatRefreshConversation")}
          disabled={messages.isFetching}
          onClick={() => void messages.refetch()}
        >
          <RefreshCw size={16} />
        </ToolbarAction>
      </header>
      {messages.isPending ? (
        <State>{t("loading")}</State>
      ) : messages.isError ? (
        <State error>
          {t(
            messages.error instanceof ApiError &&
              [403, 404].includes(messages.error.status)
              ? "denied"
              : "error",
          )}
          <Button onClick={() => void messages.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <div className="chat-scroll-region">
          <ol
            className="chat-messages"
            ref={scroller}
            tabIndex={0}
            aria-label={title}
            onScroll={(event) => {
              const el = event.currentTarget;
              const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
              nearBottom.current = distance < 80;
              if (distance < 80) setShowJump(false);
              else if (distance > 240) setShowJump(true);
            }}
          >
            {messages.hasNextPage && (
              <li className="chat-older">
                <Button
                  variant="ghost"
                  disabled={messages.isFetchingNextPage}
                  onClick={() => {
                    const el = scroller.current;
                    if (el)
                      restore.current = {
                        height: el.scrollHeight,
                        top: el.scrollTop,
                      };
                    void messages.fetchNextPage();
                  }}
                >
                  {t("chatOlder")}
                </Button>
              </li>
            )}
            {!rows.length && (
              <li className="chat-empty">
                <State>{t("chatNoMessages")}</State>
              </li>
            )}
            {items.flatMap(({ message, day, startsGroup, endsGroup }) => {
              const own = message.senderId === userId;
              const name = message.senderName || t("chatMember");
              const separator = day ? (
                <li key={`day-${message.id}`} className="business-chat-date">
                  <time dateTime={message.createdAt}>
                    {dayLabel(message.createdAt, locale)}
                  </time>
                </li>
              ) : null;
              const bubble = (
                <li
                  key={message.id}
                  data-motion-message={message.id}
                  className="chat-message"
                  data-own={own || undefined}
                  data-start={startsGroup || undefined}
                  data-end={endsGroup || undefined}
                  data-deleted={message.isDeleted || undefined}
                >
                  {!own &&
                    (startsGroup ? (
                      <IdentityAvatar
                        kind="person"
                        className="business-chat-avatar"
                        name={name}
                        photoUrl={
                          members.data?.find(
                            (member) => member.id === message.senderId,
                          )?.photoUrl
                        }
                      />
                    ) : (
                      <span className="business-chat-avatar-spacer" />
                    ))}
                  <div className="business-chat-bubble">
                    {!own && startsGroup ? (
                      <strong className="chat-sender">{name}</strong>
                    ) : (
                      <span className="sr-only">
                        {own ? t("chatYou") : name}:{" "}
                      </span>
                    )}
                    {message.isDeleted ? (
                      <p className="chat-deleted">
                        <Ban size={13} aria-hidden="true" />
                        {t("chatDeleted")}
                      </p>
                    ) : (
                      <p>{message.body}</p>
                    )}
                    {!message.isDeleted &&
                      Boolean(
                        message.attachment ||
                        message.businessRecord ||
                        message.bankTransaction ||
                        message.review ||
                        message.replyTo,
                      ) && (
                        <a className="chat-rich" href={flutterUrl}>
                          {t("chatRich")}
                        </a>
                      )}
                    <time
                      className="chat-time"
                      dateTime={message.createdAt}
                      title={fullTime(message.createdAt)}
                    >
                      {time(message.createdAt)}
                    </time>
                  </div>
                </li>
              );
              return separator ? [separator, bubble] : [bubble];
            })}
          </ol>
          {showJump && (
            <button
              type="button"
              className="chat-jump"
              onClick={() => toBottom(true)}
            >
              <ArrowDown size={15} aria-hidden="true" />
              {t("chatJumpLatest")}
            </button>
          )}
        </div>
      )}
      <ChatComposer
        scope={scope}
        id={id}
        base={base}
        enabled={messages.isSuccess && !messages.isError}
        onSent={async () => {
          forceBottom.current = true;
          await messages.refetch();
          requestAnimationFrame(() => toBottom(true));
        }}
      />
    </section>
  );
}
