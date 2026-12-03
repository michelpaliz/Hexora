import { DocumentFinancialSummary } from "./document-review";
import { formatMoney } from "@/features/invoices/summary";
import { invoiceLineAmounts } from "./invoice-draft-totals";
import "@/components/chat/hexora-chat.css";
import "./invoice-ai-layout.css";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Info, Paperclip, Sparkles } from "lucide-react";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import { EditingSurface } from "@/components/surfaces";
import {
  documentPayload,
  documentRoutes,
  type DocumentKind,
  type DocumentForm,
  type EditorState,
} from "./document-contracts";
import {
  invoiceAiBaseline,
  invoiceAiDraftLines,
} from "./invoice-ai-contracts";
import { documentAiLines, documentAiProposal, documentAiPreview } from "./document-lines-ai-contracts";
const emptyChat = { input: "", messages: [] };
export function InvoiceAiChat({
  kind = "invoice",
  onPrepareDraft,
  id,
  form,
  chat = emptyChat,
  setChat,
  change,
  groupId,
  saving,
  onBusyChange,
  onEditLines,
}: {
  kind?: DocumentKind;
  onPrepareDraft?: () => void;
  id?: string;
  form: DocumentForm;
  chat?: EditorState["invoiceChat"];
  setChat: (chat: NonNullable<EditorState["invoiceChat"]>) => void;
  change: (patch: Partial<DocumentForm>) => void;
  groupId: string;
  saving: boolean;
  onBusyChange: (busy: boolean) => void;
  onEditLines: () => void;
}) {
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const documentName = kind === "receipt" ? tr("recibo", "receipt") : kind === "quotation" ? tr("presupuesto", "quotation") : tr("factura", "invoice");
  const needsDraft = kind !== "invoice" && !id;
  const suggestions = kind === "invoice"
    ? [t("invoiceAiSuggestJobs"), t("invoiceAiSuggestDates"), t("invoiceAiSuggestReview")]
    : [t("invoiceAiSuggestJobs"), t("invoiceAiSuggestReview"), tr("Extrae las líneas del archivo adjunto", "Extract line items from the attached file")];
  const number = (value: string) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(
      Number(value),
    );
  const money = (value: unknown) =>
    formatMoney(
      value == null ? null : String(value),
      form.currency || form.source?.currency || "EUR",
      locale,
    );
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [pdf, setPdf] = useState<string>();
  useEffect(
    () => () => {
      request.current?.abort();
      onBusyChange(false);
    },
    [onBusyChange],
  );
  useEffect(
    () => () => {
      if (pdf) URL.revokeObjectURL(pdf);
    },
    [pdf],
  );
  const current = useRef({ form, chat });
  current.current = { form, chat };
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat.messages.length]);
  const send = async () => {
    if (needsDraft || saving || busy || request.current || (!chat.input.trim() && !chat.file))
      return;
    if (!id && (!groupId || !form.clientId)) {
      setChat({
        ...chat,
        error: "invoiceAiClientRequired",
        errorDetail: undefined,
      });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusyChange(true);
    setPdf(undefined);
    const baseline = invoiceAiBaseline(form),
      input = chat.input;
    const body = new FormData();
    if (!id) {
      body.set("groupId", groupId);
      body.set("clientId", form.clientId);
      body.set("currency", form.currency || "EUR");
    }
    body.set("message", input.trim());
    if (chat.file) body.set(kind === "invoice" ? "image" : "file", chat.file, chat.file.name);
    body.set("locale", locale);
    body.set("groupingMode", form.groupingMode || "explicit");
    const proposedForm =
      chat.proposal && chat.proposal.baseline === baseline && !chat.applied
        ? { ...form, lines: chat.proposal.lines, notes: chat.proposal.notes }
        : form;
    body.set(kind === "invoice" ? "draftLines" : "currentLines", JSON.stringify(documentAiLines(proposedForm, kind)));
    body.set("invoiceNote", proposedForm.notes);
    const history = kind === "invoice" ? chat.messages : chat.messages.map(message => ({ role: message.role, text: message.content }));
    body.set("history", JSON.stringify(history));
    setChat({ ...chat, error: undefined, errorDetail: undefined });
    try {
      const data = documentAiProposal(
        await api.request(
          id
            ? `${documentRoutes[kind].api}/${encodeURIComponent(id)}/lines/ai-chat`
            : "/invoices/lines/ai-chat",
          {
            method: "POST",
            body: kind !== "invoice" && !chat.file ? { message: input.trim(), currentLines: documentAiLines(proposedForm, kind), history, locale } : body,
            signal: controller.signal,
          },
        ), proposedForm, kind,
      );
      if (controller.signal.aborted) return;
      const lines = data.lines;
      if (fileRef.current) fileRef.current.value = "";
      setChat({
        ...current.current.chat,
        file: undefined,
        input:
          current.current.chat.input === input
            ? ""
            : current.current.chat.input,
        messages: [
          ...chat.messages,
          { role: "user", content: input },
          { role: "assistant", content: data.reply },
        ],
        proposal: {
          lines,
          notes: data.notes,
          baseline,
        },
        error: undefined,
        errorDetail: undefined,
        applied: false,
      });
    } catch (error) {
      if (!controller.signal.aborted)
        setChat({
          ...current.current.chat,
          errorDetail: error instanceof ApiError ? error.message : undefined,
          error:
            error instanceof Error && error.message === "blocked"
              ? "invoiceAiBlocked"
              : "invoiceAiFailed",
        });
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      onBusyChange(false);
      request.current = null;
    }
  };
  const proposal = chat.proposal;
  const stale = !!proposal && proposal.baseline !== invoiceAiBaseline(form);
  const preview = async () => {
    if (!id || !proposal || saving || busy || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusyChange(true);
    setPreviewing(true);
    try {
      const blob = await api.request<Blob>(
        `${documentRoutes[kind].api}/${encodeURIComponent(id)}/lines/ai-preview`,
        {
          method: "POST",
          signal: controller.signal,
          blob: true,
          body: kind !== "invoice" ? documentAiPreview({ ...form, lines: proposal.lines, notes: proposal.notes }, kind) : {
            draftLines: invoiceAiDraftLines({ ...form, lines: proposal.lines }),
            invoiceNote: proposal.notes,
            locale,
            groupingMode: form.groupingMode || "explicit",
            organizationBlocks: documentPayload(
              {
                ...form,
                lines: proposal.lines,
                notes: proposal.notes,
                linesDirty: true,
                reason: form.reason || "Preview validation",
              },
              "invoice",
              "preview",
            ).blocks,
            discountAmount: Number(form.source?.discountAmount || 0),
            discountPercent: Number(form.source?.discountPercent || 0),
          },
        },
      );
      if (!controller.signal.aborted) setPdf(URL.createObjectURL(blob));
    } catch {
      if (!controller.signal.aborted)
        setChat({ ...current.current.chat, error: "invoiceAiFailed" });
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        setPreviewing(false);
      }
      request.current = null;
      onBusyChange(false);
    }
  };
  return (
    <div className="invoice-ai-workspace" data-proposal={!!proposal}>
      <div className="invoice-ai-conversation">
        <header className="invoice-ai-panel-heading">
          <Sparkles size={18} aria-hidden="true" />
          <h3>{t("invoiceAiIdentity")}</h3>
          <span>
            {tr("Prepara y revisa las líneas", "Prepare and review line items")}
          </span>
        </header>
        {chat.messages.length === 0 && (
          <div className="invoice-ai-welcome">
            <span
              className="invoice-ai-avatar"
              role="img"
              aria-label={t("invoiceAiIdentity")}
            >
              <Sparkles size={22} aria-hidden="true" />
            </span>
            <h3>{tr(`¿Qué quieres incluir en el ${documentName}?`, `What would you like to include in the ${documentName}?`)}</h3>
            <p>{t("invoiceAiWelcomeHint")}</p>
            <div className="invoice-ai-suggestions">
              {suggestions.map((suggestion) => (
                <Button
                  key={suggestion}
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setChat({
                      ...chat,
                      input: chat.input.trim()
                        ? `${chat.input}\n${suggestion}`
                        : suggestion,
                    });
                    inputRef.current?.focus();
                  }}
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div role="log" aria-live="polite" className="invoice-ai-messages">
          {chat.messages.map((message, index) => (
            <div key={index} className={`invoice-ai-message ${message.role}`}>
              <strong>
                {message.role === "assistant" && (
                  <Sparkles size={16} aria-hidden="true" />
                )}
                {t(
                  message.role === "user"
                    ? "invoiceAiYou"
                    : "invoiceAiIdentity",
                )}
              </strong>
              <p>{message.content || (message.role === "user" ? t("invoiceAiAttachment") : "")}</p>
            </div>
          ))}
          <div ref={end} />
        </div>
        {busy && (
          <p role="status">
            {t(previewing ? "invoiceAiPreviewing" : "invoiceAiGenerate")}
          </p>
        )}
        {chat.error && (
          <p role="alert">
            {t(chat.error as "invoiceAiFailed")}
            {chat.errorDetail && <> {chat.errorDetail}</>}
          </p>
        )}
        <EditingSurface className="invoice-ai-composer hexora-chat-composer">
          {needsDraft && <div className="invoice-ai-help" role="status">
            <p>{tr("Guarda primero un borrador para utilizar el chat. No se emitirá el documento.", "Save a draft first to use chat. This will not issue the document.")}</p>
            <Button type="button" disabled={saving || busy || !form.clientId} onClick={onPrepareDraft}>{tr("Preparar borrador", "Prepare draft")}</Button>
          </div>}
          {!id && !form.clientId && (
            <p role="status" className="invoice-ai-help">
              {t("invoiceAiClientRequired")}
            </p>
          )}
          <textarea
            ref={inputRef}
            rows={2}
            aria-label={kind === "invoice" ? t("invoiceAiInput") : tr(`Describe el ${documentName} que quieres crear…`, `Describe the ${documentName} you want to create…`)}
            placeholder={kind !== "invoice" ? tr(`Describe el ${documentName} que quieres crear…`, `Describe the ${documentName} you want to create…`) : t(
              chat.file
                ? "invoiceAiExtractPlaceholder"
                : "invoiceAiPlaceholder",
            )}
            value={chat.input}
            onChange={(e) => setChat({ ...chat, input: e.target.value })}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <input
            ref={fileRef}
            hidden
            disabled={busy}
            aria-label={t("invoiceAiAttachment")}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (
                file &&
                (![
                  "image/png",
                  "image/jpeg",
                  "image/webp",
                  "application/pdf",
                ].includes(file.type) ||
                  file.size > 10 * 1024 * 1024)
              ) {
                setChat({ ...chat, error: "invoiceAiFileInvalid" });
                event.target.value = "";
                return;
              }
              setChat({ ...chat, file, error: undefined });
            }}
          />
          {chat.file && (
            <div className="invoice-ai-file">
              <Paperclip size={16} aria-hidden="true" />
              <span>{chat.file.name}</span>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setChat({ ...chat, file: undefined });
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                {t("docRemove")}
              </Button>
            </div>
          )}
          <div className="invoice-ai-composer-actions">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              aria-label={t("invoiceAiAttachment")}
              title={t("invoiceAiAttachment")}
              onClick={() => fileRef.current?.click()}
            >
              <Paperclip size={18} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              aria-label={t("invoiceAiHelp")}
              title={t("invoiceAiHelp")}
              aria-expanded={showHelp}
              onClick={() => setShowHelp(!showHelp)}
            >
              <Info size={18} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              className="invoice-ai-send"
              aria-label={t("chatSend")}
              title={t("chatSend")}
              disabled={needsDraft ||
                saving ||
                busy ||
                (!id && !form.clientId) ||
                (!chat.input.trim() && !chat.file)
              }
              onClick={() => void send()}
            >
              <ArrowUp size={20} aria-hidden="true" />
            </Button>
          </div>
          {showHelp && (
            <div className="invoice-ai-help">
              <p>{kind === "invoice" ? t("invoiceAiHint") : tr("Revisa la propuesta antes de aplicarla al editor; después guarda el documento.", "Review the proposal before applying it to the editor, then save the document.")}</p>
              <small>
                {t("chatKeyboard")} · {t("invoiceAiAttachmentLimit")}
              </small>
            </div>
          )}
        </EditingSurface>
      </div>
      {proposal && (
        <EditingSurface className="document-section invoice-ai-proposal">
          <header className="invoice-ai-proposal-heading">
            <div>
              <span className="invoice-ai-state">
                {chat.applied
                  ? tr("Aplicada al editor", "Applied to editor")
                  : tr("Revisa antes de aplicar", "Review before applying")}
              </span>
              <h3>
                {t(chat.applied ? "invoiceAiApplied" : "invoiceAiProposal")}
              </h3>
            </div>
            <span className="status-badge">
              {proposal.lines.filter((line) => kind === "receipt" || line.raw.type === "item").length}{" "}
              {proposal.lines.filter(line=>line.raw.type === "item").length === 1 ? tr("partida", "item") : tr("partidas", "items")}
            </span>
          </header>
          <div className="invoice-ai-proposed-lines">
            {proposal.lines.map((line) => {
              const type = String(line.raw.type || "item");
              const concepts = Array.isArray(line.raw.conceptItems)
                ? line.raw.conceptItems.filter(
                    (item) => typeof item === "string" && item.trim(),
                  )
                : [];
              const title = concepts.length
                ? concepts.join(" · ")
                : String(
                    line.raw.title || line.description || line.raw.text || "",
                  );
              const detail =
                line.description.trim() !== title.trim()
                  ? line.description
                  : "";
              const totals = type === "item" && kind !== "receipt" ? invoiceLineAmounts(line) : null;
              return (
                <article
                  key={line.key}
                  className="invoice-ai-proposed-line"
                  data-type={type}
                >
                  <div className="invoice-ai-line-heading">
                    <strong>{title || "—"}</strong>
                    {type === "item" && kind !== "receipt" && <b>{money(totals?.total)}</b>}
                  </div>
                  {detail && <p>{detail}</p>}
                  {!!line.raw.conceptTitle && (
                    <small>{String(line.raw.conceptTitle)}</small>
                  )}
                  {!!line.raw.serviceDate && (
                    <small>{String(line.raw.serviceDate)}</small>
                  )}
                  {type === "item" && (
                    <dl>
                      <div>
                        <dt>{t("docQuantity")}</dt>
                        <dd>{number(line.quantity)}</dd>
                      </div>
                      <div>
                        <dt>{t("docPrice")}</dt>
                        <dd>{money(line.price)}</dd>
                      </div>
                      {kind !== "receipt" && <div>
                        <dt>{t("tax")}</dt>
                        <dd>{number(line.tax)}%</dd>
                      </div>}
                      {Number(line.discount) > 0 && (
                        <div>
                          <dt>{t("docDiscount")}</dt>
                          <dd>{number(line.discount)}%</dd>
                        </div>
                      )}
                    </dl>
                  )}
                  {type === "checklist" && Array.isArray(line.raw.items) && (
                    <ul>
                      {line.raw.items.map((item, index) => (
                        <li key={index}>
                          {item.checked ? "✓" : "○"} {String(item.text || "")}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
          {proposal.notes && (
            <p className="invoice-ai-proposal-note">{proposal.notes}</p>
          )}
          <DocumentFinancialSummary
            form={{ ...form, lines: proposal.lines, notes: proposal.notes }}
            kind={kind}
            dirty
          />
          {!id && (
            <details className="invoice-ai-preview-info">
              <summary>
                <Info size={15} aria-hidden="true" />
                {tr(
                  "PDF disponible al guardar el borrador",
                  "PDF available after saving the draft",
                )}
              </summary>
              <p>{t("invoiceAiUnsavedPreview")}</p>
            </details>
          )}
          {stale && !chat.applied && <p role="status">{t("invoiceAiStale")}</p>}
          <div className="actions">
            {chat.applied && (
              <Button
                type="button"
                disabled={saving || busy}
                onClick={onEditLines}
              >
                {t("invoiceAiEditLines")}
              </Button>
            )}
            {!chat.applied && (
              <Button
                type="button"
                disabled={saving || busy || stale || chat.applied}
                onClick={() => {
                  if (window.confirm(kind === "invoice" ? t("invoiceAiConfirm") : tr("¿Aplicar estas líneas al borrador? El documento no se guardará hasta que confirmes el guardado.", "Apply these lines to the draft? The document is not saved until you confirm saving."))) {
                    change({ lines: proposal.lines, notes: proposal.notes });
                    setChat({ ...chat, applied: true });
                  }
                }}
              >
                {t("invoiceAiApply")}
              </Button>
            )}
            {id && (
              <Button
                type="button"
                variant="secondary"
                disabled={saving || busy || stale}
                onClick={() => void preview()}
              >
                {t("invoiceAiPreview")}
              </Button>
            )}
          </div>
          {pdf && <HexoraPdfViewer url={pdf} />}
        </EditingSurface>
      )}
    </div>
  );
}
