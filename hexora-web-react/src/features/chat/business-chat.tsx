import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowLeft, Megaphone, Users } from "lucide-react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State, Toolbar } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { conversationsSchema, parseMessages, membersSchema } from "./contracts";
import { IdentityAvatar } from "@/components/identity-avatar";
import { ChatComposer } from "./chat-composer";

export default function BusinessChat() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const selection = useWorkspace((s) => s.chatSelection);
  const select = useWorkspace((s) => s.setChatSelection);
  const scope = `${entityId(user)}:${entityId(business)}`;
  const base = `/groups/${encodeURIComponent(entityId(business))}/chat`;
  const conversations = useQuery({
    queryKey: ["business", scope, "chat", "conversations"],
    queryFn: async ({ signal }) =>
      conversationsSchema.parse(
        await api.request(`${base}/conversations`, { signal }),
      ),
    retry: false,
  });
  const selected =
    !conversations.isError &&
    conversations.data?.conversations.find((c) => c.id === selection);
  return (
    <section className="business-chat-workspace">
      <div className="page-heading">
        <h1>{t("businessChat")}</h1>
      </div>
      <details className="business-chat-capabilities">
        <summary>{t("chatCapabilities")}</summary>
        <p>
          {t("chatMigrationScope")} <a href={flutterUrl}>{t("legacy")} ↗</a>
        </p>
      </details>
      {conversations.isPending ? (
        <State>{t("loading")}</State>
      ) : conversations.isError ? (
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
      ) : (
        <div className="chat-layout" data-open={!!selected}>
          <nav className="chat-directory" aria-label={t("businessChat")}>
            <h2 className="chat-directory-heading">
              <Users size={18} aria-hidden="true" />
              {t("chatConversations")}
            </h2>
            <CompactPageToolbar
              search={
                <>
                  <input
                    aria-label={t("chatSearch")}
                    placeholder={t("chatSearch")}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </>
              }
              actions={
                <>
                  <Button
                    size="icon"
                    aria-label={t("refresh")}
                    title={t("refresh")}
                    variant="secondary"
                    disabled={conversations.isFetching}
                    onClick={() => void conversations.refetch()}
                  >
                    <ToolbarRefreshIcon size={17} />
                  </Button>
                </>
              }
            />
            {conversations.data.conversations
              .filter((c) =>
                c.title
                  .toLocaleLowerCase()
                  .includes(search.trim().toLocaleLowerCase()),
              )
              .map((c) => (
                <button
                  key={c.id}
                  className="chat-channel"
                  aria-pressed={c.id === selection}
                  onClick={() => select(c.id)}
                >
                  <Megaphone size={18} aria-hidden="true" />
                  <span>{c.title || t("businessChat")}</span>
                  {!!c.unreadCount && <small>{c.unreadCount}</small>}
                </button>
              ))}
            {!conversations.data.conversations.length && (
              <State>{t("chatEmpty")}</State>
            )}
            {!!conversations.data.conversations.length &&
              !conversations.data.conversations.some((c) =>
                c.title
                  .toLocaleLowerCase()
                  .includes(search.trim().toLocaleLowerCase()),
              ) && <State>{t("chatNoMatch")}</State>}
          </nav>
          {selected ? (
            <Conversation
              key={selected.id}
              scope={scope}
              base={base}
              id={selected.id}
              title={selected.title}
              userId={entityId(user)}
            />
          ) : (
            <State>{t("chatChoose")}</State>
          )}
        </div>
      )}
    </section>
  );
}

function Conversation({
  scope,
  base,
  id,
  title,
  userId,
}: {
  scope: string;
  base: string;
  id: string;
  title: string;
  userId: string;
}) {
  const { t, locale } = useLocale();
  const { user } = useSession();
  const members = useQuery({
    queryKey: ["business", scope, "chat", "member-photos"],
    queryFn: async ({ signal }) =>
      membersSchema.parse(await api.request(`${base}/members`, { signal }))
        .members,
    staleTime: 300_000,
    retry: false,
  });
  const messageList = useRef<HTMLOListElement>(null);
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
  const lastId = rows.at(-1)?.id;
  const initialScroll = useRef(false);
  useEffect(() => {
    if (lastId && !initialScroll.current && messageList.current) {
      messageList.current.scrollTop = messageList.current.scrollHeight;
      initialScroll.current = true;
    }
  }, [lastId]);
  return (
    <section className="chat-conversation" aria-label={title}>
      <Toolbar>
        <Button
          className="business-chat-back"
          variant="ghost"
          onClick={() => useWorkspace.getState().setChatSelection("")}
          aria-label={t("chatConversations")}
          title={t("chatConversations")}
        >
          <ArrowLeft size={18} />
        </Button>
        <Megaphone size={22} aria-hidden="true" />
        <h2>{title}</h2>
        <Button
          variant="ghost"
          disabled={messages.isFetching}
          onClick={() => void messages.refetch()}
        >
          {t("refresh")}
        </Button>
      </Toolbar>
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
        <>
          {messages.hasNextPage && (
            <Button
              variant="ghost"
              disabled={messages.isFetching}
              onClick={async () => {
                const list = messageList.current;
                const height = list?.scrollHeight || 0;
                const top = list?.scrollTop || 0;
                await messages.fetchNextPage();
                requestAnimationFrame(() => {
                  if (list) list.scrollTop = top + list.scrollHeight - height;
                });
              }}
            >
              {t("chatOlder")}
            </Button>
          )}
          {!rows.length && <State>{t("chatNoMessages")}</State>}
          <ol className="chat-messages" ref={messageList}>
            {rows.map((message, index) => (
              <Fragment key={message.id}>
                {(index === 0 ||
                  new Date(rows[index - 1].createdAt).toLocaleDateString(
                    locale,
                  ) !==
                    new Date(message.createdAt).toLocaleDateString(locale)) && (
                  <li className="business-chat-date">
                    <time dateTime={message.createdAt}>
                      {new Intl.DateTimeFormat(locale, {
                        dateStyle: "long",
                      }).format(new Date(message.createdAt))}
                    </time>
                  </li>
                )}
                <li
                  key={message.id}
                  className="chat-message"
                  data-own={message.senderId === userId || undefined}
                >
                  <IdentityAvatar
                    className="business-chat-avatar"
                    name={message.senderName || t("chatMember")}
                    photoUrl={
                      message.senderId === userId
                        ? user.photoUrl
                        : members.data?.find(
                            (member) => member.id === message.senderId,
                          )?.photoUrl
                    }
                  />
                  <div className="business-chat-message-content">
                    <div className="chat-message-heading">
                      <strong>{message.senderName || t("chatMember")}</strong>
                      <time dateTime={message.createdAt}>
                        {new Intl.DateTimeFormat(locale, {
                          timeStyle: "short",
                        }).format(new Date(message.createdAt))}
                      </time>
                    </div>
                    <p>{message.isDeleted ? t("chatDeleted") : message.body}</p>
                    {!message.isDeleted &&
                      Boolean(
                        message.attachment ||
                        message.businessRecord ||
                        message.bankTransaction ||
                        message.review ||
                        message.replyTo,
                      ) && <a href={flutterUrl}>{t("chatRich")}</a>}
                  </div>
                </li>
              </Fragment>
            ))}
          </ol>
        </>
      )}
      <ChatComposer
        scope={scope}
        id={id}
        base={base}
        enabled={messages.isSuccess && !messages.isError}
        onSent={async () => {
          await messages.refetch();
          requestAnimationFrame(() => {
            if (messageList.current)
              messageList.current.scrollTop = messageList.current.scrollHeight;
          });
        }}
      />
    </section>
  );
}
