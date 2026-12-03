import { Send } from "lucide-react";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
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
    <form
      className="business-chat-composer"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {draft?.error && <p role="alert">{draft.error}</p>}
      <div>
        <textarea
          aria-label={t("chatWrite")}
          placeholder={t("chatWrite")}
          rows={2}
          value={text}
          disabled={!enabled || draft?.busy || draft?.uncertain}
          onChange={(event) =>
            update({
              text: event.target.value,
              dirty: !!event.target.value,
              error: undefined,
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
        <Button
          type="submit"
          disabled={!enabled || !text.trim() || draft?.busy || draft?.uncertain}
          title={t("chatSend")}
          aria-label={t("chatSend")}
        >
          <Send size={20} aria-hidden="true" />
        </Button>
      </div>
      <small>{t(draft?.busy ? "chatSending" : "chatKeyboard")}</small>
    </form>
  );
}
