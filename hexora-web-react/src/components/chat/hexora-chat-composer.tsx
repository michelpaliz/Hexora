import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./hexora-chat.css";

/** Presentation only: the owning feature retains drafts, permissions and requests. */
export function HexoraChatComposer({value, onChange, onSend, disabled, label, sendLabel, controls, description}: {
  value: string; onChange: (value: string) => void; onSend: () => void;
  disabled: boolean; label: string; sendLabel: string; controls?: ReactNode; description?: string;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = input.current;
    if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 180)}px`; }
  }, [value]);
  return <form className="hexora-chat-composer" onSubmit={e => {e.preventDefault();onSend();}}>
    <textarea ref={input} rows={1} maxLength={4000} value={value} aria-label={label} placeholder={label} disabled={disabled}
      onChange={e => onChange(e.target.value)} onKeyDown={e => {if(e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !e.repeat) {e.preventDefault();onSend();}}}/>
    <div className="hexora-chat-composer-tools">{controls}<Button type="submit" size="icon" title={sendLabel} aria-label={sendLabel} disabled={disabled || !value.trim()}><ArrowUp size={20} aria-hidden="true"/></Button></div>
    {description && <small className="hexora-chat-mode-description">{description}</small>}
  </form>;
}
