import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { useMemo, useState, useRef, useEffect } from "react";
import {
  Bell,
  FileText,
  Wallet,
  Search,
  RefreshCw,
  Info,
  Check,
  Circle,
  X,
  MailCheck,
  ExternalLink,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { destinationPath } from "@/app/navigation-tree";
import { DocumentDetail } from "@/features/income/document-detail";
import {
  notificationTitle,
  notificationMessage,
  notificationSummary,
  notificationAmount,
  relativeNotificationTime,
} from "./presentation";
import "./notifications.css";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";
import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { isImportant, parseNotifications } from "./contracts";

export default function Notifications() {
  const { business, canRead } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business);
  const userId = entityId(user);
  const scope = `${userId}:${groupId}`;
  const navigate = useNavigate();
  const cache = useQueryClient();
  const pending = useRef(false);
  const rowTrigger = useRef<HTMLButtonElement>(null);
  const [saving, setSaving] = useState(false);
  const [writeError, setWriteError] = useState("");
  const [document, setDocument] = useState<{
    scope: string;
    id: string;
    kind: "invoice" | "receipt" | "quotation";
  } | null>(null);
  const filters = useWorkspace((s) => s.notificationFilters);
  const setFilters = useWorkspace((s) => s.setNotificationFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const notifications = useInfiniteQuery({
    queryKey: ["business", `${userId}:${groupId}`, "notifications"],
    initialPageParam: 0,
    queryFn: async ({ signal, pageParam }) =>
      parseNotifications(
        await api.request(
          `/notifications/group/${encodeURIComponent(groupId)}?limit=50&skip=${pageParam}`,
          { signal },
        ),
        userId,
        groupId,
      ),
    getNextPageParam: (last, pages) =>
      last.length === 50 ? pages.length * 50 : undefined,
  });
  const items = useMemo(
    () => [
      ...new Map(
        (notifications.data?.pages.flat() ?? []).map((item) => [
          item._id,
          item,
        ]),
      ).values(),
    ],
    [notifications.data],
  );
  const searched = useMemo(
    () =>
      items.filter(
        (item) =>
          (filters.mode !== "unread" || !item.isRead) &&
          (filters.mode !== "important" || isImportant(item.priority)) &&
          `${notificationTitle(item, locale)} ${notificationSummary(item, locale)} ${item.fallbackMessage ?? ""}`
            .toLocaleLowerCase(locale)
            .includes(filters.search.toLocaleLowerCase(locale).trim()),
      ),
    [items, filters, locale],
  );
  const columnFilters = useColumnFilters(
    "notifications",
    searched,
    [
      {
        id: "notificationTitle",
        label: t("notificationTitle"),
        value: (r) => r.fallbackTitle,
      },
      {
        id: "date",
        label: t("date"),
        value: (r) => r.timestamp?.slice(0, 10),
        type: "date",
      },
      {
        id: "status",
        label: t("status"),
        value: (r) => (r.isRead ? "notificationRead" : "notificationUnread"),
        format: (v) => t(v as "notificationRead" | "notificationUnread"),
      },
    ],
    () => setSelectedId(null),
    true,
  );
  const filtered = columnFilters.rows;
  const selected = filtered.find((item) => item._id === selectedId);
  const detailRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selectedId) detailRef.current?.focus();
  }, [selectedId]);
  const closeDetails = () => {
    setSelectedId(null);
    setWriteError("");
    setDocument(null);
    requestAnimationFrame(() => rowTrigger.current?.focus());
  };
  async function markRead() {
    if (!selected || pending.current || useWorkspace.getState().scope !== scope)
      return;
    pending.current = true;
    setSaving(true);
    setWriteError("");
    try {
      const updated = parseNotifications(
        [
          await api.request(
            `/notifications/${encodeURIComponent(selected._id)}`,
            { method: "PATCH", body: { isRead: !selected.isRead } },
          ),
        ],
        userId,
        groupId,
      )[0];
      if (updated._id !== selected._id || updated.isRead !== !selected.isRead)
        throw new Error("Unconfirmed read state");
      cache.setQueryData<InfiniteData<ReturnType<typeof parseNotifications>>>(
        ["business", scope, "notifications"],
        (old) =>
          old
            ? {
                ...old,
                pages: old.pages.map((page) =>
                  page.map((item) =>
                    item._id === updated._id ? updated : item,
                  ),
                ),
              }
            : old,
      );
    } catch {
      if (useWorkspace.getState().scope === scope)
        setWriteError(
          tr(
            "No se pudo confirmar el cambio. Actualiza antes de reintentar.",
            "The change could not be confirmed. Refresh before retrying.",
          ),
        );
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  const groups = [
    {
      label: tr("Reciente", "Recent"),
      items: filtered.filter(
        (i) => i.timestamp && Date.now() - Date.parse(i.timestamp) < 86400000,
      ),
    },
    {
      label: tr("Últimos 7 días", "Last 7 days"),
      items: filtered.filter(
        (i) =>
          i.timestamp &&
          Date.now() - Date.parse(i.timestamp) >= 86400000 &&
          Date.now() - Date.parse(i.timestamp) < 7 * 86400000,
      ),
    },
    {
      label: tr("Anteriores", "Earlier"),
      items: filtered.filter(
        (i) =>
          !i.timestamp ||
          !Number.isFinite(Date.parse(i.timestamp)) ||
          Date.now() - Date.parse(i.timestamp) >= 7 * 86400000,
      ),
    },
  ];
  const icon = (key?: string | null) =>
    key?.includes("bank") ? (
      <Wallet size={20} />
    ) : key?.includes("invoice") ||
      key?.includes("Invoice") ||
      key?.includes("receipt") ||
      key?.includes("presupuesto") ? (
      <FileText size={20} />
    ) : (
      <Bell size={20} />
    );
  const date = (value: string | null | undefined) =>
    !value || Number.isNaN(Date.parse(value))
      ? "—"
      : new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(value));
  return (
    <section className="workspace-fill notification-center">
      <div className="page-heading">
        <div>
          <h1>
            <Bell size={24} aria-hidden="true" />
            {t("notifications")}
          </h1>
          <p className="notification-subtitle">
            {business.name} · {items.length} {t("notificationLoaded")} ·{" "}
            {items.filter((item) => !item.isRead).length}{" "}
            {t("notificationUnread").toLocaleLowerCase(locale)}
          </p>
        </div>
      </div>
      <div className="notification-controls">
        <CompactPageToolbar
          search={
            <>
              <label className="search notification-search">
                <Search size={18} aria-hidden="true" />
                <input
                  aria-label={t("notificationSearch")}
                  placeholder={t("notificationSearch")}
                  value={filters.search}
                  onChange={(e) => setFilters({ search: e.target.value })}
                />
              </label>
            </>
          }
          filters={
            <>
              <select
                aria-label={t("status")}
                value={filters.mode}
                onChange={(e) => setFilters({ mode: e.target.value })}
              >
                <option value="all">
                  {t("status")}: {t("all")}
                </option>
                <option value="unread">{t("notificationUnread")}</option>
                <option value="important">{t("notificationImportant")}</option>
              </select>
            </>
          }
          actions={
            <>
              {(filters.search || filters.mode !== "all") && <></>}
              <Button
                size="icon"
                aria-label={t("refresh")}
                title={t("refresh")}
                variant="secondary"
                disabled={notifications.isFetching}
                onClick={() =>
                  void notifications.refetch().then((result) => {
                    if (result.isSuccess) setWriteError("");
                  })
                }
              >
                <RefreshCw size={16} aria-hidden="true" />
                <ToolbarRefreshIcon size={17} />
              </Button>
            </>
          }
          activeFilterCount={
            Number(!!filters.search) + Number(filters.mode !== "all")
          }
          onClear={() => {
            setFilters({ search: "", mode: "all" });
          }}
        />
      </div>
      <details className="notification-help">
        <summary>
          <Info size={15} aria-hidden="true" />
          {tr(
            "Sobre las notificaciones y los filtros",
            "About notifications and filters",
          )}
        </summary>
        <p>
          {tr(
            "Abrir una notificación no cambia su estado. Utiliza Marcar como leída para actualizarla.",
            "Opening a notification does not change its state. Use Mark as read to update it.",
          )}{" "}
          <a href={flutterUrl}>{t("legacy")} ↗</a>
        </p>
        <p>{t("notificationFilterNote")}</p>
      </details>
      {notifications.isPending ? (
        <State>{t("loading")}</State>
      ) : notifications.isError ? (
        <State error>
          {notifications.error instanceof ApiError &&
          notifications.error.status === 403
            ? t("denied")
            : t("error")}
          <Button
            onClick={() =>
              notifications.isFetchNextPageError
                ? void notifications.fetchNextPage()
                : void notifications.refetch()
            }
          >
            {t("retry")}
          </Button>
        </State>
      ) : (
        <div
          className={`notification-workspace ${selected ? "with-details" : ""}`}
        >
          <div className="notification-results">
            <ColumnFilterStatus control={columnFilters} />
            {!columnFilters.source.length ? (
              <State>{t("notificationEmpty")}</State>
            ) : (
              <div className="notification-list">
                <div className="notification-list-filters">
                  {(["notificationTitle", "date", "status"] as const).map(
                    (key) => (
                      <ColumnFilterHeader
                        key={key}
                        control={columnFilters}
                        id={key}
                      />
                    ),
                  )}
                </div>
                {groups
                  .filter((group) => group.items.length)
                  .map((group) => (
                    <section key={group.label}>
                      <h2 className="notification-group-title">
                        {group.label}
                      </h2>
                      {group.items.map((item) => (
                        <button
                          key={item._id}
                          className="notification-row"
                          data-selected={selectedId === item._id || undefined}
                          data-unread={!item.isRead || undefined}
                          aria-label={notificationTitle(item, locale)}
                          aria-pressed={selectedId === item._id}
                          onClick={(event) => {
                            rowTrigger.current = event.currentTarget;
                            setSelectedId(item._id);
                            setWriteError("");
                            setDocument(null);
                          }}
                        >
                          <span
                            className="notification-symbol"
                            aria-hidden="true"
                          >
                            {icon(item.titleKey)}
                          </span>
                          <span className="notification-copy">
                            <span className="notification-row-title">
                              {!item.isRead && (
                                <Circle
                                  size={7}
                                  fill="currentColor"
                                  aria-label={t("notificationUnread")}
                                />
                              )}
                              <strong>{notificationTitle(item, locale)}</strong>
                            </span>
                            <span className="notification-excerpt">
                              {notificationSummary(item, locale)}
                            </span>
                            {isImportant(item.priority) && (
                              <small>{t("notificationImportant")}</small>
                            )}
                          </span>
                          <time title={date(item.timestamp)}>
                            {relativeNotificationTime(item.timestamp, locale)}
                          </time>
                        </button>
                      ))}
                    </section>
                  ))}
              </div>
            )}
            <div className="pagination">
              <span>
                {items.length} {t("notificationLoaded")}
              </span>
              {notifications.hasNextPage && (
                <Button
                  disabled={notifications.isFetching}
                  onClick={() => void notifications.fetchNextPage()}
                >
                  {notifications.isFetchingNextPage
                    ? t("loading")
                    : t("notificationMore")}
                </Button>
              )}
            </div>
          </div>
          {selected && (
            <aside
              className="notification-detail"
              ref={detailRef}
              tabIndex={-1}
              aria-label={notificationTitle(selected, locale)}
              onKeyDown={(event) => {
                if (event.key === "Escape") closeDetails();
              }}
            >
              <div className="notification-detail-scroll">
                <header className="notification-detail-heading">
                  <span className="notification-symbol" aria-hidden="true">
                    {icon(selected.titleKey)}
                  </span>
                  <div>
                    <h2>{notificationTitle(selected, locale)}</h2>
                    <p title={date(selected.timestamp)}>
                      {relativeNotificationTime(selected.timestamp, locale)}{" "}
                      <span
                        className="notification-read-state"
                        data-unread={!selected.isRead || undefined}
                      >
                        {selected.isRead ? (
                          <Check size={14} />
                        ) : (
                          <Circle size={7} fill="currentColor" />
                        )}
                        {t(
                          selected.isRead
                            ? "notificationRead"
                            : "notificationUnread",
                        )}
                      </span>
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("closeDetail")}
                    title={t("closeDetail")}
                    onClick={closeDetails}
                  >
                    <X size={20} />
                  </Button>
                </header>
                <p className="notification-message">
                  {notificationMessage(selected, locale) || t("unavailable")}
                </p>
                {selected.args?.seriesId && (
                  <div className="notification-recurrence">
                    <Info size={18} />
                    <div>
                      <small>
                        {tr(
                          "Documento de la recurrencia",
                          "Recurring document",
                        )}
                      </small>
                      <strong>{selected.args.seriesName || "—"}</strong>
                    </div>
                    {canRead && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          const store = useWorkspace.getState();
                          const draft = store.incomeDrafts.recurringInvoices;
                          if (
                            store.scope !== scope ||
                            draft?.dirty ||
                            draft?.uncertain ||
                            draft?.busy
                          ) {
                            setWriteError(
                              tr(
                                "Termina la edición de la recurrencia antes de abrir otra.",
                                "Finish editing the recurrence before opening another.",
                              ),
                            );
                            return;
                          }
                          store.setIncomeDraft("recurringInvoices", {
                            values: {
                              ...draft?.values,
                              selected: selected.args!.seriesId!,
                              tab: "rule",
                            },
                          });
                          void navigate(destinationPath("recurringInvoices"));
                        }}
                      >
                        {tr("Ver recurrencia", "View recurrence")}
                      </Button>
                    )}
                  </div>
                )}
                <section className="notification-metadata">
                  <h3>{tr("Documento", "Document")}</h3>
                  <dl>
                    {selected.args?.clientName && (
                      <>
                        <dt>{t("client")}</dt>
                        <dd>{selected.args.clientName}</dd>
                      </>
                    )}
                    {notificationAmount(selected, locale) && (
                      <>
                        <dt>{tr("Importe", "Amount")}</dt>
                        <dd>{notificationAmount(selected, locale)}</dd>
                      </>
                    )}
                    {(selected.args?.issueDate || selected.args?.issuedAt) && (
                      <>
                        <dt>{tr("Fecha de emisión", "Issue date")}</dt>
                        <dd>
                          {date(
                            selected.args.issueDate || selected.args.issuedAt,
                          )}
                        </dd>
                      </>
                    )}
                    {selected.args?.status && (
                      <>
                        <dt>{t("status")}</dt>
                        <dd>
                          {selected.args.status === "draft"
                            ? tr("Borrador", "Draft")
                            : selected.args.status === "issued"
                              ? tr("Emitida", "Issued")
                              : selected.args.status}
                        </dd>
                      </>
                    )}
                    {!selected.args && (
                      <>
                        <dt>{t("date")}</dt>
                        <dd>{date(selected.timestamp)}</dd>
                      </>
                    )}
                  </dl>
                </section>
                {selected.args && (
                  <section className="notification-metadata">
                    <h3>{tr("Detalles", "Details")}</h3>
                    <dl>
                      {(selected.args.documentType ||
                        selected.args.invoiceId) && (
                        <>
                          <dt>{tr("Tipo", "Type")}</dt>
                          <dd>
                            {selected.args.documentType === "receipt"
                              ? tr("Recibo", "Receipt")
                              : selected.args.documentType === "presupuesto"
                                ? tr("Presupuesto", "Quotation")
                                : tr("Factura", "Invoice")}
                          </dd>
                        </>
                      )}
                      {selected.args.senderName && (
                        <>
                          <dt>{tr("Creado por", "Created by")}</dt>
                          <dd>{selected.args.senderName}</dd>
                        </>
                      )}
                    </dl>
                  </section>
                )}
                {writeError && <p role="alert">{writeError}</p>}
              </div>
              <footer className="notification-detail-actions">
                <Button
                  variant="secondary"
                  disabled={saving || !!writeError}
                  onClick={() => void markRead()}
                >
                  <MailCheck size={17} />
                  {selected.isRead
                    ? tr("Marcar como no leída", "Mark as unread")
                    : tr("Marcar como leída", "Mark as read")}
                </Button>
                {canRead &&
                  (selected.args?.invoiceId || selected.args?.documentId) &&
                  (!selected.args?.documentType ||
                    ["invoice", "receipt", "presupuesto"].includes(
                      selected.args.documentType,
                    )) && (
                    <Button
                      onClick={() =>
                        setDocument({
                          scope,
                          id: (selected.args!.invoiceId ||
                            selected.args!.documentId)!,
                          kind:
                            selected.args?.documentType === "receipt"
                              ? "receipt"
                              : selected.args?.documentType === "presupuesto"
                                ? "quotation"
                                : "invoice",
                        })
                      }
                    >
                      <ExternalLink size={17} />
                      {selected.args?.status === "draft"
                        ? tr("Ver borrador", "View draft")
                        : tr("Ver documento", "View document")}
                    </Button>
                  )}
              </footer>
            </aside>
          )}
        </div>
      )}
      {canRead && document && document.scope === scope && (
        <DocumentDetail
          kind={document.kind}
          id={document.id}
          ids={[document.id]}
          onSelect={() => {}}
          onClose={() => setDocument(null)}
        />
      )}
    </section>
  );
}
