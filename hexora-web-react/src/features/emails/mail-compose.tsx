import { confirmMessage } from "@/components/confirmation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, FileText, Info, Loader2, Paperclip, PenLine, Send } from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { RecipientInput } from "@/components/recipient-input";
import { AttachmentList, type AttachmentItem } from "@/components/attachment-list";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { useWorkspace } from "@/stores/workspace";
import { sendOutcome, parseSendingInvoices, inProgress } from "@/features/income/sending-contracts";
import { ApiError } from "@/services/api";
import { ComposeInvoices, useComposeInvoices } from "./compose-invoices";
import {
  messageSchema,
  outgoingAttachmentSchema,
  recipients,
  stationeryListSchema,
  storageUploadUrl,
} from "./contracts";
import { useMailDraft } from "./use-mail";
import { MailHtml } from "./mail-html";

export function MailCompose() {
  const m = useMailDraft("compose"),
    { values: v, text, t } = m;
  const [validation, setValidation] = useState("");
  const [preview, setPreview] = useState(false);
  const [showCopies, setShowCopies] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLElement>(null);
  // When the on-screen keyboard shrinks the visual viewport, keep the focused
  // field (recipient, subject or message) visible below the sticky header.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const reveal = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && root.current?.contains(active) && active.matches("input, textarea"))
        active.scrollIntoView({ block: "nearest" });
    };
    viewport.addEventListener("resize", reveal);
    return () => viewport.removeEventListener("resize", reveal);
  }, []);
  const mode = v.mode || "new";
  const documents = useComposeInvoices(m, mode === "new");
  const attachments = z
    .array(outgoingAttachmentSchema)
    .parse(JSON.parse(v.attachments || "[]"));
  const originalAttachments = messageSchema.parse({
    id: "draft",
    attachments: JSON.parse(v.originalAttachmentsList || "[]"),
  }).attachments;
  const replyAttachmentIds: string[] = JSON.parse(v.replyAttachments || "[]");
  const templates = useQuery({
    queryKey: ["business", m.scope, "mail", "templates"],
    queryFn: async ({ signal }) =>
      stationeryListSchema.parse(
        await m.api.request(`/mail/templates?${m.params}`, { signal }),
      ),
    retry: false,
  });
  const footers = useQuery({
    queryKey: ["business", m.scope, "mail", "footers"],
    queryFn: async ({ signal }) =>
      stationeryListSchema.parse(
        await m.api.request(`/mail/footers?${m.params}`, { signal }),
      ),
    retry: false,
  });
  async function close() {
    if ((await m.discard())) {
      m.reset();
      useWorkspace.getState().setMailFilters({ panel: "mail" });
    }
  }
  async function send() {
    if (m.draft?.busy || m.draft?.uncertain || (mode === "new" && !documents.valid)) return;
    setValidation("");
    let to: string[] = [],
      cc: string[] = [],
      bcc: string[] = [];
    try {
      if (mode !== "reply") {
        to = recipients(v.to || "", true);
        cc = recipients(v.cc || "");
        bcc = recipients(v.bcc || "");
      }
      if (mode === "new" && !v.subject?.trim()) throw new Error();
      if (mode !== "forward" && !v.text?.trim() && !v.html?.trim())
        throw new Error();
      if (/{{[^}]+}}/.test(`${v.subject} ${v.text} ${v.html}`))
        throw new Error();
    } catch {
      setValidation(
        text(
          "Enter valid recipients, a subject and message. Replace any template placeholders before sending.",
          "Introduce destinatarios válidos, asunto y mensaje. Sustituye las variables de la plantilla antes de enviar.",
        ),
      );
      return;
    }
    if (
      !(await confirmMessage(text(
          `Send this email to ${mode === "reply" ? v.to : to.join(", ")}?${cc.length ? ` CC: ${cc.join(", ")}.` : ""}${bcc.length ? ` BCC: ${bcc.join(", ")}.` : ""}${mode === "new" && documents.ids.length ? `\nInvoice PDFs: ${documents.selected.map(row => `${row.invoiceNumber || row.id} (${row.clientName})`).join(", ")}` : ""}`,
          `¿Enviar este correo a ${mode === "reply" ? v.to : to.join(", ")}?${cc.length ? ` CC: ${cc.join(", ")}.` : ""}${bcc.length ? ` CCO: ${bcc.join(", ")}.` : ""}${mode === "new" && documents.ids.length ? `\nPDF de facturas: ${documents.selected.map(row => `${row.invoiceNumber || row.id} (${row.clientName})`).join(", ")}` : ""}`,
        ), "send"))
    )
      return;
    setSending(true);
    const sent = await m.run(
      async () => {
        if (mode === "new" && documents.ids.length) {
          const fresh = parseSendingInvoices(await m.api.request(`/invoices/group/${encodeURIComponent(m.groupId)}`), m.groupId);
          const snapshot = (row: typeof fresh[number]) => JSON.stringify([row.clientId, row.invoiceNumber, row.updatedAt, row.total, row.currency, row.issueDate]);
          for (const row of documents.selected) {
            const latest = fresh.find(item => item.id === row.id);
            if (!latest || latest.status !== "issued" || inProgress(latest) || snapshot(row) !== snapshot(latest))
              throw new ApiError(422, "Invoice changed; review attachments again");
          }
        }
        if (useWorkspace.getState().scope !== m.scope) return;
        const path =
          mode === "new"
            ? "/mail/send"
            : `/mail/messages/${encodeURIComponent(v.messageId)}/${mode}`;
        const payload = {
          groupId: m.groupId,
          locale: m.locale,
          text: v.text || undefined,
          html: v.html || undefined,
          applyDefaultFooter: v.footer !== "none",
          ...(v.footer && !["none", "default"].includes(v.footer)
            ? { footerId: v.footer }
            : {}),
          ...(mode !== "reply"
            ? { to, cc, bcc }
            : { attachments: replyAttachmentIds }),
          ...(mode === "new" ? { subject: v.subject, attachments } : {}),
          ...(mode === "new" && documents.ids.length ? { invoiceIds: documents.ids, attachInvoicePdf: true, includeInvoiceLinks: false } : {}),
          ...(mode === "forward"
            ? {
                includeOriginalAttachments: v.originalAttachments === "true",
                additionalAttachments: attachments,
              }
            : {}),
        };
        const result = await m.api.request(path, {
          method: "POST",
          body: payload,
        });
        if (sendOutcome(result) !== "sent") throw new Error("Unconfirmed send");
        m.reset();
      },
      text(
        "Email accepted for sending. This does not confirm delivery.",
        "Correo aceptado para envío. Esto no confirma la entrega.",
      ),
      false,
      true,
      text("Sending email…", "Enviando correo…"),
    );
    setSending(false);
    // Only a backend-confirmed send returns to the mailbox; failures keep the draft open.
    if (sent && useWorkspace.getState().scope === m.scope)
      useWorkspace.getState().setMailFilters({ panel: "mail" });
  }
  async function applyTemplate(id: string) {
    const template = templates.data?.items.find((i) => i.id === id);
    if (
      template &&
      (!(v.text || v.html) ||
        (await confirmMessage(text(
            "Replace the current message with this template?",
            "¿Sustituir el mensaje por esta plantilla?",
          ), "replace")))
    )
      m.change({
        text: template.text || "",
        html: template.html || "",
        ...(mode === "new" ? { subject: template.subject || "" } : {}),
      });
  }
  async function upload(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      setValidation(
        text("Choose a file up to 10 MB.", "Elige un archivo de hasta 10 MB."),
      );
      return;
    }
    if (attachments.some((a) => a.filename === file.name && a.size === file.size)) {
      setValidation(text("This file is already attached.", "Este archivo ya está adjunto."));
      return;
    }
    setValidation("");
    await m.run(
      async () => {
        const contentType = file.type || "application/octet-stream";
        const sas = z
          .object({ uploadUrl: z.string(), blobName: z.string() })
          .parse(
            await m.api.request("/blob/users/me/upload-sas", {
              method: "POST",
              body: { mimeType: contentType, strategy: "versioned" },
            }),
          );
        if (!sas.blobName.startsWith(`users/${m.userId}/`))
          throw new Error("Upload scope mismatch");
        const response = await fetch(storageUploadUrl(sas.uploadUrl), {
          method: "PUT",
          credentials: "omit",
          headers: {
            "x-ms-blob-type": "BlockBlob",
            "Content-Type": contentType,
          },
          body: file,
        });
        if (!response.ok) throw new Error("Upload failed");
        m.change({
          attachments: JSON.stringify([
            ...attachments,
            {
              storageKey: sas.blobName,
              filename: file.name,
              contentType,
              size: file.size,
            },
          ]),
        });
      },
      text("Attachment uploaded.", "Archivo adjunto cargado."),
      true,
      false,
      text("Uploading attachment…", "Subiendo adjunto…"),
    );
  }
  const busy = m.draft?.busy || m.draft?.uncertain;
  const copies = showCopies || !!v.cc || !!v.bcc;
  const sendDisabled = !v.to?.trim() || (mode === "new" && !documents.valid);
  const title =
    mode === "reply"
      ? text("Reply", "Responder")
      : mode === "forward"
        ? text("Forward", "Reenviar")
        : text("New email", "Nuevo correo");
  const attachmentItems: AttachmentItem[] = [
    ...attachments.map((a, i) => ({
      key: a.storageKey,
      name: a.filename,
      type: (a.filename.split(".").pop() || "").toUpperCase() || undefined,
      size: a.size,
      removeLabel: `${text("Remove", "Quitar")} ${a.filename}`,
      onRemove: () =>
        m.change({ attachments: JSON.stringify(attachments.filter((_, index) => index !== i)) }),
    })),
    ...(mode === "new"
      ? documents.ids.map((id) => {
          const row = documents.selected.find((item) => item.id === id);
          return {
            key: `invoice-${id}`,
            name: `${row?.invoiceNumber || id}.pdf`,
            type: text("Invoice", "Factura"),
            document: true,
            removeLabel: `${text("Remove invoice", "Quitar factura")} ${row?.invoiceNumber || id}`,
            // In selective mode the Review step owns removal (no duplicate controls).
            onRemove: documents.open
              ? undefined
              : () => m.change({ invoiceIds: JSON.stringify(documents.ids.filter((value) => value !== id)) }),
          };
        })
      : []),
  ];
  return (
    <section ref={root} className="mail-editor mail-compose-workspace" aria-busy={m.draft?.busy || undefined}>
      <header className="mail-compose-header">
        <Button
          variant="ghost"
          size="icon"
          aria-label={text("Close composer", "Cerrar redacción")}
          title={text("Close composer", "Cerrar redacción")}
          disabled={m.draft?.busy}
          onClick={close}
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </Button>
        <h2>{title}</h2>
        {mode !== "reply" && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={text("Attach file", "Adjuntar archivo")}
            title={text("Attach file (up to 10 MB)", "Adjuntar archivo (hasta 10 MB)")}
            disabled={!!busy}
            onClick={() => fileInput.current?.click()}
          >
            <Paperclip size={18} aria-hidden="true" />
          </Button>
        )}
        <Button
          className="mail-compose-send"
          data-state={sending ? "sending" : undefined}
          aria-label={sending ? text("Sending…", "Enviando…") : text("Review and send", "Revisar y enviar")}
          title={sending ? text("Sending…", "Enviando…") : text("Review and send", "Revisar y enviar")}
          disabled={sendDisabled || !!busy}
          onClick={() => void send()}
        >
          {sending ? <Loader2 size={16} className="mail-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
          <span className="mail-compose-send-label">{sending ? text("Sending…", "Enviando…") : text("Review and send", "Revisar y enviar")}</span>
        </Button>
      </header>
      {mode === "new" && documents.allowed && (
        <div className="mail-compose-modes" role="group" aria-label={text("Recipient mode", "Modo de destinatarios")}>
          <Button variant="ghost" aria-pressed={!documents.open} disabled={!!busy} onClick={() => documents.setOpen(false)}>
            {text("Manual", "Manual")}
          </Button>
          <Button variant="ghost" aria-pressed={documents.open} disabled={!!busy} onClick={() => documents.setOpen(true)}>
            {text("Selective", "Selectivo")}
          </Button>
          <details className="mail-mode-hint">
            <summary aria-label={text("About sending modes", "Sobre los modos de envío")} title={text("About sending modes", "Sobre los modos de envío")}>
              <Info size={16} aria-hidden="true" />
            </summary>
            <p>
              {text(
                "Manual: type any addresses. Selective: choose a customer and attach their issued invoices as PDFs. Switching keeps recipients, text and attachments.",
                "Manual: escribe cualquier dirección. Selectivo: elige un cliente y adjunta sus facturas emitidas en PDF. Al cambiar se conservan destinatarios, texto y adjuntos.",
              )}
            </p>
          </details>
        </div>
      )}
      <fieldset
        className="mail-compose-grid"
        data-selective={mode === "new" && documents.open}
        data-step={mode === "new" && documents.open ? v.invoicePickerStep || "0" : undefined}
        disabled={!!busy}
      >
        <div className="mail-compose-main">
          <RecipientInput
            label={t("mailTo")}
            value={v.to || ""}
            readOnly={mode === "reply"}
            onChange={(to) => m.change({ to })}
            action={
              mode !== "reply" && !copies ? (
                <Button
                  variant="ghost"
                  className="mail-copies-toggle"
                  aria-expanded={false}
                  // Keep focus (and the recipient row's layout) stable until the tap completes.
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => setShowCopies(true)}
                >
                  {text("Cc/Bcc", "Cc/Cco")}
                </Button>
              ) : undefined
            }
          />
          {mode !== "reply" && copies && (
            <div className="mail-copies">
              <RecipientInput label="CC" value={v.cc || ""} onChange={(cc) => m.change({ cc })} />
              <RecipientInput label={text("BCC", "CCO")} value={v.bcc || ""} onChange={(bcc) => m.change({ bcc })} />
            </div>
          )}
          {mode === "new" && !documents.open && documents.allowed && (
            <p className="mail-manual-hint">
              <strong>{text("Manual recipients", "Destinatarios manuales")}</strong>
              {" · "}
              {text("Type addresses, or use Selective to attach a customer's invoices.", "Escribe direcciones o usa Selectivo para adjuntar facturas de un cliente.")}
            </p>
          )}
          <label className="mail-compose-subject">
            <span className="sr-only">{t("mailSubject")}</span>
            <input
              placeholder={t("mailSubject")}
              value={v.subject || ""}
              readOnly={mode !== "new"}
              onChange={(e) => m.change({ subject: e.target.value })}
            />
          </label>
          <div className="mail-compose-tools">
            <RowActions
              name={text("Use template", "Usar plantilla")}
              triggerContent={
                <>
                  <FileText size={16} aria-hidden="true" />
                  <span>{text("Template", "Plantilla")}</span>
                </>
              }
            >
              {templates.isSuccess && templates.data.items.length ? (
                templates.data.items.map((i) => (
                  <Button key={i.id} role="menuitem" variant="ghost" onClick={() => void applyTemplate(i.id)}>
                    {i.name}
                  </Button>
                ))
              ) : (
                <Button role="menuitem" variant="ghost" disabled>
                  {templates.isPending
                    ? text("Loading templates…", "Cargando plantillas…")
                    : text("No templates yet", "Aún no hay plantillas")}
                </Button>
              )}
            </RowActions>
            <label className="mail-compose-template">
              <PenLine size={16} aria-hidden="true" />
              <span className="sr-only">{text("Signature", "Firma")}</span>
              <select
                aria-label={text("Signature", "Firma")}
                value={v.footer || "default"}
                onChange={(e) => m.change({ footer: e.target.value })}
              >
                <option value="default">{text("Default signature", "Firma predeterminada")}</option>
                <option value="none">{text("No signature", "Sin firma")}</option>
                {footers.data?.items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name}</option>
                ))}
              </select>
            </label>
            <Button variant="ghost" aria-pressed={preview} onClick={() => setPreview(!preview)}>
              <Eye size={16} aria-hidden="true" />
              {text("Preview", "Vista previa")}
            </Button>
            {mode === "new" && documents.allowed && !documents.open && (
              <Button variant="ghost" onClick={() => documents.setOpen(true)}>
                <FileText size={16} aria-hidden="true" />
                {text("Attach invoices", "Adjuntar facturas")}
              </Button>
            )}
          </div>
          {(templates.isError || footers.isError) && (
            <p role="alert" className="mail-compose-alert">
              {templates.isError
                ? text("Templates could not be loaded.", "No se pudieron cargar las plantillas.")
                : text("Custom signatures could not be loaded.", "No se pudieron cargar las firmas personalizadas.")}
              <Button variant="ghost" onClick={() => { void templates.refetch(); void footers.refetch(); }}>
                {t("retry")}
              </Button>
            </p>
          )}
          <AttachmentList
            label={text("Attachments", "Adjuntos")}
            items={attachmentItems}
            footer={
              attachmentItems.length + replyAttachmentIds.length > 0 ? (
                <p className="mail-attachment-summary">
                  {text("Attachments", "Adjuntos")} · {attachmentItems.length + replyAttachmentIds.length}
                  {mode === "new" && documents.ids.length > 0 && (
                    <Button variant="ghost" onClick={() => m.change({ composeMode: "selective", invoicePickerStep: "2" })}>
                      {text("Review invoice PDFs", "Revisar PDF de facturas")}
                    </Button>
                  )}
                </p>
              ) : undefined
            }
          />
          {mode === "reply" && originalAttachments.length > 0 && (
            <fieldset className="mail-original-attachments">
              <legend>{text("Include original attachments", "Incluir archivos adjuntos originales")}</legend>
              {originalAttachments.map((a) => (
                <label className="mail-check" key={a.id}>
                  <input
                    type="checkbox"
                    checked={replyAttachmentIds.includes(a.id)}
                    onChange={(e) =>
                      m.change({
                        replyAttachments: JSON.stringify(
                          e.target.checked
                            ? [...replyAttachmentIds, a.id]
                            : replyAttachmentIds.filter((id) => id !== a.id),
                        ),
                      })
                    }
                  />
                  {a.filename}
                </label>
              ))}
            </fieldset>
          )}
          {mode === "forward" && (
            <label className="mail-check">
              <input
                type="checkbox"
                checked={v.originalAttachments === "true"}
                onChange={(e) => m.change({ originalAttachments: String(e.target.checked) })}
              />
              {text("Include original attachments", "Incluir archivos adjuntos originales")}
            </label>
          )}
          <label className="mail-compose-body">
            <span className="sr-only">{text("Message", "Mensaje")}</span>
            <textarea
              placeholder={text("Write your message", "Escribe tu mensaje")}
              rows={9}
              value={v.text || ""}
              onChange={(e) => m.change({ text: e.target.value })}
            />
          </label>
          <details className="mail-html-source">
            <summary>{text("HTML message", "Mensaje HTML")}</summary>
            <label>
              HTML
              <textarea value={v.html || ""} onChange={(e) => m.change({ html: e.target.value })} />
            </label>
          </details>
          {mode !== "reply" && (
            <input
              ref={fileInput}
              className="sr-only"
              type="file"
              tabIndex={-1}
              aria-label={text("Add attachment (up to 10 MB)", "Añadir archivo adjunto (hasta 10 MB)")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          )}
        </div>
        {mode === "new" && documents.open && (
          <aside className="mail-compose-selection" aria-label={text("Attach invoices", "Adjuntar facturas")}>
            <ComposeInvoices m={m} control={documents} attachmentCount={attachments.length} />
          </aside>
        )}
      </fieldset>
      {preview &&
        (v.html ? (
          <MailHtml html={v.html} title={text("Message preview", "Vista previa del mensaje")} />
        ) : (
          <pre className="mail-body">{v.text}</pre>
        ))}
      {validation && <State error>{validation}</State>}
      {m.draft?.message && <p role="status">{m.draft.message}</p>}
      {m.draft?.busy && !sending && <p role="status">{text("Uploading attachment…", "Subiendo adjunto…")}</p>}
    </section>
  );
}
