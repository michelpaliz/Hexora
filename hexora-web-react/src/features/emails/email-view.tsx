import { confirmMessage } from "@/components/confirmation";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  Mail,
  MailOpen,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  PenLine,
  Reply,
  Forward,
  Download,
  ArrowLeft,
  X,
  Info,
  Settings,
  Star,
  UserCog,
  FileText,
} from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { useMobileNavigation } from "@/components/mobile-navigation";
import { z } from "zod";
import { ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { Toolbar, State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { threadsSchema, parseThread, type MailMessage } from "./contracts";
import { useMailDraft } from "./use-mail";
import { MailCompose } from "./mail-compose";
import { MailAccount } from "./mail-account";
import { MailStationery } from "./mail-stationery";
import {
  senderName,
  senderInitials,
  readableMailText,
} from "./mail-presentation";
import { MailHtml } from "./mail-html";
import "./mail.css";
/**
 * Inbox scroll positions per user/business scope. Presentation state only: it
 * lets the mailbox reopen where the user left it after composing or settings.
 */
const inboxScroll = new Map<string, { list: number; page: number }>();
const scrollHost = (node: Element | null) =>
  (node?.closest(".workspace-content") as HTMLElement | null) ?? null;
const folders = [
  ["INBOX", "mailInbox"],
  ["Sent", "mailSent"],
  ["Archive", "mailArchive"],
  ["Trash", "mailTrash"],
  ["Spam", "mailSpam"],
] as const;
export default function EmailView() {
  const mobile = useMobileNavigation();
  const m = useMailDraft("actions"),
    compose = useMailDraft("compose"),
    { t, text } = m;
  const filters = useWorkspace((s) => s.mailFilters),
    update = useWorkspace((s) => s.setMailFilters);
  const panel = filters.panel || "mail",
    view = filters.view || "all";
  const [search, setSearch] = useState(filters.search.trim());
  const [htmlId, setHtmlId] = useState("");
  const [downloadError, setDownloadError] = useState(false),
    [downloading, setDownloading] = useState("");
  const download = useRef<AbortController | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  useEffect(() => () => download.current?.abort(), []);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search.trim()), 250);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const waiting = search !== filters.search.trim(),
    short = search.length === 1,
    cursor = filters.cursors.at(-1);
  const threads = useQuery({
    queryKey: [
      "business",
      m.scope,
      "mail",
      "threads",
      filters.folder,
      search,
      cursor,
    ],
    enabled: panel === "mail" && !waiting && !short,
    retry: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        groupId: m.groupId,
        folder: filters.folder,
        limit: "25",
      });
      if (search) params.set("q", search);
      if (cursor) params.set("cursor", cursor);
      return threadsSchema.parse(
        await m.api.request(`/mail/threads?${params}`, { signal }),
      );
    },
  });
  const detail = useQuery({
    queryKey: ["business", m.scope, "mail", "thread", filters.selected],
    enabled: panel === "mail" && !!filters.selected,
    retry: false,
    queryFn: async ({ signal }) =>
      parseThread(
        await m.api.request(
          `/mail/threads/${encodeURIComponent(filters.selected)}?${m.params}`,
          { signal },
        ),
        m.groupId,
        filters.selected,
      ),
  });
  // Remember the inbox position as the user scrolls (list on desktop, page on
  // touch/narrow layouts); restore it once rows render again.
  useEffect(() => {
    if (panel !== "mail") return;
    const host = scrollHost(consoleRef.current);
    const save = () =>
      inboxScroll.set(m.scope, {
        list: list.current?.scrollTop ?? inboxScroll.get(m.scope)?.list ?? 0,
        page: host && host.scrollHeight > host.clientHeight ? host.scrollTop : window.scrollY,
      });
    const target: EventTarget = host ?? window;
    target.addEventListener("scroll", save, { passive: true });
    if (host) window.addEventListener("scroll", save, { passive: true });
    const node = list.current;
    node?.addEventListener("scroll", save, { passive: true });
    return () => {
      target.removeEventListener("scroll", save);
      window.removeEventListener("scroll", save);
      node?.removeEventListener("scroll", save);
      restored.current = false;
    };
  }, [panel, m.scope, threads.isSuccess]);
  useLayoutEffect(() => {
    if (
      panel !== "mail" ||
      restored.current ||
      !threads.isSuccess ||
      !list.current
    )
      return;
    restored.current = true;
    const saved = inboxScroll.get(m.scope);
    if (!saved) return;
    list.current.scrollTop = saved.list;
    const host = scrollHost(consoleRef.current);
    if (host && host.scrollHeight > host.clientHeight)
      host.scrollTop = saved.page;
    else window.scrollTo({ top: saved.page });
  });
  const messages = detail.isSuccess ? detail.data : [],
    latest = messages.at(-1);
  const items = threads.isSuccess ? threads.data.results : [];
  const shown = items.filter((i) =>
    view === "unread"
      ? i.unreadCount > 0
      : view === "important"
        ? i.important === true
        : true,
  );
  const date = (v?: string | null) =>
    v && Number.isFinite(Date.parse(v))
      ? new Intl.DateTimeFormat(m.locale, { dateStyle: "medium" }).format(
          new Date(v),
        )
      : "—";
  const error = (err: Error | null) =>
    err instanceof ApiError && err.code === "MAIL_ACCOUNT_NOT_CONFIGURED"
      ? t("mailNoAccount")
      : err instanceof ApiError && err.status === 403
        ? t("mailDenied")
        : t("error");
  async function start(mode = "new", message?: MailMessage) {
    if (compose.draft?.busy) return;
    if (compose.draft?.dirty || compose.draft?.uncertain) {
      if (mode === "new") {
        update({ panel: "compose" });
        return;
      }
      if (!(await compose.discard())) return;
    }
    compose.reset({
      mode,
      messageId: message?.id || "",
      to: mode === "reply" ? message?.replyTo || message?.from || "" : "",
      subject:
        mode === "new"
          ? ""
          : `${mode === "reply" ? "Re:" : "Fwd:"} ${message?.subject || ""}`,
      footer: "default",
      originalAttachmentsList: JSON.stringify(message?.attachments || []),
    });
    update({ panel: "compose" });
  }
  async function act(
    action: "read" | "unread" | "archive" | "trash" | "spam",
    message?: MailMessage,
  ) {
    const targets = message
      ? [message]
      : action === "read"
        ? messages.filter((i) => i.unread)
        : latest
          ? [latest]
          : [];
    if (!targets.length) return;
    if (
      ["archive", "trash", "spam"].includes(action) &&
      !(await confirmMessage(
        text(
          "Move the selected message? The other messages in the conversation stay in their folders.",
          "¿Mover el mensaje seleccionado? Los otros mensajes de la conversación permanecen en sus carpetas.",
        ),
        "continue",
      ))
    )
      return;
    await m.run(async () => {
      for (const target of targets) {
        z.object({ ok: z.literal(true) }).parse(
          await m.api.request(
            `/mail/messages/${encodeURIComponent(target.id)}/${action}?${m.params}`,
            { method: "POST", body: { groupId: m.groupId } },
          ),
        );
      }
      if (["archive", "trash", "spam"].includes(action))
        update({ selected: "" });
    });
  }
  async function downloadFile(attachment: MailMessage["attachments"][number]) {
    if (download.current) return;
    const controller = new AbortController();
    download.current = controller;
    setDownloading(attachment.id);
    setDownloadError(false);
    try {
      const blob = await m.api.request<Blob>(
        `/mail/attachments/${encodeURIComponent(attachment.id)}?${m.params}`,
        { download: true, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = attachment.filename.replace(/[\\/]/g, "_");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (!controller.signal.aborted) setDownloadError(true);
    } finally {
      download.current = null;
      setDownloading("");
    }
  }
  const busy = m.draft?.busy || m.draft?.uncertain;
  const composeLabel = text(
    compose.draft?.dirty ? "Resume draft" : "Compose",
    compose.draft?.dirty ? "Continuar borrador" : "Redactar",
  );
  const panelLabel = (p: string) =>
    p === "mail"
      ? text("Mailbox", "Buzón")
      : p === "account"
        ? text("Email account", "Cuenta de correo")
        : p === "footers"
          ? text("Signatures", "Firmas")
          : text("Templates", "Plantillas");
  const sectionTabs = (
    <div className="section-tabs mail-tabs">
      {(["mail", "account", "footers", "templates"] as const).map((p) => (
        <button
          key={p}
          aria-pressed={panel === p}
          onClick={() => update({ panel: p })}
        >
          {panelLabel(p)}
        </button>
      ))}
    </div>
  );
  // Rows show the time for today's mail and a short date otherwise.
  const rowDate = (value?: string | null) => {
    if (!value || !Number.isFinite(Date.parse(value))) return "—";
    const d = new Date(value);
    return d.toDateString() === new Date().toDateString()
      ? new Intl.DateTimeFormat(m.locale, {
          hour: "2-digit",
          minute: "2-digit",
        }).format(d)
      : new Intl.DateTimeFormat(m.locale, {
          day: "numeric",
          month: "short",
        }).format(d);
  };
  return (
    <section className="workspace-fill mail-workspace">
      <h1 className="sr-only">{t("emails")}</h1>
      {panel !== "compose" && panel !== "mail" && (
        <Toolbar className="mail-navigation">
          {mobile ? (
            <>
              <Button variant="ghost" onClick={() => update({ panel: "mail" })}>
                <ArrowLeft size={16} aria-hidden="true" />
                {text("Mailbox", "Buzón")}
              </Button>
              <strong className="mail-navigation-title">
                {panelLabel(panel)}
              </strong>
            </>
          ) : (
            sectionTabs
          )}
          <Button className="mail-navigation-compose" onClick={() => start()}>
            <PenLine size={17} aria-hidden="true" />
            {composeLabel}
          </Button>
        </Toolbar>
      )}
      {panel === "compose" ? (
        <MailCompose />
      ) : panel === "account" ? (
        <MailAccount />
      ) : panel === "footers" || panel === "templates" ? (
        <MailStationery key={panel} kind={panel} />
      ) : (
        <>
          <CompactPageToolbar
            activeFilterCount={
              Number(!!filters.search) + Number(filters.folder !== "INBOX")
            }
            tabs={mobile ? undefined : sectionTabs}
            search={
              <>
                <label className="search">
                  <Search size={18} />
                  <input
                    aria-label={t("mailSearch")}
                    placeholder={t("mailSearch")}
                    value={filters.search}
                    onChange={(e) =>
                      update({
                        search: e.target.value,
                        cursors: [],
                        selected: "",
                      })
                    }
                  />
                  {filters.search && (
                    <Button
                      variant="ghost"
                      aria-label={text("Clear search", "Borrar búsqueda")}
                      title={text("Clear search", "Borrar búsqueda")}
                      onClick={() =>
                        update({ search: "", cursors: [], selected: "" })
                      }
                    >
                      <X size={16} />
                    </Button>
                  )}
                </label>
              </>
            }
            filters={
              <>
                <label>
                  {text("Folder", "Carpeta")}
                  <select
                    aria-label={text("Folder", "Carpeta")}
                    value={filters.folder}
                    onChange={(e) =>
                      update({
                        folder: e.target.value,
                        cursors: [],
                        selected: "",
                        view: "all",
                      })
                    }
                  >
                    {folders.map(([wire, label]) => (
                      <option key={wire} value={wire}>
                        {t(label)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            }
            actions={
              <>
                {mobile && (
                  <RowActions
                    sheet
                    name={text("Email settings", "Ajustes de correo")}
                    triggerContent={<Settings size={18} aria-hidden="true" />}
                  >
                    {(["account", "footers", "templates"] as const).map((p) => {
                      const Icon =
                        p === "account"
                          ? UserCog
                          : p === "footers"
                            ? PenLine
                            : FileText;
                      return (
                        <Button
                          key={p}
                          role="menuitem"
                          variant="ghost"
                          onClick={() => update({ panel: p })}
                        >
                          <Icon size={17} aria-hidden="true" />
                          {panelLabel(p)}
                        </Button>
                      );
                    })}
                  </RowActions>
                )}
                <RowActions name={text("Email", "Correo")} sheet>
                  <Button
                    role="menuitem"
                    variant="ghost"
                    disabled={
                      threads.isFetching || waiting || short || m.draft?.busy
                    }
                    onClick={() => {
                      m.reset();
                      void threads.refetch();
                      if (filters.selected) void detail.refetch();
                    }}
                  >
                    <RefreshCw size={17} aria-hidden="true" />
                    {t("refresh")}
                  </Button>
                </RowActions>
              </>
            }
            primary={
              mobile ? undefined : (
                <Button onClick={() => start()}>
                  <PenLine size={17} aria-hidden="true" />
                  {composeLabel}
                </Button>
              )
            }
          />
          {m.draft?.message && <p role="status">{m.draft.message}</p>}
          <div
            ref={consoleRef}
            className="mail-console"
            data-selected={!!filters.selected || undefined}
          >
            <div className="mail-conversations">
              <div
                className="mail-filter-segments"
                role="group"
                aria-label={text("Show", "Mostrar")}
              >
                {(["all", "unread", "important"] as const).map((v) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={view === v}
                    onClick={() => update({ view: v })}
                  >
                    {v === "all"
                      ? text("All", "Todos")
                      : v === "unread"
                        ? text("Unread", "No leídos")
                        : text("Important", "Importantes")}{" "}
                    (
                    {
                      items.filter(
                        (i) =>
                          v === "all" ||
                          (v === "unread" && i.unreadCount > 0) ||
                          (v === "important" && i.important),
                      ).length
                    }
                    )
                  </button>
                ))}
              </div>
              <small className="mail-page-hint">
                <Info size={12} aria-hidden="true" />
                {text(
                  "Counts and filters apply to this page.",
                  "Recuentos y filtros de esta página.",
                )}
              </small>
              {short ? (
                <State>{t("mailSearchHint")}</State>
              ) : waiting || threads.isPending ? (
                <State>{t("loading")}</State>
              ) : threads.isError ? (
                <State error>
                  {error(threads.error)}
                  <Button onClick={() => void threads.refetch()}>
                    {t("retry")}
                  </Button>
                </State>
              ) : !shown.length ? (
                <State>{t("mailEmpty")}</State>
              ) : (
                <ul className="mail-list" ref={list}>
                  {shown.map((thread) => (
                    <li key={thread.threadKey}>
                      <button
                        className="mail-row"
                        data-unread={thread.unreadCount > 0 || undefined}
                        aria-pressed={filters.selected === thread.threadKey}
                        onClick={() => {
                          update({ selected: thread.threadKey });
                          setHtmlId("");
                        }}
                      >
                        <span className="mail-thread-avatar" aria-hidden>
                          {senderInitials(thread.participants[0] || "")}
                        </span>
                        <span className="mail-thread-copy">
                          <span className="mail-row-header">
                            <strong title={thread.participants.join(", ")}>
                              {thread.participants.map(senderName).join(", ") ||
                                "—"}
                            </strong>
                            {thread.messageCount > 1 && (
                              <span
                                className="mail-row-count"
                                aria-label={`${thread.messageCount} ${text("messages", "mensajes")}`}
                              >
                                {thread.messageCount}
                              </span>
                            )}
                            <time dateTime={thread.latestDate || undefined}>
                              {rowDate(thread.latestDate)}
                            </time>
                          </span>
                          <span className="mail-row-subject">
                            {thread.unreadCount > 0 && (
                              <span
                                className="mail-unread"
                                aria-label={t("mailUnread")}
                              />
                            )}
                            <span className="mail-row-subject-text">
                              {thread.subject || t("mailNoSubject")}
                            </span>
                            {thread.important && (
                              <Star
                                className="mail-row-important"
                                size={14}
                                fill="currentColor"
                                role="img"
                                aria-label={text("Important", "Importante")}
                              />
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="pagination">
                <span>
                  {t("page")} {filters.cursors.length + 1}
                </span>
                <Button
                  variant="ghost"
                  disabled={!filters.cursors.length || threads.isFetching}
                  onClick={() =>
                    update({
                      cursors: filters.cursors.slice(0, -1),
                      selected: "",
                    })
                  }
                >
                  {t("previous")}
                </Button>
                <Button
                  variant="ghost"
                  disabled={
                    waiting ||
                    short ||
                    threads.isFetching ||
                    threads.isError ||
                    !threads.data?.nextCursor ||
                    filters.cursors.includes(threads.data.nextCursor)
                  }
                  onClick={() => {
                    if (threads.data?.nextCursor)
                      update({
                        cursors: [...filters.cursors, threads.data.nextCursor],
                        selected: "",
                      });
                  }}
                >
                  {t("next")}
                </Button>
              </div>
            </div>
            <div className="mail-conversation" key={filters.selected}>
              {!filters.selected ? (
                <State>
                  <Mail size={44} />
                  <h2>
                    {text(
                      "Select an email to read",
                      "Selecciona un correo para leerlo",
                    )}
                  </h2>
                  <p>
                    {text(
                      "The conversation will appear here.",
                      "El contenido del correo aparecerá aquí.",
                    )}
                  </p>
                </State>
              ) : (
                <>
                  <div className="mail-reading-toolbar">
                    {" "}
                    <Button
                      variant="ghost"
                      className="mail-back"
                      onClick={() => update({ selected: "" })}
                    >
                      <ArrowLeft size={16} />
                      {t("closeDetail")}
                    </Button>
                    {(
                      [
                        [
                          messages.some((i) => i.unread) ? "read" : "unread",
                          messages.some((i) => i.unread) ? MailOpen : Mail,
                          messages.some((i) => i.unread)
                            ? text("Mark read", "Marcar leído")
                            : text("Mark unread", "Marcar no leído"),
                        ],
                        [
                          "archive",
                          Archive,
                          text(
                            "Archive latest message",
                            "Archivar último mensaje",
                          ),
                        ],
                        [
                          "spam",
                          ShieldAlert,
                          text(
                            "Mark latest as spam",
                            "Marcar último como spam",
                          ),
                        ],
                        [
                          "trash",
                          Trash2,
                          text(
                            "Move latest to trash",
                            "Mover último a papelera",
                          ),
                        ],
                      ] as const
                    ).map(([action, Icon, label]) => (
                      <Button
                        key={action}
                        variant="ghost"
                        title={label}
                        aria-label={label}
                        disabled={!latest || !!busy || detail.isFetching}
                        onClick={() => void act(action)}
                      >
                        <Icon size={18} />
                      </Button>
                    ))}
                  </div>
                  {detail.isPending ? (
                    <State>{t("loading")}</State>
                  ) : detail.isError ? (
                    <State error>
                      {error(detail.error)}
                      <Button onClick={() => void detail.refetch()}>
                        {t("retry")}
                      </Button>
                    </State>
                  ) : (
                    messages.map((message) => (
                      <article className="mail-message" key={message.id}>
                        <header>
                          <h2>{message.subject || t("mailNoSubject")}</h2>
                          <strong>{senderName(message.from)}</strong>
                          <details className="mail-addresses">
                            <summary>
                              {text("Message details", "Detalles del mensaje")}
                            </summary>
                            <p>{message.from}</p>
                            <p>
                              {t("mailTo")}: {message.to}
                            </p>
                          </details>
                          <time className="mail-message-date">
                            {date(message.date)}
                          </time>
                          <span>
                            {folders.find(
                              ([wire]) =>
                                wire.toLowerCase() ===
                                message.folder?.toLowerCase(),
                            )?.[1]
                              ? t(
                                  folders.find(
                                    ([wire]) =>
                                      wire.toLowerCase() ===
                                      message.folder?.toLowerCase(),
                                  )![1],
                                )
                              : message.folder}
                          </span>
                        </header>
                        <div className="mail-controls">
                          <Button
                            variant="ghost"
                            onClick={() => start("reply", message)}
                          >
                            <Reply size={16} />
                            {text("Reply", "Responder")}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => start("forward", message)}
                          >
                            <Forward size={16} />
                            {text("Forward", "Reenviar")}
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={!!busy}
                            onClick={() =>
                              void act(
                                message.unread ? "read" : "unread",
                                message,
                              )
                            }
                          >
                            {message.unread
                              ? text("Mark read", "Marcar leído")
                              : text("Mark unread", "Marcar no leído")}
                          </Button>
                        </div>
                        {message.text && htmlId !== message.id ? (
                          <div className="mail-body">
                            {readableMailText(
                              message.text,
                              text("Embedded image", "Imagen incrustada"),
                            )}
                          </div>
                        ) : !message.html ? (
                          <p>{message.snippet || "—"}</p>
                        ) : null}
                        {message.html && (
                          <>
                            <Button
                              variant="ghost"
                              onClick={() =>
                                setHtmlId(
                                  htmlId === message.id ? "" : message.id,
                                )
                              }
                            >
                              {text(
                                htmlId === message.id
                                  ? "View plain text"
                                  : "View formatted email",
                                htmlId === message.id
                                  ? "Ver texto sin formato"
                                  : "Ver correo con formato",
                              )}
                            </Button>
                            {(htmlId === message.id || !message.text) && (
                              <MailHtml
                                html={message.html}
                                title={`${text("Email content", "Contenido del correo")}: ${message.subject}`}
                              />
                            )}
                          </>
                        )}
                        {message.attachments.length > 0 && (
                          <ul className="mail-attachments">
                            {message.attachments.map((a) => (
                              <li key={a.id}>
                                <Button
                                  variant="secondary"
                                  disabled={!!downloading}
                                  onClick={() => void downloadFile(a)}
                                >
                                  <Download size={16} />
                                  {a.filename}
                                </Button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))
                  )}
                </>
              )}
              {downloadError && (
                <State error>
                  {text(
                    "Attachment download failed. Try again.",
                    "No se pudo descargar el adjunto. Inténtalo de nuevo.",
                  )}
                </State>
              )}
            </div>
          </div>
          {mobile && (
            <Button className="mail-compose-fab" onClick={() => start()}>
              <PenLine size={18} aria-hidden="true" />
              {composeLabel}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
