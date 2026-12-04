import { useAutosizeTextarea } from "@/components/chat/use-autosize-textarea";
import { DOCUMENT_AI_TIMEOUT_MS, documentAiErrorKey, reportDocumentAiError } from "./document-ai-errors";
import { confirmMessage } from "@/components/confirmation";
import { InvoiceProposalLines, InvoiceProposalBreakdown } from "./invoice-proposal-preview";
import { useAppendMotion } from "@/components/motion/motion";
import { useVoiceInput } from "@/components/chat/use-voice-input";
import { VoiceInputControl, VoiceInputStatus } from "@/components/chat/voice-input-control";
import { DocumentFinancialSummary } from "./document-review";
import { formatMoney } from "@/features/invoices/summary";
import { invoiceLineAmounts } from "./invoice-draft-totals";
import "@/components/chat/hexora-chat.css";
import "./invoice-ai-layout.css";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Info, Paperclip, Sparkles, FileText, ListChecks, LockKeyhole, LoaderCircle } from "lucide-react";
import { useLocale } from "@/i18n";
import { api } from "@/services/api";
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
import { documentAiHistory, documentAiLines, documentAiProposal, documentAiPreview } from "./document-lines-ai-contracts";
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
  onDiscard,
  onContinue,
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
  onDiscard?: () => void;
  onContinue?: () => void;
}) {
  const { t, locale } = useLocale();
  const messageList = useRef<HTMLDivElement>(null);
  const proposalHeader = useRef<HTMLElement>(null);
  useAppendMotion(messageList, chat.messages.map((_,i) => String(i)), `${groupId}:${kind}:${id ?? "new"}`);
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const documentName = kind === "receipt" ? tr("recibo", "receipt") : kind === "quotation" ? tr("presupuesto", "quotation") : tr("factura", "invoice");
  const needsDraft = kind !== "invoice" && !id;
  const guidance = <div className="invoice-ai-guidance">
    <div><FileText size={18} aria-hidden="true" /><p><strong>{tr("Describe el trabajo", "Describe the work")}</strong><span>{tr("Indica conceptos, cantidades, unidades y precios. Puedes adjuntar una imagen o PDF como referencia.", "Include items, quantities, units and prices. You can attach an image or PDF as a reference.")}</span></p></div>
    <div><ListChecks size={18} aria-hidden="true" /><p><strong>{tr("Revisa antes de guardar", "Review before saving")}</strong><span>{tr("Comprueba conceptos, importes e impuestos. Aplicar una propuesta actualiza el editor; después debes guardar el documento.", "Check descriptions, amounts and taxes. Applying a proposal updates the editor; you must then save the document.")}</span></p></div>
    {kind === "invoice" && <div><LockKeyhole size={18} aria-hidden="true" /><p><strong>{tr("Notas del PDF y del equipo", "PDF and team notes")}</strong><span>{tr("Pide notas para el cliente o junto a las partidas: serán contenido visible en el PDF. La nota interna del equipo se edita en Fechas y no se envía a este chat.", "Request customer notes or notes beside items: these are visible PDF content. Edit the private team note in Dates; it is not sent to this chat.")}</span></p></div>}
  </div>;
  const suggestions = kind === "invoice" ? [
    { label: tr("Servicios y materiales", "Services and materials"), prompt: tr("Añade 2 horas de mantenimiento del jardín a 35 €/hora y 3 sacos de abono a 12 €/unidad, con IVA del 21 %. Son datos de ejemplo; prepara una propuesta para revisar.", "Add 2 hours of garden maintenance at €35/hour and 3 bags of fertiliser at €12 each, with 21% VAT. These are sample values; prepare a proposal for review.") },
    { label: tr("Agrupar por fechas", "Group by date"), prompt: tr("Organiza dos grupos independientes: 3 de diciembre de 2026, poda, 2 horas a 35 €; 5 de diciembre de 2026, limpieza, 3 horas a 25 €. IVA del 21 %. Usa estos datos de ejemplo para una propuesta.", "Organise two independent groups: 3 December 2026, pruning, 2 hours at €35; 5 December 2026, cleaning, 3 hours at €25. VAT 21%. Use these sample values for a proposal.") },
    { label: tr("Nota en el PDF", "PDF note"), prompt: tr("Conserva las partidas actuales y añade esta nota visible para el cliente: Trabajos realizados según lo acordado. Muéstrame la propuesta antes de aplicar cambios.", "Keep the current items and add this customer-visible note: Work completed as agreed. Show the proposal before applying changes.") },
  ] : kind === "receipt" ? [
    { label: tr("Servicio sencillo", "Simple service"), prompt: tr("Prepara un recibo de ejemplo con 1 servicio de limpieza de piscina a 60 €. Muéstrame las líneas para revisarlas.", "Prepare a sample receipt with 1 pool cleaning service at €60. Show the lines for review.") },
    { label: tr("Varias partidas", "Multiple items"), prompt: tr("Añade 2 horas de mantenimiento a 30 €/hora y 1 material de reparación a 15 €. Son importes de ejemplo para revisar.", "Add 2 hours of maintenance at €30/hour and 1 repair material at €15. These are sample amounts for review.") },
  ] : [
    { label: tr("Presupuestar un trabajo", "Estimate a job"), prompt: tr("Prepara un presupuesto de ejemplo: 4 horas de poda a 35 €/hora y retirada de residuos, 1 servicio a 45 €, con IVA del 21 %. Muéstrame la propuesta.", "Prepare a sample quotation: 4 hours of pruning at €35/hour and waste removal, 1 service at €45, with 21% VAT. Show the proposal.") },
    { label: tr("Revisar cantidades", "Revise quantities"), prompt: tr("Conserva los conceptos actuales y cambia la cantidad de la primera partida a 3. Muéstrame cómo queda el presupuesto antes de aplicar cambios.", "Keep the current descriptions and change the first item's quantity to 3. Show the quotation before applying changes.") },
  ];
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
  const [retrying, setRetrying] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const voice = useVoiceInput(chat.input, input => setChat({ ...current.current.chat, input }), saving || busy || needsDraft, 2000, `${kind}:${id || "new"}`);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useAutosizeTextarea(inputRef, chat.input);
  const fileRef = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [pdf, setPdf] = useState<string>();
  const formBaseline = invoiceAiBaseline(form);
  useEffect(() => { setPdf(undefined); }, [formBaseline]);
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
  const send = async (retry = false) => {
    if (needsDraft || voice.recording || saving || busy || request.current || (!chat.input.trim() && !chat.file))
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
    setRetrying(retry);
    onBusyChange(true);
    setPdf(undefined);
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, DOCUMENT_AI_TIMEOUT_MS);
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
    const history = documentAiHistory(chat.messages);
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
        proposal: lines.length ? {
          lines,
          notes: data.notes,
          baseline,
        } : current.current.chat.proposal,
        error: undefined,
        errorDetail: undefined,
        applied: lines.length ? false : current.current.chat.applied,
      });
    } catch (error) {
      if (!controller.signal.aborted || timedOut) {
        reportDocumentAiError(error, {kind, operation: "generate", timedOut});
        setChat({ ...current.current.chat, errorDetail: undefined, error: documentAiErrorKey(error, timedOut) });
      }
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        setBusy(false);
        setRetrying(false);
        onBusyChange(false);
        request.current = null;
      }
    }
  };
  const proposal = chat.proposal;
  const stale = !!proposal && proposal.baseline !== invoiceAiBaseline(form);
  const applyProposal = async (edit = false) => {
    if (!proposal || saving || busy || stale || chat.applied) return;
    const replacesContent = kind !== "invoice" || documentAiLines(form, kind).length > 0 || (!!form.notes.trim() && proposal.notes !== form.notes);
    if (replacesContent && !(await confirmMessage(kind === "invoice" ? t("invoiceAiConfirm") : tr("¿Aplicar estas líneas al editor? Después debes guardar el documento.", "Apply these lines to the editor? You must then save the document."), "apply"))) return;
    if (current.current.form !== form || current.current.chat.proposal !== proposal) return;
    const next = { ...form, lines: proposal.lines, notes: proposal.notes };
    change({ lines: proposal.lines, notes: proposal.notes });
    setChat({ ...chat, applied: true, proposal: { ...proposal, baseline: invoiceAiBaseline(next) } });
    if (edit) onEditLines();
    else onContinue?.();
  };
  const preview = async () => {
    if (!id || !proposal || stale || saving || busy || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusyChange(true);
    setPreviewing(true);
    setChat({ ...current.current.chat, error: undefined, errorDetail: undefined });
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
      if (!controller.signal.aborted && invoiceAiBaseline(current.current.form) === formBaseline) {
        setPdf(URL.createObjectURL(blob));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        reportDocumentAiError(error, {kind, operation: "preview"});
        setChat({ ...current.current.chat, error: "invoiceAiPreviewFailed", errorDetail: undefined });
      }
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
    <div className="invoice-ai-workspace" data-kind={kind} data-proposal={!!proposal} data-state={busy && !previewing ? retrying ? "retrying" : "generating" : chat.error ? "error" : proposal || chat.messages.length ? "successful" : "idle"}>
      <div className="invoice-ai-conversation">
        <header className="invoice-ai-panel-heading">
          <Sparkles size={18} aria-hidden="true" />
          <h3>{t("invoiceAiIdentity")}</h3>
          <span>
            {tr("Prepara y revisa las líneas", "Prepare and review line items")}
          </span>
          {kind === "invoice" && proposal && <Button type="button" variant="ghost" className="invoice-mobile-review" onClick={() => proposalHeader.current?.scrollIntoView({block:"start"})}>{tr("Revisar propuesta", "Review proposal")} · {proposal.lines.filter(line => line.raw.type === "item").length}</Button>}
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
            <h3>{tr(`Prepara tu ${documentName} con IA`, `Prepare your ${documentName} with AI`)}</h3>
            <p>{t("invoiceAiWelcomeHint")}</p>
            <p className="invoice-ai-example-hint">{tr("Ejemplos editables: elige uno y adapta los datos antes de enviarlo.", "Editable examples: choose one and adjust the details before sending.")}</p>
            <div className="invoice-ai-suggestions">
              {suggestions.map((suggestion) => (
                <Button
                  key={suggestion.label}
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setChat({
                      ...chat,
                      input: chat.input.trim()
                        ? `${chat.input}\n${suggestion.prompt}`
                        : suggestion.prompt,
                    });
                    inputRef.current?.focus();
                  }}
                >
                  {suggestion.label}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div ref={messageList} role="log" aria-live="polite" className="invoice-ai-messages">
          {chat.messages.map((message, index) => (
            <div key={index} data-motion-message={String(index)} className={`invoice-ai-message ${message.role}`}>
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
          <p role="status" className="invoice-ai-progress">
            <LoaderCircle size={16} aria-hidden="true" />
            {t(previewing ? "invoiceAiPreviewing" : retrying ? "invoiceAiRetrying" : "invoiceAiGenerate")}
          </p>
        )}
        {chat.error && (
          <div className="invoice-ai-error">
            <p role="alert">{t(chat.error as "invoiceAiFailed")}</p>
            <Button type="button" variant="secondary" disabled={saving || busy || needsDraft || (chat.error !== "invoiceAiPreviewFailed" && !chat.input.trim() && !chat.file)} onClick={() => chat.error === "invoiceAiPreviewFailed" ? void preview() : void send(true)}>{t("retry")}</Button>
            <Button type="button" variant="ghost" disabled={saving || busy} onClick={onEditLines}>{tr("Crear líneas manualmente", "Create lines manually")}</Button>
          </div>
        )}
        <EditingSurface className="invoice-ai-composer hexora-chat-composer">
          {needsDraft && <div id="document-ai-draft-required" className="invoice-ai-help" role="status">
            <p>{tr("Guarda primero un borrador para utilizar el chat. No se emitirá el documento.", "Save a draft first to use chat. This will not issue the document.")}</p>
            <Button type="button" disabled={saving || busy || !form.clientId} onClick={onPrepareDraft}>{tr("Preparar borrador", "Prepare draft")}</Button>
          </div>}
          {!id && !form.clientId && (
            <p role="status" className="invoice-ai-help">
              {t("invoiceAiClientRequired")}
            </p>
          )}
          <span className="invoice-ai-attachment-hint">{tr("Imagen o PDF · máx. 10 MB", "Image or PDF · max. 10 MB")}</span>
          <textarea
            ref={inputRef}
            maxLength={2000}
            aria-describedby={needsDraft ? "document-ai-draft-required" : undefined}
            rows={2}
            aria-label={kind === "invoice" ? t("invoiceAiInput") : tr(`Describe el ${documentName} que quieres crear…`, `Describe the ${documentName} you want to create…`)}
            placeholder={kind !== "invoice" ? tr(`Describe el ${documentName} que quieres crear…`, `Describe the ${documentName} you want to create…`) : t(
              chat.file
                ? "invoiceAiExtractPlaceholder"
                : "invoiceAiPlaceholder",
            )}
            value={chat.input}
            onChange={(e) => voice.edit(e.target.value)}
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
          <VoiceInputStatus voice={voice}/>
          <div className="invoice-ai-composer-actions">
            <VoiceInputControl voice={voice} disabled={saving || busy || needsDraft}/>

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
              disabled={needsDraft || voice.recording ||
                saving ||
                busy ||
                (!id && !form.clientId) ||
                (!chat.input.trim() && !chat.file)
              }
              onClick={() => void send()}
            >
              {busy ? <LoaderCircle size={20} aria-hidden="true" /> : <ArrowUp size={20} aria-hidden="true" />}
            </Button>
          </div>
          {showHelp && (
            <div className="invoice-ai-help">
              {guidance}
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
          <header ref={proposalHeader} className="invoice-ai-proposal-heading">
            <div>
              <span className="invoice-ai-state" role="status">
                {busy && !previewing ? tr("Generando propuesta…", "Generating proposal…") : chat.applied
                  ? tr("Aplicada al editor", "Applied to editor")
                  : tr("Pendiente de revisión", "Pending review")}
              </span>
              <h3>
                {kind === "invoice" ? tr("Propuesta de factura", "Invoice proposal") : t(chat.applied ? "invoiceAiApplied" : "invoiceAiProposal")}
              </h3>
            </div>
            <span className="status-badge">
              {proposal.lines.filter((line) => kind === "receipt" || line.raw.type === "item").length}{" "}
              {proposal.lines.filter(line=>line.raw.type === "item").length === 1 ? tr("partida", "item") : tr("partidas", "items")}
            </span>
          </header>
          <div className="invoice-ai-proposal-body" tabIndex={0} role="region" aria-label={tr("Revisar propuesta", "Review proposal")}>
          {kind === "invoice" ? <InvoiceProposalLines lines={proposal.lines} money={money} number={number} /> : <div className="invoice-ai-proposed-lines">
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
          }
          {proposal.notes && (
            <div className="invoice-ai-proposal-note"><strong>{tr("Nota para el cliente · visible en el PDF", "Customer note · visible in PDF")}</strong><p>{proposal.notes}</p></div>
          )}
          {kind !== "invoice" && <DocumentFinancialSummary
            form={{ ...form, lines: proposal.lines, notes: proposal.notes }}
            kind={kind}
            dirty
          />}
          {kind === "invoice" && <InvoiceProposalBreakdown form={{ ...form, lines: proposal.lines }} />}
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
          {stale && <p role="status">{t("invoiceAiStale")}</p>}
          {chat.applied && !stale && <p role="status">{tr("Propuesta aplicada. Puedes editar los conceptos o pulsar Continuar para revisar y guardar.", "Proposal applied. Edit the items or select Continue to review and save.")}</p>}
          {pdf && <HexoraPdfViewer url={pdf} />}
          </div>
          <div className="actions invoice-ai-proposal-actions" data-toast-avoid>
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
                onClick={() => applyProposal()}
              >
                {onContinue ? tr("Aplicar y continuar", "Apply and continue") : t("invoiceAiApply")}
              </Button>
            )}
            {!chat.applied && <Button type="button" variant="secondary" disabled={saving || busy || stale} onClick={() => applyProposal(true)}>{tr("Aplicar y editar", "Apply and edit")}</Button>}
            {kind === "invoice" && !chat.applied && <Button type="button" variant="ghost" disabled={saving || busy} onClick={onDiscard}>{tr("Descartar propuesta", "Discard proposal")}</Button>}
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
        </EditingSurface>
      )}
    </div>
  );
}
