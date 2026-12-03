import { confirmMessage } from "@/components/confirmation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  CircleAlert,
  FileText,
  FolderUser,
  IdCard,
  Paperclip,
  ReceiptEuro,
  Reply,
  Send,
  X,
} from "lucide-react";
import { api, ApiError } from "@/services/api";
import { useWorkspace, type TelegramAttachment } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { RowActions } from "@/components/row-actions";
import {
  maxTelegramAttachments,
  maxTelegramFileBytes,
  telegramSendRequest,
} from "./action-contracts";
import { formatFileSize } from "./contracts";
import {
  ClientDocumentPicker,
  QuotationPicker,
  WorkerDocumentPicker,
} from "./telegram-pickers";

/** Matches the Flutter file picker; other formats go through Telegram itself. */
const acceptedFiles = ".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx";
type Picker = "client" | "worker" | "quotation" | null;

export const telegramDraftKey = (
  scope: string,
  accountId: string,
  chatId: string,
  topicId?: string,
) =>
  JSON.stringify(
    topicId ? [scope, accountId, chatId, topicId] : [scope, accountId, chatId],
  );

export default function TelegramComposer({
  scope,
  groupId,
  accountId,
  chatId,
  topicId,
  onSent,
}: {
  scope: string;
  groupId: string;
  accountId: string;
  chatId: string;
  topicId?: string;
  onSent?: () => void;
}) {
  const { t } = useLocale();
  const query = useQueryClient();
  const key = telegramDraftKey(scope, accountId, chatId, topicId);
  const draft = useWorkspace((s) => s.telegramDrafts[key]);
  const setDraft = useWorkspace((s) => s.setTelegramDraft);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [picker, setPicker] = useState<Picker>(null);
  const [listOpen, setListOpen] = useState(true);
  const text = draft?.text ?? "";
  const attachments = draft?.attachments ?? [];
  const busy = !!draft?.busy;
  const locked = busy || !!draft?.uncertain;
  const canSend = !locked && (!!text.trim() || attachments.length > 0);
  const update = (patch: Parameters<typeof setDraft>[1]) =>
    setDraft(key, patch);

  // Grow with content up to ~140px, then scroll (Flutter parity).
  useLayoutEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);
  // A reply target requested from a message focuses the composer.
  const replyId = draft?.replyTo?.messageId;
  useEffect(() => {
    if (replyId) textarea.current?.focus();
  }, [replyId]);

  function addAttachments(added: TelegramAttachment[]) {
    const current =
      useWorkspace.getState().telegramDrafts[key]?.attachments ?? [];
    // A quotation is generated once per send even if picked again.
    const next = added.filter(
      (a) =>
        a.kind === "file" ||
        !current.some((c) => c.kind === "quotation" && c.id === a.id),
    );
    if (!next.length) return;
    const room = Math.max(0, maxTelegramAttachments - current.length);
    update({
      attachments: [...current, ...next.slice(0, room)],
      error: next.length > room ? "tgMaxAttachments" : "",
    });
    setListOpen(true);
    textarea.current?.focus();
  }

  async function send() {
    const state = useWorkspace.getState();
    const current = state.telegramDrafts[key];
    const files = current?.attachments ?? [];
    if (
      !current ||
      current.busy ||
      current.uncertain ||
      (!current.text.trim() && !files.length)
    )
      return;
    if (files.length && current.text.trim().length > 1024) {
      update({ error: "tgFileLimit" });
      return;
    }
    const originalScope = state.scope;
    update({ busy: true, error: "" });
    const sameScope = () => useWorkspace.getState().scope === originalScope;
    try {
      const request = telegramSendRequest({
        accountId,
        chatId,
        topicId,
        text: current.text,
        replyToMessageId: current.replyTo?.messageId,
        attachments: files,
      });
      await api.request(request.path, { method: "POST", body: request.body });
      if (sameScope())
        update({
          text: "",
          attachments: [],
          replyTo: undefined,
          busy: false,
          error: "",
          uncertain: false,
        });
      await query.invalidateQueries({
        queryKey: ["business", scope, "telegram", accountId],
      });
      onSent?.();
      textarea.current?.focus();
    } catch (error) {
      if (!sameScope()) return;
      const status = error instanceof ApiError ? error.status : 0;
      const uncertain = !status || status >= 500 || status === 408;
      update({
        busy: false,
        uncertain,
        error: uncertain
          ? "tgSendUnknown"
          : status === 413
            ? "tgSendTooLarge"
            : status === 401 || status === 403
              ? "tgSendDenied"
              : "tgSendError",
      });
    }
  }

  const errorKey = (
    [
      "tgSendUnknown",
      "tgFileLimit",
      "tgMaxAttachments",
      "tgSendTooLarge",
      "tgSendDenied",
    ] as const
  ).find((k) => k === draft?.error);
  const actions = [
    {
      id: "file",
      label: t("tgAttachFile"),
      icon: Paperclip,
      run: () => fileInput.current?.click(),
    },
    {
      id: "client",
      label: t("tgAttachClientPdf"),
      icon: FolderUser,
      run: () => setPicker("client"),
    },
    {
      id: "worker",
      label: t("tgAttachWorkerPdf"),
      icon: IdCard,
      run: () => setPicker("worker"),
    },
    {
      id: "quotation",
      label: t("tgAttachQuotations"),
      icon: ReceiptEuro,
      run: () => setPicker("quotation"),
    },
  ];
  const sendLabel = busy
    ? t(attachments.length ? "tgUploading" : "tgSending")
    : attachments.length > 1
      ? t("tgSendFiles").replace("{n}", String(attachments.length))
      : attachments.length
        ? t("tgSendFile")
        : t("tgSend");
  return (
    <form
      className="telegram-composer"
      data-busy={busy || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {draft?.replyTo && (
        <div className="telegram-reply-preview">
          <Reply size={16} aria-hidden="true" />
          <div>
            <strong>
              {t("tgReplyingTo")} {draft.replyTo.sender}
            </strong>
            <span>{draft.replyTo.preview}</span>
          </div>
          <Help label={t("tgClearReply")}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("tgClearReply")}
              disabled={locked}
              onClick={() => update({ replyTo: undefined })}
            >
              <X size={16} />
            </Button>
          </Help>
        </div>
      )}
      {attachments.length > 0 && (
        <div className="telegram-attachments">
          <button
            type="button"
            className="telegram-attachments-toggle"
            aria-expanded={listOpen}
            onClick={() => setListOpen(!listOpen)}
          >
            <Paperclip size={16} aria-hidden="true" />
            <strong>
              {attachments.length === 1
                ? t("tgAttachmentOne")
                : t("tgAttachmentMany").replace(
                    "{n}",
                    String(attachments.length),
                  )}
            </strong>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {listOpen && (
            <ul>
              {attachments.map((a) => {
                const name = a.kind === "file" ? a.file.name : a.label;
                const details =
                  a.kind === "file"
                    ? [name, a.file.type, formatFileSize(a.file.size)]
                        .filter(Boolean)
                        .join(" · ")
                    : name;
                return (
                  <li key={a.id} className="telegram-file" title={details}>
                    {a.kind === "quotation" ? (
                      <ReceiptEuro size={16} aria-hidden="true" />
                    ) : (
                      <FileText size={16} aria-hidden="true" />
                    )}
                    <span>{name}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={locked}
                      aria-label={`${t("tgRemoveFile")}: ${name}`}
                      title={t("tgRemoveFile")}
                      onClick={() =>
                        update({
                          attachments: attachments.filter((x) => x.id !== a.id),
                          error: "",
                        })
                      }
                    >
                      <X size={15} />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {draft?.error && (
        <p role="alert" className="telegram-composer-error">
          <CircleAlert size={16} aria-hidden="true" />
          {t(errorKey ?? "tgSendError")}
        </p>
      )}
      <div className="telegram-composer-row">
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={acceptedFiles}
          hidden
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (files.some((file) => file.size > maxTelegramFileBytes)) {
              update({ error: "tgFileLimit" });
              return;
            }
            addAttachments(
              files.map((file) => ({
                kind: "file" as const,
                id: crypto.randomUUID(),
                file,
              })),
            );
          }}
        />
        <div className="telegram-attach-inline">
          {actions.map(({ id, label, icon: Icon, run }) => (
            <Help key={id} label={label}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={label}
                disabled={locked}
                onClick={run}
              >
                <Icon size={18} strokeWidth={1.75} />
              </Button>
            </Help>
          ))}
        </div>
        <div className="telegram-attach-menu">
          <RowActions
            name={t("tgAddAttachment")}
            triggerContent={<Paperclip size={20} aria-hidden="true" />}
          >
            {actions.map(({ id, label, icon: Icon, run }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                disabled={locked}
                onClick={run}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </RowActions>
        </div>
        <textarea
          ref={textarea}
          aria-label={t("tgMessage")}
          placeholder={
            attachments.length
              ? t("tgHintCaption")
              : draft?.replyTo
                ? t("tgHintReply")
                : t("tgMessage")
          }
          value={text}
          disabled={locked}
          maxLength={attachments.length ? 1024 : 4096}
          rows={1}
          onChange={(event) =>
            update({
              text: event.target.value,
              error: draft?.uncertain ? draft.error : "",
            })
          }
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void send();
            }
          }}
        />
        {attachments.length ? (
          <Button type="submit" className="telegram-send-files" disabled={!canSend}>
            <Send size={16} aria-hidden="true" />
            {sendLabel}
          </Button>
        ) : (
          <Help label={sendLabel}>
            <Button
              type="submit"
              size="icon"
              className="telegram-send"
              aria-label={t("tgSend")}
              disabled={!canSend}
            >
              <Send size={18} aria-hidden="true" />
            </Button>
          </Help>
        )}
      </div>
      {draft?.uncertain && (
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            if ((await confirmMessage(t("tgRetryConfirm"), "retry")))
              update({ uncertain: false, error: "" });
          }}
        >
          {t("tgChecked")}
        </Button>
      )}
      {picker === "client" && (
        <ClientDocumentPicker
          scope={scope}
          groupId={groupId}
          onClose={() => setPicker(null)}
          onAttach={(files) => {
            setPicker(null);
            addAttachments(
              files.map((file) => ({
                kind: "file",
                id: crypto.randomUUID(),
                file,
              })),
            );
          }}
        />
      )}
      {picker === "worker" && (
        <WorkerDocumentPicker
          scope={scope}
          groupId={groupId}
          onClose={() => setPicker(null)}
          onAttach={(file) => {
            setPicker(null);
            addAttachments([{ kind: "file", id: crypto.randomUUID(), file }]);
          }}
        />
      )}
      {picker === "quotation" && (
        <QuotationPicker
          scope={scope}
          groupId={groupId}
          onClose={() => setPicker(null)}
          onAttach={(rows) => {
            setPicker(null);
            addAttachments(
              rows.map((row) => ({
                kind: "quotation",
                id: row.id,
                label: row.label,
                draft: row.draft,
              })),
            );
          }}
        />
      )}
    </form>
  );
}
