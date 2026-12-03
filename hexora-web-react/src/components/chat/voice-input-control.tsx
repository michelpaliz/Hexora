import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { useVoiceInput } from "./use-voice-input";
export function VoiceInputControl({ voice, disabled }: { voice: ReturnType<typeof useVoiceInput>; disabled: boolean }) {
  return <Button type="button" variant="ghost" size="icon" disabled={disabled || !voice.supported} title={voice.supported ? voice.label : voice.unsupported} aria-label={voice.supported ? voice.label : voice.unsupported} aria-pressed={voice.recording} onClick={voice.toggle}>{voice.recording ? <Square size={18} aria-hidden /> : <Mic size={18} aria-hidden />}</Button>;
}
export function VoiceInputStatus({ voice }: { voice: ReturnType<typeof useVoiceInput> }) {
  return voice.error ? <small className="hexora-voice-status" role="alert">{voice.error}</small> : voice.recording || !voice.supported ? <small className="hexora-voice-status" role="status">{voice.recording ? voice.status : voice.unsupported}</small> : null;
}
