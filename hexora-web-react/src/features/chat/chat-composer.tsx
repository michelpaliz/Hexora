import { Send } from "lucide-react";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { HexoraChatComposer } from "@/components/chat/hexora-chat-composer";
import { messageSchema } from "./contracts";

export function ChatComposer({
  scope,
  base,
  id,
  enabled,
  onSent,
}: {
  scope: string;
  base: string;
  id: string;
  enabled: boolean;
  onSent: () => Promise<void>;
}) {
  const { t } = useLocale();
  const draft = useWorkspace((s) => s.chatDrafts[id]);
  const text = draft?.text || "";
  const update = (patch: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setChatDraft(id, patch);
  };
  async function send() {
    const current = useWorkspace.getState().chatDrafts[id];
    if (
      !enabled ||
      useWorkspace.getState().scope !== scope ||
      !current?.text.trim() ||
      current.busy ||
      current.uncertain
    )
      return;
    update({ busy: true, error: undefined });
    try {
      const message = messageSchema.parse(
        await api.request(
          `${base}/conversations/${encodeURIComponent(id)}/messages`,
          { method: "POST", body: { body: current.text.trim() } },
        ),
      );
      if (message.conversationId !== id)
        throw new Error("Conversation mismatch");
      update({ text: "", dirty: false, busy: false });
      await onSent();
    } catch (error) {
      const uncertain = !(
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408
      );
      update({
        busy: false,
        uncertain,
        error: t(uncertain ? "chatSendUncertain" : "chatSendFailed"),
      });
    }
  }
  return (
    <div className="business-chat-composer" data-toast-avoid>
      {draft?.error && (
        <p className="business-chat-composer-error" role="alert">
          {draft.error}
        </p>
      )}
      <HexoraChatComposer
        inline
        value={text}
        onChange={(value) =>
          update({ text: value, dirty: !!value, error: undefined })
        }
        onSend={() => void send()}
        disabled={!enabled || !!draft?.busy || !!draft?.uncertain}
        label={t("chatWrite")}
        sendLabel={t("chatSend")}
        hint={t("chatKeyboard")}
        maxLength={null}
        maxHeight={160}
        sendIcon={<Send size={18} aria-hidden="true" />}
      />
      <span className="sr-only" role="status">
        {draft?.busy ? t("chatSending") : ""}
      </span>
    </div>
  );
}
