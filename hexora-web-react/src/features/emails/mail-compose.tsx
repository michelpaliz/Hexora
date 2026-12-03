import { confirmMessage } from "@/components/confirmation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { EditingSurface, State } from "@/components/surfaces";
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
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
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
    await m.run(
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
    );
  }
  async function upload(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      setValidation(
        text("Choose a file up to 10 MB.", "Elige un archivo de hasta 10 MB."),
      );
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
    );
  }
  return (
    <section className="mail-editor mail-compose-workspace">
      <div className="page-heading">
        <h2>
          {mode === "reply"
            ? text("Reply", "Responder")
            : mode === "forward"
              ? text("Forward", "Reenviar")
              : text("Compose email", "Redactar correo")}
        </h2>
        {mode === "new" && documents.allowed && <div className="mail-compose-modes" role="group" aria-label={text("Recipient mode", "Modo de destinatarios")}>
          <Button variant="ghost" aria-pressed={!documents.open} disabled={m.draft?.busy || m.draft?.uncertain} onClick={() => documents.setOpen(false)}>{text("Manual", "Manual")}</Button>
          <Button variant="ghost" aria-pressed={documents.open} disabled={m.draft?.busy || m.draft?.uncertain} onClick={() => documents.setOpen(true)}>{text("Selective", "Selectivo")}</Button>
        </div>}
        <Button variant="ghost" disabled={m.draft?.busy} onClick={close}>
          {t("closeDetail")}
        </Button>
      </div>
      <fieldset className="mail-compose-grid" data-selective={mode === "new" && documents.open} disabled={m.draft?.busy || m.draft?.uncertain}>
        <EditingSurface className="mail-compose-main">
        <label className="mail-compose-row">
          {t("mailTo")}
          <input
            aria-label={t("mailTo")}
            value={v.to || ""}
            readOnly={mode === "reply"}
            onChange={(e) => m.change({ to: e.target.value })}
          />
        </label>
        {mode !== "reply" && (
          <div className="mail-form-grid">
            {showCc || v.cc ? <label>
              CC
              <input
                value={v.cc || ""}
                onChange={(e) => m.change({ cc: e.target.value })}
              />
            </label> : <Button variant="ghost" onClick={() => setShowCc(true)}>{text("Add CC", "Añadir Cc")}</Button>}
            {showBcc || v.bcc ? <label>
              {text("BCC", "CCO")}
              <input
                value={v.bcc || ""}
                onChange={(e) => m.change({ bcc: e.target.value })}
              />
            </label> : <Button variant="ghost" onClick={() => setShowBcc(true)}>{text("Add BCC", "Añadir Cco")}</Button>}
          </div>
        )}
        {mode === "new" && !documents.open && documents.allowed && <div className="mail-manual-hint">
          <strong>{text("Manual recipients", "Destinatarios manuales")}</strong>
          <p>{text("Enter email addresses directly, or select a customer and attach their invoices.", "Escribe los correos directamente o selecciona un cliente y adjunta sus facturas.")}</p>
          <Button variant="ghost" onClick={() => documents.setOpen(true)}>{text("Select customers", "Seleccionar clientes")} →</Button>
        </div>}
        <label className="mail-compose-row">
          {t("mailSubject")}
          <input
            value={v.subject || ""}
            readOnly={mode !== "new"}
            onChange={(e) => m.change({ subject: e.target.value })}
          />
        </label>
        <div className="mail-attachment-summary"><span>{text("Attachments", "Adjuntos")} · {attachments.length + documents.ids.length + replyAttachmentIds.length}</span>
          {mode === "new" && documents.ids.length > 0 && <Button variant="ghost" onClick={() => m.change({ composeMode: "selective", invoicePickerStep: "2" })}>{text("Review invoice PDFs", "Revisar PDF de facturas")}</Button>}
        </div>
        <label className="mail-compose-template">
          {text("Use template", "Usar plantilla")}
          <select
            aria-label={text("Use template", "Usar plantilla")}
            value=""
            disabled={!templates.isSuccess}
            onChange={async (e) => {
              const template = templates.data?.items.find(
                (i) => i.id === e.target.value,
              );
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
                  ...(mode === "new"
                    ? { subject: template.subject || "" }
                    : {}),
                });
            }}
          >
            <option value="">{text("Choose…", "Seleccionar…")}</option>
            {templates.data?.items.map((i) => (
              <option value={i.id} key={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        {templates.isError && (
          <p role="alert">
            {text(
              "Templates could not be loaded.",
              "No se pudieron cargar las plantillas.",
            )}
            <Button variant="ghost" onClick={() => void templates.refetch()}>
              {t("retry")}
            </Button>
          </p>
        )}
        <label className="mail-compose-body">
          {text("Message", "Mensaje")}
          <textarea
            placeholder={text("Write your message", "Escribe tu mensaje")}
            rows={9}
            value={v.text || ""}
            onChange={(e) => m.change({ text: e.target.value })}
          />
        </label>
        <details>
          <summary>{text("HTML message", "Mensaje HTML")}</summary>
          <label>
            HTML
            <textarea
              value={v.html || ""}
              onChange={(e) => m.change({ html: e.target.value })}
            />
          </label>
        </details>
        <label>
          {text("Signature", "Firma")}
          <select
            aria-label={text("Signature", "Firma")}
            value={v.footer || "default"}
            onChange={(e) => m.change({ footer: e.target.value })}
          >
            <option value="default">
              {text("Default signature", "Firma predeterminada")}
            </option>
            <option value="none">{text("No signature", "Sin firma")}</option>
            {footers.data?.items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        {footers.isError && (
          <p role="alert">
            {text(
              "Custom signatures could not be loaded.",
              "No se pudieron cargar las firmas personalizadas.",
            )}
            <Button variant="ghost" onClick={() => void footers.refetch()}>
              {t("retry")}
            </Button>
          </p>
        )}
        {mode === "reply" && originalAttachments.length > 0 && (
          <fieldset>
            <legend>
              {text(
                "Include original attachments",
                "Incluir archivos adjuntos originales",
              )}
            </legend>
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
              onChange={(e) =>
                m.change({ originalAttachments: String(e.target.checked) })
              }
            />
            {text(
              "Include original attachments",
              "Incluir archivos adjuntos originales",
            )}
          </label>
        )}
        {mode !== "reply" && (
          <>
            <label>
              {text(
                "Add attachment (up to 10 MB)",
                "Añadir archivo adjunto (hasta 10 MB)",
              )}
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void upload(file);
                }}
              />
            </label>
            <ul>
              {attachments.map((a, i) => (
                <li key={a.storageKey}>
                  {a.filename}{" "}
                  <Button
                    variant="ghost"
                    onClick={() =>
                      m.change({
                        attachments: JSON.stringify(
                          attachments.filter((_, index) => index !== i),
                        ),
                      })
                    }
                  >
                    {text("Remove", "Quitar")}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
        </EditingSurface>
        {mode === "new" && documents.open && <aside className="mail-compose-selection" aria-label={text("Attach invoices", "Adjuntar facturas")}><ComposeInvoices m={m} control={documents} /></aside>}
        <div className="mail-controls mail-compose-footer">
          <span>{v.to?.trim() ? text("Review recipients and attachments before sending.", "Revisa destinatarios y adjuntos antes de enviar.") : text("Select a recipient to send.", "Selecciona un destinatario para enviar.")}</span>
          <Button variant="secondary" onClick={() => setPreview(!preview)}>
            {text("Preview message", "Vista previa del mensaje")}
          </Button>
          <Button disabled={!v.to?.trim() || (mode === "new" && !documents.valid)} onClick={() => void send()}>
            {text("Review and send", "Revisar y enviar")}
          </Button>
        </div>
      </fieldset>
      {preview &&
        (v.html ? (
          <MailHtml
            html={v.html}
            title={text("Message preview", "Vista previa del mensaje")}
          />
        ) : (
          <pre className="mail-body">{v.text}</pre>
        ))}
      {validation && <State error>{validation}</State>}
      {m.draft?.message && <p role="status">{m.draft.message}</p>}
      {m.draft?.busy && <p role="status">{text("Working…", "Procesando…")}</p>}
    </section>
  );
}
