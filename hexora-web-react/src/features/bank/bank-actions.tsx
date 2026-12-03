import { confirmMessage } from "@/components/confirmation";
import { linkBankInvoices } from "./invoice-link-contracts";
import { RowActionTrigger } from "@/components/row-actions";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Link,
  Eye,
  StickyNote,
  Ban,
  MessagesSquare,
  Info,
  X,
} from "lucide-react";
import { z } from "zod";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { DocumentDetail } from "@/features/income/document-detail";
import { BankMatches } from "./bank-matches";
import { BankLinkStatus } from "./link-status";
import {
  expenseSchema,
  parseExpenses,
  expenseParams,
} from "@/features/expenses/contracts";
import { messageSchema } from "@/features/chat/contracts";
import {
  linkedIds,
  maskBankAccounts,
  parseBankChats,
  parseLinkInvoices,
  type BankEntry,
} from "./contracts";

export function BankActions({
  row,
  groupId,
  scope,
  onDetails,
}: {
  row: BankEntry;
  groupId: string;
  scope: string;
  onDetails: () => void;
}) {
  const { locale, t } = useLocale();
  const es = locale.startsWith("es");
  const text = (en: string, sp: string) => (es ? sp : en);
  const key = `bank:${row._id}`;
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const values = draft?.values ?? {};
  const patch = (v: Record<string, string>, dirty = true) =>
    useWorkspace.getState().setIncomeDraft(key, {
      values: { ...useWorkspace.getState().incomeDrafts[key]?.values, ...v },
      dirty,
    });
  const action = values.action || "";
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const lock = useRef(false);
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [docId, setDocId] = useState("");
  const [manualLink, setManualLink] = useState(false);
  const [linkTab, setLinkTab] = useState("link");
  const negative = (row.amount ?? 0) < 0;
  const entryDate = row.valueDate || row.date;
  const ids = linkedIds(row);
  const chosen: string[] = values.ids
    ? (JSON.parse(values.ids) as string[])
    : ids;
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (action && !dialog.current?.open) dialog.current?.showModal();
    if (!action) dialog.current?.close();
  }, [action]);
  const close = async () => {
    if (draft?.busy) return;
    if ((draft?.dirty || draft?.uncertain) && !(await confirmMessage(t("docLeave"), "discard")))
      return;
    patch(
      { action: "", note: "", reason: "", ids: "", message: "", chat: "" },
      false,
    );
    useWorkspace
      .getState()
      .setIncomeDraft(key, { message: undefined, uncertain: false });
    opener.current?.focus();
  };
  const begin = (next: string) => {
    setManualLink(false);
    setLinkTab("link");
    patch(
      {
        action: next,
        note: row.notes || "",
        reason: values.localReason || "",
        ids: JSON.stringify(ids),
        message: "",
        chat: "",
      },
      false,
    );
    setDocId(ids[0] || "");
    useWorkspace
      .getState()
      .setIncomeDraft(key, { message: undefined, uncertain: false });
  };
  const documents = useQuery({
    queryKey: ["business", scope, "bankLinkDocuments", negative, query, page],
    enabled: action === "link" && manualLink,
    retry: false,
    queryFn: async ({ signal }) => {
      if (negative) {
        const result = parseExpenses(
          await api.request(
            `/expenses?${expenseParams(groupId, { search: query, from: "", to: "", page })}`,
            { signal },
          ),
          groupId,
          page,
        );
        return {
          items: result.expenses.map((d) => ({
            id: d.id,
            label: `${d.invoiceNumber || "—"} · ${d.vendorName} · ${d.total ?? "—"} ${d.currency || ""}`,
            linked: !!d.statementEntryId,
          })),
          more: page < result.totalPages,
        };
      }
      const result = parseLinkInvoices(
        await api.request(
          `/invoices/search/manual-link?${new URLSearchParams({ groupId, q: query, status: "issued", limit: "100" })}`,
          { signal },
        ),
        groupId,
      );
      return {
        items: result.map((d) => ({
          id: d.id,
          label: `${d.invoiceNumber} · ${d.clientName} · ${d.total} ${d.currency}`,
          linked: d.isLinked,
        })),
        more: false,
      };
    },
  });
  const chats = useQuery({
    queryKey: ["business", scope, "bankShareChats"],
    enabled: action === "share",
    retry: false,
    queryFn: async ({ signal }) =>
      parseBankChats(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/chat/conversations`,
          { signal },
        ),
      ),
  });
  const expense = useQuery({
    queryKey: ["business", scope, "bankLinkedExpense", docId],
    enabled: action === "view" && negative && !!docId,
    retry: false,
    queryFn: async ({ signal }) => {
      const doc = expenseSchema.parse(
        await api.request(
          `/expenses/${encodeURIComponent(docId)}?groupId=${encodeURIComponent(groupId)}`,
          { signal },
        ),
      );
      if (doc.groupId !== groupId || doc.id !== docId)
        throw new Error("Document scope mismatch");
      return doc;
    },
  });
  async function save(suggestedIds?: string[]) {
    if (
      useWorkspace.getState().scope !== scope ||
      lock.current ||
      draft?.busy ||
      draft?.uncertain
    )
      return;
    if (action === "link" && !suggestedIds && !documents.isSuccess) return;
    const linkIds = suggestedIds ?? chosen;
    if (action === "mark") {
      patch({ localReason: values.reason?.trim() || "", action: "" }, false);
      opener.current?.focus();
      return;
    }
    if (
      action === "link" &&
      !(await confirmMessage(text(
          "Save these links? This replaces the transaction’s document links and updates payment reconciliation.",
          "¿Guardar estos vínculos? Sustituye los documentos vinculados al movimiento y actualiza la conciliación de pagos.",
        ), "save"))
    )
      return;
    if (action === "share" && !chats.data?.some((c) => c.id === values.chat))
      return;
    lock.current = true;
    useWorkspace
      .getState()
      .setIncomeDraft(key, { busy: true, message: undefined });
    try {
      const base = `/statements/entries/${encodeURIComponent(row._id)}`;
      if (action === "note") {
        const result = z
          .object({
            ok: z.literal(true),
            entryId: z.string(),
            notes: z.string().nullable(),
          })
          .parse(
            await api.request(
              `${base}/notes?groupId=${encodeURIComponent(groupId)}`,
              { method: "PATCH", body: { notes: values.note?.trim() || null } },
            ),
          );
        if (result.entryId !== row._id) throw new Error("Entry scope mismatch");
      } else if (action === "link") {
        if (!negative) await linkBankInvoices(groupId, row._id, linkIds);
        else {
          const result = z.object({ ok: z.literal(true), entryId: z.string() }).parse(
            await api.request("/expenses/link", { method: "POST", body: { groupId, entryId: row._id, expenseIds: linkIds } }),
          );
          if (result.entryId !== row._id) throw new Error("Entry scope mismatch");
        }
      } else if (action === "share") {
        const result = messageSchema.parse(
          await api.request(
            `/groups/${encodeURIComponent(groupId)}/chat/conversations/${encodeURIComponent(values.chat)}/messages/bank-transaction`,
            {
              method: "POST",
              body: {
                entryId: row._id,
                body: maskBankAccounts(values.message || ""),
              },
            },
          ),
        );
        if (result.conversationId !== values.chat)
          throw new Error("Conversation scope mismatch");
      }
      if (useWorkspace.getState().scope !== scope) return;
      patch(
        {
          action: "",
          note: "",
          ids: "",
          message: "",
          chat: "",
          ...(action === "link" ? { localReason: "" } : {}),
        },
        false,
      );
      useWorkspace.getState().setIncomeDraft(key, {
        message: text("Saved.", "Guardado."),
        uncertain: false,
      });
      void cache.invalidateQueries({ queryKey: ["business", scope] });
      opener.current?.focus();
    } catch (error) {
      if (useWorkspace.getState().scope !== scope) return;
      const uncertain = !(
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      );
      useWorkspace.getState().setIncomeDraft(key, {
        uncertain,
        message: uncertain
          ? text(
              "The result could not be confirmed. Refresh the transaction or check the chat before trying again.",
              "No se pudo confirmar el resultado. Actualiza el movimiento o revisa el chat antes de volver a intentarlo.",
            )
          : text(
              "Could not save. Your input is retained. Check your permissions and try again.",
              "No se pudo guardar. Conservamos el texto. Revisa tus permisos y vuelve a intentarlo.",
            ),
      });
    } finally {
      lock.current = false;
      if (useWorkspace.getState().scope === scope)
        useWorkspace.getState().setIncomeDraft(key, { busy: false });
    }
  }
  const titles = {
    menu: text("Transaction actions", "Acciones del movimiento"),
    link: text("Link", "Vincular"),
    view: text(
      negative ? "View linked expense" : "View linked invoice",
      negative ? "Ver gasto vinculado" : "Ver factura vinculada",
    ),
    note: text("Add note", "Añadir nota"),
    mark: text("Mark not applicable", "Marcar no procede"),
    share: text("Share in chat", "Compartir en chat"),
  };
  return (
    <>
      <RowActionTrigger
        ref={opener}
        disabled={draft?.busy || draft?.uncertain}
        aria-label={`${titles.menu}: ${row.description || row._id}`}
        onClick={() => begin("menu")}
      />
      {!action && draft?.message && (
        <span role="status" className="bank-action-status">
          {draft.message}
        </span>
      )}
      <dialog
        ref={dialog}
        className={`bank-action-dialog ${action === "menu" ? "bank-action-menu" : ""} ${action === "link" ? "bank-link-panel" : ""}`}
        aria-label={titles[action as keyof typeof titles] || titles.menu}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            void close();
          }
        }}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="bank-action-heading">
          <h2>
            {action === "link"
              ? row.description || titles.link
              : titles[action as keyof typeof titles] || titles.menu}
          </h2>
          {action === "link" && <BankLinkStatus row={row} />}
          <Button
            variant="ghost"
            size={action === "link" ? "icon" : "default"}
            aria-label={t("closeDetail")}
            title={t("closeDetail")}
            disabled={draft?.busy}
            onClick={close}
          >
            {action === "link" ? <X size={20} /> : t("closeDetail")}
          </Button>
        </div>
        {action === "link" ? (
          <p className="bank-link-subtitle">
            {new Intl.NumberFormat(locale, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }).format(row.amount ?? 0)}{" "}
            ·{" "}
            {entryDate && Number.isFinite(Date.parse(entryDate))
              ? new Intl.DateTimeFormat(locale).format(new Date(entryDate))
              : "—"}
          </p>
        ) : (
          <p>
            {action === "share"
              ? maskBankAccounts(row.description || "")
              : row.description}{" "}
            · {row.amount}
          </p>
        )}
        {action === "link" && (
          <div
            className="section-tabs"
            role="tablist"
            aria-label={text("Transaction", "Movimiento")}
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? "details"
                  : event.key === "End"
                    ? "link"
                    : linkTab === "link"
                      ? "details"
                      : "link";
              setLinkTab(next);
              event.currentTarget
                .querySelectorAll<HTMLButtonElement>('[role="tab"]')
                [next === "details" ? 0 : 1]?.focus();
            }}
          >
            <button
              role="tab"
              aria-selected={linkTab === "details"}
              tabIndex={linkTab === "details" ? 0 : -1}
              onClick={() => setLinkTab("details")}
            >
              {text("Details", "Detalles")}
            </button>
            <button
              role="tab"
              aria-selected={linkTab === "link"}
              tabIndex={linkTab === "link" ? 0 : -1}
              onClick={() => setLinkTab("link")}
            >
              {titles.link}
            </button>
          </div>
        )}
        {action === "link" && linkTab === "details" && (
          <dl className="bank-link-details">
            <dt>{text("Description", "Descripción")}</dt>
            <dd>{row.details || row.description || "—"}</dd>
            <dt>{t("bankNotes")}</dt>
            <dd>{row.notes || "—"}</dd>
            <dt>{text("Counterparty", "Contraparte")}</dt>
            <dd>
              {row.counterpartyName ||
                row.clientName ||
                row.providerName ||
                "—"}
            </dd>
          </dl>
        )}
        {action === "link" && (
          <div
            hidden={linkTab !== "link" || manualLink}
            className="bank-link-content"
          >
            <BankMatches
              row={row}
              groupId={groupId}
              scope={scope}
              disabled={!!(draft?.busy || draft?.uncertain)}
              onManual={() => setManualLink(true)}
              onLink={(ids) => void save(ids)}
            />
          </div>
        )}
        {action === "menu" ? (
          <div className="bank-action-options">
            {(
              [
                ["link", Link],
                ["view", Eye],
                ["note", StickyNote],
                ["mark", Ban],
                ["share", MessagesSquare],
              ] as const
            ).map(([name, Icon]) => (
              <Button
                key={name}
                variant="ghost"
                disabled={name === "view" && !ids.length}
                onClick={() => begin(name)}
              >
                <Icon size={18} />
                {titles[name]}
              </Button>
            ))}
            <Button
              variant="ghost"
              onClick={() => {
                patch({ action: "" }, false);
                onDetails();
              }}
            >
              <Info size={18} />
              {t("bankDetail")}
            </Button>
          </div>
        ) : (
          <div
            className={action === "link" ? "bank-manual-content" : undefined}
            hidden={action === "link" && (!manualLink || linkTab !== "link")}
          >
            <fieldset disabled={draft?.busy || draft?.uncertain}>
              {action === "note" && (
                <label>
                  {t("bankNotes")}
                  <textarea
                    aria-label={t("bankNotes")}
                    maxLength={1000}
                    value={values.note || ""}
                    onChange={(e) => patch({ note: e.target.value })}
                  />
                  <small>{(values.note || "").length}/1000</small>
                </label>
              )}
              {action === "mark" && (
                <>
                  <p>
                    {text(
                      "Local marker for this session only. It does not change bank records.",
                      "Marca local solo para esta sesión. No modifica los datos bancarios.",
                    )}
                  </p>
                  <label>
                    {text("Reason", "Motivo")}
                    <textarea
                      maxLength={1000}
                      value={values.reason || ""}
                      onChange={(e) => patch({ reason: e.target.value })}
                    />
                  </label>
                  <p>
                    {text(
                      "Leave the reason empty to remove the marker.",
                      "Deja el motivo vacío para quitar la marca.",
                    )}
                  </p>
                </>
              )}
              {action === "link" && (
                <>
                  <Button variant="ghost" onClick={() => setManualLink(false)}>
                    {text(
                      "Back to suggested matches",
                      "Volver a coincidencias sugeridas",
                    )}
                  </Button>
                  <p>
                    {text(
                      "Select documents to replace the current links. Clear all selections to unlink. Already linked documents may affect another reconciliation.",
                      "Selecciona los documentos para sustituir los vínculos actuales. Desmarca todos para desvincular. Los documentos ya vinculados pueden afectar a otra conciliación.",
                    )}
                  </p>
                  <label>
                    {text("Search documents", "Buscar documentos")}
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                  <p>
                    {text("Selected", "Seleccionados")}: {chosen.length}
                  </p>
                  <Button variant="ghost" onClick={() => patch({ ids: "[]" })}>
                    {t("clear")}
                  </Button>
                  {chosen
                    .filter(
                      (id) => !documents.data?.items.some((d) => d.id === id),
                    )
                    .map((id) => (
                      <label key={id}>
                        <input
                          type="checkbox"
                          checked
                          onChange={() =>
                            patch({
                              ids: JSON.stringify(
                                chosen.filter((x) => x !== id),
                              ),
                            })
                          }
                        />
                        {text("Linked document", "Documento vinculado")}: {id}
                      </label>
                    ))}
                  {documents.isPending ? (
                    <p>{t("loading")}</p>
                  ) : documents.isError ? (
                    <p role="alert">
                      {t("error")}
                      <Button onClick={() => void documents.refetch()}>
                        {t("retry")}
                      </Button>
                    </p>
                  ) : (
                    <div className="bank-document-choices">
                      {!documents.data.items.length && (
                        <p>
                          {text(
                            "No documents found.",
                            "No se encontraron documentos.",
                          )}
                        </p>
                      )}
                      {documents.data.items.map((d) => (
                        <label key={d.id}>
                          <input
                            type="checkbox"
                            checked={chosen.includes(d.id)}
                            onChange={(e) =>
                              patch({
                                ids: JSON.stringify(
                                  e.target.checked
                                    ? [...chosen, d.id]
                                    : chosen.filter((id) => id !== d.id),
                                ),
                              })
                            }
                          />
                          {d.label}
                          {d.linked &&
                            ` · ${text("Already linked", "Ya vinculado")}`}
                        </label>
                      ))}
                    </div>
                  )}
                  {negative ? (
                    <div>
                      <Button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                      >
                        {t("previous")}
                      </Button>
                      <Button
                        disabled={!documents.data?.more}
                        onClick={() => setPage(page + 1)}
                      >
                        {t("next")}
                      </Button>
                    </div>
                  ) : (
                    <small>
                      {text(
                        "Up to 100 issued invoices. Search to narrow the results.",
                        "Hasta 100 facturas emitidas. Busca para acotar los resultados.",
                      )}
                    </small>
                  )}
                </>
              )}
              {action === "share" && (
                <>
                  <p>
                    {text(
                      "Choose an authorized finance conversation. Sending shares this transaction with its participants.",
                      "Elige una conversación financiera autorizada. Al enviar compartes este movimiento con sus participantes.",
                    )}
                  </p>
                  {chats.isPending ? (
                    <p>{t("loading")}</p>
                  ) : chats.isError ? (
                    <p role="alert">
                      {t("error")}
                      <Button onClick={() => void chats.refetch()}>
                        {t("retry")}
                      </Button>
                    </p>
                  ) : !chats.data.length ? (
                    <p>
                      {text(
                        "No eligible conversations.",
                        "No hay conversaciones autorizadas.",
                      )}
                    </p>
                  ) : (
                    <label>
                      {text("Conversation", "Conversación")}
                      <select
                        value={values.chat || ""}
                        onChange={(e) => patch({ chat: e.target.value })}
                      >
                        <option value="">
                          {text("Choose…", "Seleccionar…")}
                        </option>
                        {chats.data.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    {text("Message", "Mensaje")}
                    <textarea
                      maxLength={2000}
                      value={values.message || ""}
                      onChange={(e) => patch({ message: e.target.value })}
                    />
                  </label>
                </>
              )}
            </fieldset>
            {action === "view" && (
              <>
                <label>
                  {text("Linked document", "Documento vinculado")}
                  <select
                    value={docId || ids[0]}
                    onChange={(e) => setDocId(e.target.value)}
                  >
                    {ids.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  </select>
                </label>
                {negative ? (
                  expense.isPending ? (
                    <p>{t("loading")}</p>
                  ) : expense.isError ? (
                    <p role="alert">
                      {t("error")}
                      <Button onClick={() => void expense.refetch()}>
                        {t("retry")}
                      </Button>
                    </p>
                  ) : (
                    <dl>
                      <dt>{t("provider")}</dt>
                      <dd>{expense.data.vendorName}</dd>
                      <dt>{t("number")}</dt>
                      <dd>{expense.data.invoiceNumber || "—"}</dd>
                      <dt>{t("total")}</dt>
                      <dd>
                        {expense.data.total} {expense.data.currency}
                      </dd>
                      <dt>{t("date")}</dt>
                      <dd>{expense.data.issueDate || "—"}</dd>
                      <dt>{t("bankNotes")}</dt>
                      <dd>{expense.data.notes || "—"}</dd>
                    </dl>
                  )
                ) : (
                  <DocumentDetail
                    kind="invoice"
                    id={docId || ids[0]}
                    ids={ids}
                    onSelect={setDocId}
                    onClose={close}
                  />
                )}
              </>
            )}
            {draft?.message && <p role="alert">{draft.message}</p>}
            {action !== "view" && (
              <Button
                disabled={
                  draft?.busy ||
                  draft?.uncertain ||
                  (action === "share" &&
                    (!values.chat ||
                      !chats.data?.some((c) => c.id === values.chat))) ||
                  (action === "link" && !documents.isSuccess)
                }
                onClick={() => void save()}
              >
                {draft?.busy
                  ? t("docSaving")
                  : action === "share"
                    ? text("Send transaction", "Enviar movimiento")
                    : text("Save", "Guardar")}
              </Button>
            )}
          </div>
        )}
        {action === "link" && !manualLink && draft?.message && (
          <p role="alert">{draft.message}</p>
        )}
      </dialog>
    </>
  );
}
