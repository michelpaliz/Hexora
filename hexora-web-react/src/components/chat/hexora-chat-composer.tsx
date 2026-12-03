import { useVoiceInput } from "./use-voice-input";
import { VoiceInputControl, VoiceInputStatus } from "./voice-input-control";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./hexora-chat.css";

/**
 * Presentation only: the owning feature retains drafts, permissions and requests.
 * `inline` places the auto-growing input and send action on one compact row for
 * messaging layouts; the default stacked layout (AI assistant) is unchanged.
 */
export function HexoraChatComposer({value, onChange, onSend, disabled, label, sendLabel, controls, description, inline = false, hint, sendDisabled = false, maxLength = 4000, maxHeight = 180, sendIcon, voice = false, voiceContext = ""}: {
  value: string; onChange: (value: string) => void; onSend: () => void;
  disabled: boolean; label: string; sendLabel: string; controls?: ReactNode; description?: string;
  inline?: boolean;
  /** Screen-reader description (e.g. keyboard shortcuts) without visible chrome. */
  hint?: string;
  /** Blocks sending while the text stays editable (inline variant). */
  sendDisabled?: boolean;
  /** null leaves the owning API's own limit in place. */
  maxLength?: number | null;
  maxHeight?: number;
  sendIcon?: ReactNode;
  voice?: boolean;
  voiceContext?: string;
}) {
  const dictation = useVoiceInput(value, onChange, disabled || !voice, maxLength, voiceContext);
  const input = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  useLayoutEffect(() => {
    const el = input.current;
    if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`; }
  }, [value, maxHeight]);
  const blocked = disabled || sendDisabled || dictation.recording || !value.trim();
  // All submit paths honour disabled, empty and active-dictation states.
  const submit = () => { if (!blocked) onSend(); };
  const send = <Button type="submit" size="icon" title={sendLabel} aria-label={sendLabel} disabled={blocked}>{sendIcon ?? <ArrowUp size={20} aria-hidden="true"/>}</Button>;
  return <form className="hexora-chat-composer" data-inline={inline || undefined} onSubmit={e => {e.preventDefault(); submit();}}>
    <textarea ref={input} rows={1} maxLength={maxLength ?? undefined} value={value} aria-label={label} placeholder={label} disabled={disabled}
      aria-describedby={hint ? hintId : undefined}
      onChange={e => voice ? dictation.edit(e.target.value) : onChange(e.target.value)} onKeyDown={e => {if(e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !e.repeat) {e.preventDefault(); submit();}}}/>
    {hint && <span id={hintId} className="sr-only">{hint}</span>}
    {inline ? <>{controls}{voice && <VoiceInputControl voice={dictation} disabled={disabled}/>}{send}</> : <div className="hexora-chat-composer-tools">{controls}{voice && <VoiceInputControl voice={dictation} disabled={disabled}/>}{send}</div>}
    {voice && <VoiceInputStatus voice={dictation}/>}
    {description && <small className="hexora-chat-mode-description">{description}</small>}
  </form>;
}
