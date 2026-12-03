import type { ReactNode } from "react";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  AudioLines,
  ChevronRight,
  CircleAlert,
  Download,
  Download as DownloadIcon,
  Eye,
  File,
  FileText,
  Forward,
  Hash,
  History as HistoryIcon,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MessagesSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  Smile,
  Users,
  UserRound,
  Megaphone,
  Video,
} from "lucide-react";
import "./telegram.css";
import { parseTopics, topicName, type TopicOffset } from "./action-contracts";
import { TelegramExport } from "./telegram-export";
import TelegramComposer, { telegramDraftKey } from "./telegram-composer";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { RowActions } from "@/components/row-actions";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import {
  accountName,
  accountReady,
  selectAccount,
  parseAccounts,
  parseChats,
  parseHistory,
  parseNewer,
  documentPath,
  documentInfo,
  forwardName,
  formatFileSize,
  isOwnMessage,
  messageText,
  replyInfo,
  senderLabel,
  sharesRun,
  chatCategory,
  type TelegramChat,
  type TelegramMessage,
} from "./contracts";
const telegramLegacy = `${flutterUrl.split("#")[0]}#/telegram`;

function Failure({ error, retry }: { error: Error; retry: () => void }) {
  const { t } = useLocale();
  return (
    <State error>
      {t(
        error instanceof ApiError && [403, 404].includes(error.status)
          ? "denied"
          : "error",
      )}
      <Button onClick={retry}>{t("retry")}</Button>
    </State>
  );
}
export default function TelegramView() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const { business } = useBusiness();
  const { t } = useLocale();
  const userId = entityId(user);
  const scope = `${userId}:${entityId(business)}`;
  const filters = useWorkspace((s) => s.telegramFilters);
  const update = useWorkspace((s) => s.setTelegramFilters);
  const accounts = useQuery({
    queryKey: ["business", scope, "telegram", "accounts"],
    queryFn: async ({ signal }) =>
      parseAccounts(await api.request("/telegram/account", { signal }), userId),
    retry: false,
  });
  const selected =
    !accounts.isError && selectAccount(accounts.data ?? [], filters.accountId);
  const accountMenu = (
    <>
      {accounts.data && accounts.data.length > 0 && (
        <details className="telegram-account-menu">
          <summary>{t("tgAccount")}</summary>
          <div className="telegram-account">
            <label>
              {t("tgAccount")}{" "}
              <select
                aria-label={t("tgAccount")}
                value={selected ? selected.id : ""}
                onChange={(e) =>
                  update({
                    accountId: e.target.value,
                    chatId: "",
                    topicId: "",
                    search: "",
                    page: 0,
                    cursors: [],
                  })
                }
              >
                {!selected && <option value="">{t("tgAccount")}</option>}
                {accounts.data.map((a) => (
                  <option key={a.id} value={a.id}>
                    {accountName(a)} ·{" "}
                    {t(accountReady(a) ? "tgAccountReady" : "tgAccountPending")}
                  </option>
                ))}
              </select>
            </label>
            <span>{t("tgPersonal")}</span>
            <a href={telegramLegacy}>{t("tgManage")} ↗</a>
          </div>
        </details>
      )}
    </>
  );
  return (
    <section className="telegram-page">
      <div className="page-heading">
        <h1>{t("telegram")}</h1>
        {(!selected || !accountReady(selected)) && (
          <>
            {accountMenu}
            <Button
              variant="ghost"
              disabled={accounts.isFetching}
              onClick={() => {
                void accounts.refetch();
                void queryClient.invalidateQueries({
                  queryKey: ["business", scope, "telegram"],
                });
              }}
            >
              <RefreshCw size={18} />
              {t("refresh")}
            </Button>
          </>
        )}
      </div>
      {accounts.isPending ? (
        <State>{t("loading")}</State>
      ) : accounts.isError ? (
        <Failure error={accounts.error} retry={() => void accounts.refetch()} />
      ) : !accounts.data.length ? (
        <State>
          {t("tgNoAccounts")} <a href={telegramLegacy}>{t("legacy")}</a>
        </State>
      ) : (
        <>
          {selected && accountReady(selected) ? (
            <ChatDirectory
              accountMenu={accountMenu}
              refreshAccounts={() => {
                void accounts.refetch();
                void queryClient.invalidateQueries({
                  queryKey: ["business", scope, "telegram"],
                  predicate: (query) => query.queryKey.at(-1) !== "chats",
                });
              }}
              key={selected.id}
              scope={scope}
              userId={userId}
              groupId={entityId(business)}
              ownUserId={selected.telegramUserId}
              accountId={selected.id}
            />
          ) : (
            <State>
              {t("tgReconnect")} <a href={telegramLegacy}>{t("legacy")}</a>
            </State>
          )}
        </>
      )}
    </section>
  );
}
function ChatDirectory({
  accountMenu,
  refreshAccounts,
  scope,
  userId,
  groupId,
  ownUserId,
  accountId,
}: {
  accountMenu: ReactNode;
  refreshAccounts: () => void;
  scope: string;
  userId: string;
  groupId: string;
  ownUserId?: string | number | null;
  accountId: string;
}) {
  const { t, locale } = useLocale();
  const filters = useWorkspace((s) => s.telegramFilters);
  const update = useWorkspace((s) => s.setTelegramFilters);
  const [search, setSearch] = useState(filters.search);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const queryClient = useQueryClient();
  const chatKey = ["business", scope, "telegram", accountId, "chats"];
  const loadChats = async (signal: AbortSignal, refresh: boolean) =>
    parseChats(
      await api.request(
        `/telegram/chats?${new URLSearchParams({ accountId, refresh: String(refresh) })}`,
        { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) },
      ),
      userId,
      accountId,
    );
  const chats = useQuery({
    queryKey: chatKey,
    queryFn: ({ signal }) => loadChats(signal, false),
    retry: false,
  });
  const refreshChats = () => {
    // Explicit synchronization may take longer; keep cached conversations usable.
    void queryClient
      .fetchQuery({
        queryKey: chatKey,
        queryFn: ({ signal }) => loadChats(signal, true),
        staleTime: 0,
        retry: false,
      })
      .catch(() => {
        /* The query error is rendered below. */
      });
  };
  const matching = (chats.data ?? []).filter(
    (c) =>
      (c.title || c.chatId)
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()) &&
      (!filters.category ||
        filters.category === "all" ||
        chatCategory(c) === filters.category),
  );
  const page = Math.min(
    filters.page,
    Math.max(0, Math.ceil(matching.length / 50) - 1),
  );
  const selected = chats.data?.find((c) => c.chatId === filters.chatId);
  const directoryToolbar = (
    <CompactPageToolbar
      tabs={
        <>
          <div
            className="telegram-categories"
            role="group"
            aria-label={t("tgCategories")}
          >
            {(["all", "groups", "channels", "private"] as const).map(
              (category) => (
                <button
                  key={category}
                  aria-pressed={(filters.category || "all") === category}
                  onClick={() => update({ category, page: 0 })}
                >
                  {t(
                    (
                      {
                        all: "all",
                        groups: "tgGroups",
                        channels: "tgChannels",
                        private: "tgPrivate",
                      } as const
                    )[category],
                  )}{" "}
                  <small>
                    {
                      (chats.data ?? []).filter(
                        (chat) =>
                          category === "all" || chatCategory(chat) === category,
                      ).length
                    }
                  </small>
                </button>
              ),
            )}
          </div>
        </>
      }
      search={
        <>
          <label className="search">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label={t("tgSearch")}
              placeholder={t("tgSearch")}
              value={filters.search}
              onChange={(e) => update({ search: e.target.value, page: 0 })}
            />
          </label>
        </>
      }
      actions={
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("refresh")}
            title={t("refresh")}
            disabled={chats.isFetching}
            onClick={() => {
              refreshAccounts();
              void refreshChats();
            }}
          >
            <RefreshCw size={18} />
          </Button>
        </>
      }
      filters={accountMenu}
      activeFilterCount={
        Number(!!filters.search) +
        Number(!!filters.category && filters.category !== "all")
      }
      onClear={() => update({ search: "", category: "all", page: 0 })}
    />
  );
  return (
    <>
      {directoryToolbar}
      {chats.isPending ? (
        <>
          <State>{t("loading")}</State>
        </>
      ) : chats.isError && !chats.data ? (
        <>
          <Failure error={chats.error} retry={refreshChats} />
        </>
      ) : (
        <>
          <div className="chat-layout telegram-layout" data-open={!!selected}>
            <nav className="chat-directory" aria-label={t("telegram")}>
              {matching.slice(page * 50, (page + 1) * 50).map((c) => (
                <button
                  key={c.chatId}
                  aria-label={c.title || c.chatId}
                  className="chat-channel telegram-chat"
                  aria-pressed={c.chatId === filters.chatId}
                  onClick={() =>
                    update({
                      accountId,
                      chatId: c.chatId,
                      topicId: "",
                      cursors: [],
                    })
                  }
                >
                  <ChatAvatar chat={c} />
                  <span className="telegram-chat-label">
                    <strong>{c.title || c.chatId}</strong>
                    <small>
                      {c.forum?.isForum
                        ? t("tgForum")
                        : chatCategory(c) === "groups"
                          ? t("tgGroups")
                          : chatCategory(c) === "channels"
                            ? t("tgChannels")
                            : t("tgPrivate")}
                      {c.listState?.isArchived ? ` · ${t("archived")}` : ""}
                    </small>
                  </span>
                  <span className="telegram-chat-meta">
                    {c.lastMessageAt && (
                      <time dateTime={c.lastMessageAt}>
                        {new Intl.DateTimeFormat(
                          locale,
                          new Date(c.lastMessageAt).toDateString() ===
                            new Date().toDateString()
                            ? { hour: "2-digit", minute: "2-digit" }
                            : { day: "numeric", month: "numeric" },
                        ).format(new Date(c.lastMessageAt))}
                      </time>
                    )}
                    {c.unreadCount ? (
                      <span
                        className="telegram-unread"
                        aria-label={`${c.unreadCount} ${t("tgUnread")}`}
                      >
                        {c.unreadCount > 99 ? "99+" : c.unreadCount}
                      </span>
                    ) : (
                      <ChevronRight size={16} />
                    )}
                  </span>
                </button>
              ))}
              {chats.isError && (
                <Failure error={chats.error} retry={refreshChats} />
              )}
              {!matching.length && (
                <State>
                  {t("tgNoChats")}
                  <Button disabled={chats.isFetching} onClick={refreshChats}>
                    <RefreshCw size={16} />
                    {t("refresh")}
                  </Button>
                </State>
              )}
              {matching.length > 50 && (
                <div className="pagination">
                  <span>
                    {t("page")} {page + 1}
                  </span>
                  <Button
                    variant="ghost"
                    disabled={!page}
                    onClick={() => update({ page: page - 1 })}
                  >
                    {t("previous")}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={(page + 1) * 50 >= matching.length}
                    onClick={() => update({ page: page + 1 })}
                  >
                    {t("next")}
                  </Button>
                </div>
              )}
            </nav>
            {selected ? (
              <History
                key={`${accountId}:${selected.chatId}`}
                scope={scope}
                groupId={groupId}
                accountId={accountId}
                ownUserId={ownUserId}
                chat={selected}
              />
            ) : (
              <div className="telegram-empty">
                <div className="telegram-emblem">
                  <Send size={36} />
                </div>
                <h2>{t("tgChoose")}</h2>
                <p>{t("tgChooseHint")}</p>
                <div className="telegram-benefits">
                  {(
                    [
                      [MessageCircle, "tgConversations", "tgConversationHint"],
                      [HistoryIcon, "tgHistory", "tgHistoryHint"],
                      [Download, "tgExports", "tgExportHint"],
                    ] as const
                  ).map(([Icon, title, hint]) => (
                    <div key={title}>
                      <Icon size={28} />
                      <strong>{t(title)}</strong>
                      <p>{t(hint)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
function ChatAvatar({ chat }: { chat: TelegramChat }) {
  const category = chatCategory(chat);
  return (
    <span
      className="telegram-avatar"
      data-tone={
        Array.from(chat.chatId).reduce((sum, c) => sum + c.charCodeAt(0), 0) % 6
      }
      aria-hidden="true"
    >
      {(chat.title || chat.chatId).slice(0, 1).toLocaleUpperCase()}
      <span>
        {category === "groups" ? (
          <Users size={11} />
        ) : category === "channels" ? (
          <Megaphone size={11} />
        ) : (
          <UserRound size={11} />
        )}
      </span>
    </span>
  );
}

type HistoryPage = ReturnType<typeof parseHistory>;
const pollMs = 3000;

function History({
  scope,
  groupId,
  accountId,
  ownUserId,
  chat,
}: {
  scope: string;
  groupId: string;
  accountId: string;
  ownUserId?: string | number | null;
  chat: TelegramChat;
}) {
  const { t } = useLocale();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [exportOpen, setExportOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const isForum = !!chat.forum?.isForum;
  const storedTopicId = useWorkspace((s) => s.telegramFilters.topicId) || "";
  const update = useWorkspace((s) => s.setTelegramFilters);
  const topics = useInfiniteQuery({
    queryKey: ["business", scope, "telegram", accountId, chat.chatId, "topics"],
    enabled: isForum,
    initialPageParam: null as TopicOffset | null,
    queryFn: async ({ signal, pageParam }) =>
      parseTopics(
        await api.request(
          `/telegram/chats/${encodeURIComponent(chat.chatId)}/topics?${new URLSearchParams({ accountId, limit: "100", ...(pageParam ? { offsetDate: String(pageParam.offsetDate), offsetMessageId: pageParam.offsetMessageId, offsetMessageThreadId: pageParam.offsetMessageThreadId } : {}) })}`,
          { signal },
        ),
        chat.chatId,
      ),
    getNextPageParam: (last, _pages, lastParam, params) =>
      last.nextOffset &&
      ![...params, lastParam].some(
        (p) => JSON.stringify(p) === JSON.stringify(last.nextOffset),
      )
        ? last.nextOffset
        : undefined,
    retry: false,
  });
  const allTopics = [
    ...new Map(
      (topics.data?.pages.flatMap((p) => p.topics) || []).map((topic) => [
        topic.forumTopicId,
        topic,
      ]),
    ).values(),
  ];
  // Flutter parity: a forum always shows one topic; the saved one or the first.
  const topic =
    allTopics.find((x) => x.forumTopicId === storedTopicId) ?? allTopics[0];
  const topicId = isForum ? topic?.forumTopicId || "" : "";
  const messagesKey = [
    "business",
    scope,
    "telegram",
    accountId,
    chat.chatId,
    "messages",
    topicId,
  ];
  const messagesPath = (extra: Record<string, string>) =>
    `/telegram/chats/${encodeURIComponent(chat.chatId)}/messages?${new URLSearchParams({ accountId, limit: "50", ...(topicId ? { forumTopicId: topicId } : {}), ...extra })}`;
  const history = useInfiniteQuery({
    queryKey: messagesKey,
    enabled: !isForum || !!topicId,
    initialPageParam: "",
    queryFn: async ({ signal, pageParam }) =>
      parseHistory(
        await api.request(
          messagesPath(pageParam ? { beforeMessageId: pageParam } : {}),
          { signal },
        ),
      ),
    getNextPageParam: (last, _pages, lastParam, params) => {
      const cursor = last.paging.beforeMessageId;
      return last.paging.hasMoreHistory &&
        cursor &&
        ![...params, lastParam].includes(cursor)
        ? cursor
        : undefined;
    },
    retry: false,
  });
  const rows = [
    ...new Map(
      [...(history.data?.pages ?? [])]
        .reverse()
        .flatMap((page) => page.messages)
        .map((m) => [m.messageId, m]),
    ).values(),
  ];
  const list = useRef<HTMLOListElement>(null);
  const nearBottom = () => {
    const el = list.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight <= 120;
  };
  const toBottom = (smooth = false) =>
    requestAnimationFrame(() => {
      const el = list.current;
      if (el)
        el.scrollTo({
          top: el.scrollHeight,
          behavior:
            smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "smooth"
              : "auto",
        });
    });
  const initialScroll = useRef("");
  const lastId = rows.at(-1)?.messageId;
  useEffect(() => {
    const key = `${chat.chatId}:${topicId}`;
    if (lastId && initialScroll.current !== key) {
      initialScroll.current = key;
      toBottom();
    }
  }, [lastId, chat.chatId, topicId]);
  // Poll only for messages newer than the newest loaded one (Flutter: 3s).
  useEffect(() => {
    if (!lastId || history.isError) return;
    const controller = new AbortController();
    let running = false;
    const timer = setInterval(async () => {
      if (running || document.visibilityState !== "visible") return;
      running = true;
      try {
        const newer = parseNewer(
          await api.request(messagesPath({ afterMessageId: lastId }), {
            signal: controller.signal,
          }),
        );
        const stick = nearBottom();
        let added = 0;
        queryClient.setQueryData<InfiniteData<HistoryPage, string>>(
          messagesKey,
          (data) => {
            if (!data?.pages.length) return data;
            const known = new Set(
              data.pages.flatMap((p) => p.messages.map((m) => m.messageId)),
            );
            const fresh = newer.filter((m) => !known.has(m.messageId));
            added = fresh.length;
            if (!fresh.length) return data;
            const [first, ...rest] = data.pages;
            return {
              ...data,
              pages: [
                { ...first, messages: [...first.messages, ...fresh] },
                ...rest,
              ],
            };
          },
        );
        if (added && stick) toBottom(true);
      } catch {
        /* Polling is best effort; explicit refresh reports errors. */
      } finally {
        running = false;
      }
    }, pollMs);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
    // messagesKey/messagesPath derive from these identifiers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId, history.isError, scope, accountId, chat.chatId, topicId]);
  async function loadOlder() {
    const el = list.current;
    const height = el?.scrollHeight || 0;
    const top = el?.scrollTop || 0;
    await history.fetchNextPage();
    requestAnimationFrame(() => {
      if (el) el.scrollTop = top + el.scrollHeight - height;
    });
  }
  async function refresh() {
    const stick = nearBottom();
    if (isForum) await topics.refetch();
    await history.refetch();
    if (stick) toBottom();
  }
  const closedTopic = !!(topic?.isClosed || topic?.isHidden);
  const replyingId = useWorkspace(
    (s) =>
      s.telegramDrafts[
        telegramDraftKey(scope, accountId, chat.chatId, topicId || undefined)
      ]?.replyTo?.messageId,
  );
  const canCompose =
    (!isForum || (!!topic && !closedTopic)) && !history.isError;
  const reply = (m: TelegramMessage) =>
    useWorkspace
      .getState()
      .setTelegramDraft(
        telegramDraftKey(scope, accountId, chat.chatId, topicId || undefined),
        {
          replyTo: {
            messageId: m.messageId,
            sender: senderLabel(m) || t("tgUnknownSender"),
            preview:
              messageText(m) || documentInfo(m)?.name || t("tgOtherContent"),
          },
          error: "",
        },
      );
  return (
    <section
      className="chat-conversation telegram-conversation"
      aria-label={chat.title || chat.chatId}
    >
      <header className="telegram-chat-header" ref={header}>
        <div className="telegram-chat-identity">
          <Button
            className="telegram-back"
            variant="ghost"
            size="icon"
            aria-label={t("tgBack")}
            title={t("tgBack")}
            onClick={() => update({ chatId: "" })}
          >
            <ArrowLeft size={20} />
          </Button>
          <ChatAvatar chat={chat} />
          <h2 title={chat.title || chat.chatId}>{chat.title || chat.chatId}</h2>
          {(history.isFetching || topics.isFetching) && (
            <span
              className="telegram-sync"
              role="status"
              aria-label={t("loading")}
            />
          )}
          <RowActions name={chat.title || chat.chatId}>
            <button
              type="button"
              role="menuitem"
              disabled={history.isFetching}
              onClick={() => void refresh()}
            >
              <RefreshCw size={18} aria-hidden="true" />
              {t("refresh")}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => setExportOpen(true)}
            >
              <Download size={18} aria-hidden="true" />
              {t("tgExportAction")}
            </button>
          </RowActions>
        </div>
        {isForum && (
          <TopicTabs
            topics={allTopics}
            selected={topicId}
            loading={topics.isPending}
            hasMore={!!topics.hasNextPage}
            fetchingMore={topics.isFetchingNextPage}
            onSelect={(id) => update({ topicId: id, cursors: [] })}
            onMore={() => void topics.fetchNextPage()}
          />
        )}
      </header>
      {exportOpen && (
        <TelegramExport
          scope={scope}
          userId={entityId(user)}
          accountId={accountId}
          chatId={chat.chatId}
          title={chat.title || chat.chatId}
          onClose={() => {
            setExportOpen(false);
            // The menu item is gone; return focus to the menu trigger.
            requestAnimationFrame(() =>
              header.current
                ?.querySelector<HTMLElement>('[aria-haspopup="menu"]')
                ?.focus(),
            );
          }}
        />
      )}
      {isForum && topics.isError && !allTopics.length ? (
        <ConversationState
          alert
          icon={CircleAlert}
          title={t("tgTopicsFailed")}
          action={t("retry")}
          onAction={() => void topics.refetch()}
        />
      ) : isForum && topics.isPending ? (
        <State>{t("tgTopicsLoading")}</State>
      ) : isForum && !topic ? (
        <ConversationState
          icon={MessagesSquare}
          title={t("tgNoTopics")}
          hint={t("tgNoTopicsHint")}
          action={t("refresh")}
          onAction={() => void topics.refetch()}
        />
      ) : history.isPending ? (
        <State>{t("loading")}</State>
      ) : history.isError && !rows.length ? (
        <Failure error={history.error} retry={() => void history.refetch()} />
      ) : (
        <>
          {history.isError && (
            <p role="alert" className="telegram-banner">
              <CircleAlert size={16} aria-hidden="true" />
              {t("error")}
              <Button variant="ghost" onClick={() => void history.refetch()}>
                {t("retry")}
              </Button>
            </p>
          )}
          {closedTopic && (
            <p className="telegram-banner">{t("tgTopicClosed")}</p>
          )}
          {!rows.length ? (
            <ConversationState
              icon={MessageCircle}
              title={t("tgNoMessagesYet")}
              hint={t("tgNoMessagesTip")}
            />
          ) : (
            <ol className="chat-messages telegram-messages" ref={list}>
              <li className="telegram-load-older">
                {history.isFetchingNextPage ? (
                  <span
                    className="telegram-sync"
                    role="status"
                    aria-label={t("loading")}
                  />
                ) : history.hasNextPage ? (
                  <button type="button" onClick={() => void loadOlder()}>
                    <HistoryIcon size={14} aria-hidden="true" />
                    {t("tgLoadOlder")}
                  </button>
                ) : (
                  <small>{t("tgBeginning")}</small>
                )}
              </li>
              {rows.map((m, index) => {
                const previous = rows[index - 1];
                const next = rows[index + 1];
                const newDay =
                  !!m.timestamp &&
                  (!previous?.timestamp ||
                    new Date(previous.timestamp).toDateString() !==
                      new Date(m.timestamp).toDateString());
                const continues =
                  !!previous && !newDay && sharesRun(previous, m);
                const continuesBelow =
                  !!next &&
                  !!next.timestamp &&
                  !!m.timestamp &&
                  new Date(next.timestamp).toDateString() ===
                    new Date(m.timestamp).toDateString() &&
                  sharesRun(m, next);
                return (
                  <Fragment key={m.messageId}>
                    {newDay && <DateSeparator value={m.timestamp!} />}
                    <MessageItem
                      message={m}
                      own={isOwnMessage(m, ownUserId)}
                      showSender={!continues}
                      grouped={continuesBelow}
                      replying={replyingId === m.messageId}
                      onReply={canCompose ? () => reply(m) : undefined}
                      scope={scope}
                      accountId={accountId}
                      chatId={chat.chatId}
                    />
                  </Fragment>
                );
              })}
            </ol>
          )}
        </>
      )}
      {canCompose && (!isForum || !!topicId) && (
        <TelegramComposer
          key={topicId}
          scope={scope}
          groupId={groupId}
          accountId={accountId}
          chatId={chat.chatId}
          topicId={isForum ? topicId : undefined}
          onSent={() => toBottom(true)}
        />
      )}
    </section>
  );
}

function TopicTabs({
  topics,
  selected,
  loading,
  hasMore,
  fetchingMore,
  onSelect,
  onMore,
}: {
  topics: ReturnType<typeof parseTopics>["topics"];
  selected: string;
  loading: boolean;
  hasMore: boolean;
  fetchingMore: boolean;
  onSelect: (id: string) => void;
  onMore: () => void;
}) {
  const { t } = useLocale();
  const strip = useRef<HTMLDivElement>(null);
  // Reveal the active tab without scrolling the page.
  useEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>(
      '[aria-selected="true"]',
    );
    const box = strip.current;
    if (!tab || !box) return;
    if (tab.offsetLeft < box.scrollLeft) box.scrollLeft = tab.offsetLeft - 8;
    else if (
      tab.offsetLeft + tab.offsetWidth >
      box.scrollLeft + box.clientWidth
    )
      box.scrollLeft = tab.offsetLeft + tab.offsetWidth - box.clientWidth + 8;
  }, [selected, topics.length]);
  if (loading && !topics.length)
    return (
      <p className="telegram-topics-state" role="status">
        <span className="telegram-sync" aria-hidden="true" />
        {t("tgTopicsLoading")}
      </p>
    );
  if (!topics.length) return null;
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: topics.length - 1,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const target = (keys[event.key] + topics.length) % topics.length;
    onSelect(topics[target].forumTopicId);
    strip.current
      ?.querySelectorAll<HTMLElement>('[role="tab"]')
      [target]?.focus();
  };
  return (
    <div className="telegram-topic-strip">
      <div
        ref={strip}
        className="telegram-topic-tabs"
        role="tablist"
        aria-label={t("tgTopicsLabel")}
      >
        {topics.map((topic, index) => {
          const active = topic.forumTopicId === selected;
          const name = topicName(topic, t("tgUntitledTopic"));
          return (
            <button
              key={topic.forumTopicId}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              title={name}
              onKeyDown={(e) => move(e, index)}
              onClick={() => onSelect(topic.forumTopicId)}
            >
              {topic.isGeneral ? (
                <MessagesSquare size={16} aria-hidden="true" />
              ) : (
                <Hash size={16} aria-hidden="true" />
              )}
              <span>{name}</span>
              {topic.isClosed && (
                <Lock size={12} aria-label={t("tgTopicClosed")} />
              )}
              {topic.unreadCount > 0 && (
                <small aria-label={`${topic.unreadCount} ${t("tgUnread")}`}>
                  {topic.unreadCount > 99 ? "99+" : topic.unreadCount}
                </small>
              )}
            </button>
          );
        })}
      </div>
      {hasMore && (
        <Button variant="ghost" disabled={fetchingMore} onClick={onMore}>
          {t("tgLoadMoreTopics")}
        </Button>
      )}
    </div>
  );
}

function ConversationState({
  alert,
  icon: Icon,
  title,
  hint,
  action,
  onAction,
}: {
  alert?: boolean;
  icon: typeof MessageCircle;
  title: string;
  hint?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div
      className="telegram-conversation-state"
      role={alert ? "alert" : undefined}
    >
      <Icon size={40} aria-hidden="true" />
      <strong>{title}</strong>
      {hint && <p>{hint}</p>}
      {action && (
        <Button variant="secondary" onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

function DateSeparator({ value }: { value: string }) {
  const { t, locale } = useLocale();
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const label =
    date.toDateString() === today.toDateString()
      ? t("tgToday")
      : date.toDateString() === yesterday.toDateString()
        ? t("tgYesterday")
        : new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
  return (
    <li className="telegram-date" role="separator">
      <time dateTime={value}>{label}</time>
    </li>
  );
}

const initials = (label: string) => {
  const parts = label.replace("@", "").trim().split(/\s+/).filter(Boolean);
  return (
    parts.length >= 2 ? parts[0][0] + parts[1][0] : parts[0]?.[0] || "?"
  ).toLocaleUpperCase();
};
const tone = (label: string) =>
  Array.from(label).reduce((sum, c) => sum + c.charCodeAt(0), 0) % 6;

function RichText({ text }: { text: string }) {
  return (
    <p className="telegram-text">
      {text.split(/(\s+)/).map((part, i) =>
        /^[#@]\S/.test(part) ? (
          <span key={i} className="telegram-tag">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </p>
  );
}

function MessageItem({
  message,
  own,
  showSender,
  grouped,
  replying,
  onReply,
  scope,
  accountId,
  chatId,
}: {
  message: TelegramMessage;
  own: boolean;
  showSender: boolean;
  grouped: boolean;
  replying: boolean;
  onReply?: () => void;
  scope: string;
  accountId: string;
  chatId: string;
}) {
  const { t, locale } = useLocale();
  const sender = senderLabel(message) || t("tgUnknownSender");
  const showName = showSender && !own;
  const text = messageText(message);
  const doc = documentInfo(message);
  const quoted = replyInfo(message);
  const time = message.timestamp
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(message.timestamp))
    : "";
  const meta = (
    <span className="telegram-meta">
      {[message.editTimestamp ? t("tgEdited") : "", time]
        .filter(Boolean)
        .join(" · ")}
      {onReply && (
        <Help label={replying ? t("tgReplying") : t("tgReply")}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${t("tgReply")}: ${sender}`}
            aria-pressed={replying}
            onClick={onReply}
          >
            <Reply size={16} aria-hidden="true" />
          </Button>
        </Help>
      )}
    </span>
  );
  return (
    <li
      className="telegram-message"
      data-own={own || undefined}
      data-grouped={grouped || undefined}
    >
      {!own &&
        (showSender ? (
          <span
            className="telegram-sender-avatar"
            data-tone={tone(sender)}
            aria-hidden="true"
          >
            {initials(sender)}
          </span>
        ) : (
          <span
            className="telegram-sender-avatar"
            data-spacer
            aria-hidden="true"
          />
        ))}
      <div className="telegram-bubble" data-replying={replying || undefined}>
        {showName && (
          <div className="telegram-bubble-head">
            <strong>{sender}</strong>
            {meta}
          </div>
        )}
        {!!message.forwardInfo && (
          <span className="telegram-pill">
            <Forward size={13} aria-hidden="true" />
            {forwardName(message)
              ? `${t("tgForwardedFrom")} ${forwardName(message)}`
              : t("tgForwarded")}
          </span>
        )}
        {quoted && (
          <blockquote className="telegram-quote">
            <strong>{quoted.displayName?.trim() || t("tgReply")}</strong>
            {quoted.textPreview?.trim() && <span>{quoted.textPreview}</span>}
          </blockquote>
        )}
        {doc && (
          <DocumentCard
            message={message}
            doc={doc}
            scope={scope}
            accountId={accountId}
            chatId={chatId}
          />
        )}
        {text ? (
          <RichText text={text} />
        ) : (
          !doc && <p className="telegram-unsupported">{t("tgOtherContent")}</p>
        )}
        {!showName && <div className="telegram-bubble-foot">{meta}</div>}
      </div>
    </li>
  );
}

const kindIcon = {
  pdf: FileText,
  photo: ImageIcon,
  video: Video,
  audio: AudioLines,
  sticker: Smile,
  document: File,
  media: File,
} as const;
const kindLabel = {
  pdf: "tgKindPdf",
  photo: "tgKindPhoto",
  video: "tgKindVideo",
  audio: "tgKindAudio",
  sticker: "tgKindSticker",
  document: "tgKindDocument",
  media: "tgKindMedia",
} as const;

function DocumentCard({
  message,
  doc,
  scope,
  accountId,
  chatId,
}: {
  message: TelegramMessage;
  doc: NonNullable<ReturnType<typeof documentInfo>>;
  scope: string;
  accountId: string;
  chatId: string;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const Icon = kindIcon[doc.kind];
  const name = doc.name || t(kindLabel[doc.kind]);
  const fileName = (doc.name || "document").replace(/[\\/\u0000-\u001f]/g, "_");
  const path = documentPath(accountId, chatId, message.messageId);
  async function download() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const blob = await api.request<Blob>(path, { download: true });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  const details = [
    name,
    doc.mimeType,
    doc.size != null ? formatFileSize(doc.size) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="telegram-document" data-kind={doc.kind}>
      <span className="telegram-document-icon" aria-hidden="true">
        <Icon size={16} />
      </span>
      <span className="telegram-document-label" title={details}>
        <strong>{name}</strong>
        <small>{t(kindLabel[doc.kind])}</small>
      </span>
      {doc.downloadable &&
        (doc.isPdf ? (
          <Help label={t("tgPreviewPdf")}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${t("tgPreviewPdf")}: ${name}`}
              onClick={() => setOpen(true)}
            >
              <Eye size={18} aria-hidden="true" />
            </Button>
          </Help>
        ) : (
          <Help label={t("tgDownload")}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              aria-label={`${t("tgDownload")} · ${name}`}
              onClick={() => void download()}
            >
              <DownloadIcon size={18} aria-hidden="true" />
            </Button>
          </Help>
        ))}
      {failed && (
        <p role="alert" className="telegram-document-error">
          {t("tgDownloadFailed")}
        </p>
      )}
      {open && (
        <PdfDialog
          name={name}
          fileName={fileName}
          path={path}
          queryKey={[
            "business",
            scope,
            "telegram",
            accountId,
            chatId,
            "document",
            message.messageId,
          ]}
          onDownload={download}
          busy={busy}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function PdfDialog({
  name,
  fileName,
  path,
  queryKey,
  onDownload,
  busy,
  onClose,
}: {
  name: string;
  fileName: string;
  path: string;
  queryKey: string[];
  onDownload: () => Promise<void>;
  busy: boolean;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const pdf = useQuery({
    queryKey,
    retry: false,
    gcTime: 60_000,
    queryFn: async ({ signal }) => {
      const blob = await api.request<Blob>(path, { blob: true, signal });
      if ((await blob.slice(0, 5).text()) !== "%PDF-")
        throw new Error("Invalid PDF");
      return blob;
    },
  });
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!pdf.data) return;
    const objectUrl = URL.createObjectURL(pdf.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [pdf.data]);
  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="record-editor telegram-pdf-dialog"
      aria-label={name}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <FileText size={20} aria-hidden="true" />
        <h2 title={name}>{name}</h2>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          aria-label={`${t("tgDownload")} · ${fileName}`}
          onClick={() => void onDownload()}
        >
          <DownloadIcon size={16} aria-hidden="true" />
          {t("tgDownload")}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          {t("close")}
        </Button>
      </header>
      {pdf.isError ? (
        <State error>{t("tgPdfFailed")}</State>
      ) : url ? (
        <HexoraPdfViewer url={url} filename={fileName} />
      ) : (
        <State>{t("loading")}</State>
      )}
    </dialog>
  );
}
