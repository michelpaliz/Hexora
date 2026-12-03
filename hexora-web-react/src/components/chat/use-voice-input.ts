import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";

type SpeechResult = { length: number; [index: number]: { [index: number]: { transcript: string } } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: SpeechResult }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

/** Dictation only: results update the owning draft and never submit it. */
export function useVoiceInput(value: string, onChange: (value: string) => void, disabled: boolean, maxLength: number | null = 4000, context = "") {
  const { locale } = useLocale();
  const scope = useWorkspace(s => s.scope);
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const active = useRef<Recognition | null>(null);
  const expectedValue = useRef(value);
  const current = useRef({ value, onChange, scope, context, disabled });
  current.current = { value, onChange, scope, context, disabled };
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const ctor = typeof window === "undefined" ? undefined : (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
  const supported = !!ctor && window.isSecureContext;
  const cancel = () => {
    const recognition = active.current;
    active.current = null;
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = null;
    try { recognition?.abort(); } catch { /* Already stopped by the browser. */ }
    setRecording(false);
  };
  useEffect(() => {
    cancel();
    setError("");
    const hide = () => { if (document.hidden) cancel(); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      if (stopTimer.current) clearTimeout(stopTimer.current);
      const recognition = active.current;
      active.current = null;
      try { recognition?.abort(); } catch { /* Browser already stopped. */ }
    };
  }, [scope, context, locale, disabled]);
  useEffect(() => {
    // Suggestions or other external edits must not be overwritten by late speech.
    if (active.current && value !== expectedValue.current) cancel();
  }, [value]);
  const stop = () => {
    const recognition = active.current;
    if (!recognition) return;
    try { recognition.stop(); } catch { cancel(); return; }
    if (stopTimer.current) clearTimeout(stopTimer.current);
    // Keep the text already shown if the browser never emits its end event.
    stopTimer.current = setTimeout(() => { if (active.current === recognition) cancel(); }, 2000);
  };
  const toggle = () => {
    if (active.current) { stop(); return; }
    if (disabled || !supported || !ctor) return;
    if (maxLength !== null && current.current.value.length >= maxLength) {
      setError(tr("El mensaje ya alcanzó el límite. Acórtalo antes de dictar.", "The message is already at its limit. Shorten it before dictating."));
      return;
    }
    let recognition: Recognition;
    try { recognition = new ctor(); } catch {
      setError(tr("No se pudo iniciar el micrófono. Puedes escribir el mensaje.", "Could not start the microphone. You can type your message."));
      return;
    }
    expectedValue.current = current.current.value;
    const base = current.current.value.trimEnd();
    const capturedScope = current.current.scope;
    const capturedContext = current.current.context;
    const prefix = base ? `${base} ` : "";
    setError("");
    recognition.lang = locale === "es" ? "es-ES" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = event => {
      if (active.current !== recognition || current.current.scope !== capturedScope || current.current.context !== capturedContext || current.current.disabled) return;
      const segments: string[] = [];
      for (let i = 0; i < event.results.length; i++) segments.push(event.results[i][0].transcript.trim());
      const transcript = segments.filter(Boolean).join(" ");
      if (!transcript.trim()) return;
      const text = prefix + transcript.trim();
      expectedValue.current = maxLength === null ? text : text.slice(0, maxLength);
      current.current.onChange(expectedValue.current);
      if (maxLength !== null && text.length >= maxLength) {
        setError(tr("Se alcanzó el límite del mensaje. Revisa el texto antes de enviarlo.", "Message limit reached. Review the text before sending."));
        stop();
      }
    };
    recognition.onerror = event => {
      if (active.current !== recognition) return;
      if (event.error !== "aborted") setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? tr("Permite el acceso al micrófono en el navegador para dictar.", "Allow microphone access in your browser to dictate.")
          : event.error === "no-speech"
            ? tr("No se detectó voz. Vuelve a intentarlo o escribe el mensaje.", "No speech detected. Try again or type your message.")
            : tr("No se pudo transcribir. Revisa el micrófono y la conexión, o escribe el mensaje.", "Could not transcribe. Check your microphone and connection, or type your message."));
      cancel();
    };
    recognition.onend = () => {
      if (active.current !== recognition) return;
      active.current = null;
      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = null;
      setRecording(false);
    };
    active.current = recognition;
    setRecording(true);
    try { recognition.start(); } catch {
      cancel();
      setError(tr("No se pudo iniciar el micrófono. Puedes escribir el mensaje.", "Could not start the microphone. You can type your message."));
    }
  };
  return {
    recording, supported, error, toggle,
    label: recording ? tr("Detener dictado", "Stop dictation") : tr("Dictar mensaje", "Dictate message"),
    status: recording ? tr("Escuchando… El texto aparece en el mensaje. Detén el dictado y revísalo antes de enviar.", "Listening… Text appears in your message. Stop dictation and review before sending.") : "",
    unsupported: tr("El dictado no está disponible en este navegador. Puedes escribir el mensaje.", "Dictation is unavailable in this browser. You can type your message."),
    edit: (text: string) => { cancel(); onChange(text); },
  };
}
