import { confirmMessage } from "@/components/confirmation";
import { useAppendMotion } from "@/components/motion/motion";
import { guidedMessageText } from "./guided-message";
import { AssistantText } from "@/components/chat/assistant-text";
import { HexoraChatComposer } from "@/components/chat/hexora-chat-composer";
import "./ai-chat.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { replySchema, type Reply } from "./contracts";
import { Results } from "./results";
import { Sparkles, Plus, Info, ChartNoAxesCombined, Landmark } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";

type Turn = {
  role: "user" | "assistant";
  content: string;
  structured?: boolean;
  reply?: Reply;
};
export { replySchema } from "./contracts";
export default function AiChat() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const [submitted, setSubmitted] = useState("");
  const [showSession, setShowSession] = useState(false);
  const draft = useWorkspace((s) => s.aiDraft);
  const setDraft = useWorkspace((s) => s.setAiDraft);
  const client = useQueryClient();
  const sessionKey = ["business", `${entityId(user)}:${entityId(business)}`, "ai", "mode"];
  const session = useQuery({ queryKey: sessionKey, queryFn: () => ({ mode: "openQuestions" as "guided" | "openQuestions", id: crypto.randomUUID() }), enabled: false, initialData: () => ({mode: "openQuestions" as "guided" | "openQuestions", id: crypto.randomUUID()}), gcTime: Infinity });
  const mode = session.data.mode;
  const conversationId = session.data.id;
  function setMode(next: "guided" | "openQuestions") { client.setQueryData(sessionKey, { ...session.data, mode: next }); }
  const key = [
    "business",
    `${entityId(user)}:${entityId(business)}`,
    "ai",
    "session",
    mode,
  ];
  const conversation = useQuery<Turn[]>({
    queryKey: key,
    queryFn: () => [],
    enabled: false,
    initialData: [],
    gcTime: Infinity,
  });
  const turns = conversation.data ?? [];
  const messageList = useRef<HTMLOListElement>(null);
  useAppendMotion(messageList, turns.map((_,i) => String(i)), `${entityId(user)}:${entityId(business)}:${conversationId}:${mode}`);
  const flight = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [denied, setDenied] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(
    () => () => {
      flight.current?.abort();
    },
    [],
  );
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [turns.length, pending]);
  const latest = turns.at(-1)?.reply;
  const result = [...turns].reverse().find(turn => turn.reply?.table)?.reply;
  async function send(text = draft.trim(), label = text) {
    const message = text;
    if (!message || message.length > 4000 || flight.current || denied) return;
    const controller = new AbortController();
    flight.current = controller;
    setPending(true);
    setSubmitted(label);
    setError(false);
    const timeout = setTimeout(() => {
      controller.abort();
      flight.current = null;
      setPending(false);
      setError(true);
    }, 120_000);
    controller.signal.addEventListener("abort", () => clearTimeout(timeout), { once: true });
    try {
      const reply = replySchema.parse(
        await api.request("/insights/chat/auto", {
          method: "POST",
          signal: controller.signal,
          body: {
            groupId: entityId(business),
            message,
            interactionMode: mode,
            conversationId,
            history: turns
              .slice(-6)
              .map(({ role, content }) => ({ role, content })),
            days: 90,
            locale,
          },
        }),
      );
      if (controller.signal.aborted) return;
      const structured = Object.keys(reply).some(
        (k) => !["message", "content", "choices", "menu", "table", "tableQuery", "view"].includes(k),
      );
      client.setQueryData<Turn[]>(
        key,
        [
          ...turns,
          { role: "user", content: label },
          { role: "assistant", content: reply.message, structured, reply },
        ].slice(-80) as Turn[],
      );
      setDraft("");
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(true);
        setDenied(
          failure instanceof ApiError && [401, 403].includes(failure.status),
        );
      }
    } finally {
      clearTimeout(timeout);
      if (!controller.signal.aborted) {
        setPending(false);
        flight.current = null;
      }
    }
  }
  const active = turns.length > 0 || pending;
  async function newConversation() {
    const hasMessages = ["guided", "openQuestions"].some(m => (client.getQueryData<Turn[]>([...key.slice(0, -1), m])?.length || 0) > 0);
    if (pending || ((hasMessages || draft.trim()) && !(await confirmMessage(tr("¿Iniciar una nueva conversación? Se borrarán los mensajes temporales y el texto pendiente.", "Start a new conversation? Temporary messages and unsent text will be cleared."), "newConversation")))) return;
    for (const m of ["guided", "openQuestions"]) client.setQueryData([...key.slice(0, -1), m], []);
    client.setQueryData(sessionKey, {mode, id:crypto.randomUUID()});
    setDraft(""); setError(false); setSubmitted("");
  }
  const sessionExplanation = tr("Esta conversación es temporal. Se conserva al cambiar de pestaña, pero no se guarda en el historial de Hexora y se pierde al recargar o cerrar la sesión.", "This conversation is temporary. It stays when switching workspace tabs, but is not saved to Hexora history and is lost on reload or sign-out.");
  return <section className="assistant-workspace" data-active={active || undefined}>
    <header className="assistant-header">
      <span className="hexora-ai-identity" aria-hidden="true"><Sparkles size={20}/></span>
      <h1>{t("aiChat")}</h1>
      <Button variant="ghost" title={sessionExplanation} aria-label={tr("Información de la sesión: Sesión temporal", "Session information: Temporary session")} aria-expanded={showSession} aria-controls="assistant-session-info" onClick={() => setShowSession(!showSession)}><Info size={15}/><span>{tr("Sesión temporal", "Temporary session")}</span></Button>
      <Button variant="ghost" size="icon" disabled={pending} onClick={newConversation} title={tr("Nueva conversación", "New conversation")} aria-label={tr("Nueva conversación", "New conversation")}><Plus size={20}/></Button>
    </header>
    {showSession && <p id="assistant-session-info" className="assistant-session-info">{sessionExplanation}</p>}
    <div className="assistant-content" data-results={!!result || undefined}>
      <section className="assistant-conversation">
        {!active && <div className="assistant-welcome">
          <span className="hexora-ai-identity" aria-hidden="true"><Sparkles size={30}/></span>
          <h2>{tr("¿En qué puedo ayudarte?", "How can I help you?")}</h2>
          <p>{tr("Tu asistente inteligente para gestionar tu negocio.", "Your intelligent assistant for managing your business.")}</p>
          <span className="assistant-business">{business.name}</span>
        </div>}
        {active && <div className="assistant-scroll" tabIndex={0} role="region" aria-label={tr("Conversación", "Conversation")}>
          <ol ref={messageList} className="assistant-messages">
            {turns.map((turn, index) => <li data-motion-message={String(index)} className="assistant-message" data-own={turn.role === "user" || undefined} key={index}>
              <div className="assistant-message-heading">{turn.role === "assistant" && <Sparkles size={18} aria-hidden="true"/>}<strong>{turn.role === "user" ? t("aiYou") : t("aiChat")}</strong></div>
              {turn.role === "assistant" ? <AssistantText text={mode === "guided" && index === turns.length - 1 ? guidedMessageText(turn.content, turn.reply?.menu) : turn.content}/> : <p>{turn.content}</p>}
              {turn.structured && <div className="editing-surface"><p>{t("aiReview")}</p><a href={flutterUrl}>{t("legacy")} ↗</a></div>}
            </li>)}
            {pending && <li className="assistant-message" data-own="true"><strong>{t("aiYou")}</strong><p>{submitted}</p></li>}
          </ol>
          {pending && <p className="assistant-thinking" role="status"><Sparkles size={18} aria-hidden="true"/>{t("aiThinking")}</p>}
          <div ref={bottom}/>
        </div>}
        <div className="assistant-compose-area">
          {mode === "guided" && !turns.length && <div className="ai-options"><Button disabled={pending || denied} variant="secondary" onClick={() => void send("__back__:guided_root", t("aiStart"))}>{t("aiStart")}</Button></div>}
          {mode === "guided" && latest?.menu && <nav className="ai-options" aria-label={latest.menu.title}>
            <strong>{latest.menu.title}</strong>
            {latest.menu.backAction?.startsWith("__back__:") && <Button variant="ghost" disabled={pending || denied} onClick={() => void send(latest.menu!.backAction!, t("aiBack"))}>{t("aiBack")}</Button>}
            {latest.menu.options.filter(option => option.action.startsWith("__menu__:")).map(option => <Button key={option.action} variant="secondary" disabled={pending || denied} onClick={() => void send(option.action, option.label)}>{option.label} ›</Button>)}
          </nav>}
          {error && <p role="alert">{t(denied ? "aiAccess" : "aiFailure")}</p>}
          <HexoraChatComposer voice voiceContext={mode} value={draft} onChange={setDraft} onSend={() => void send()} disabled={pending || denied} label={t("aiQuestion")} sendLabel={t(error ? "retry" : "aiSend")}
            description={mode === "guided" ? tr("Elige una operación y sigue las opciones del asistente.", "Choose an operation and follow the assistant’s options.") : tr("Haz preguntas sobre los datos de tu negocio.", "Ask questions about your business data.")}
            controls={<select aria-label={tr("Cambiar modo", "Change mode")} disabled={pending} value={mode} onChange={e => setMode(e.target.value as "guided" | "openQuestions")}><option value="openQuestions">{t("aiAsk")}</option><option value="guided">{t("aiGuided")}</option></select>}/>
          {!active && mode === "openQuestions" && <div className="assistant-suggestions">
            <Button variant="ghost" disabled={denied} onClick={() => setDraft(tr("¿Cuánto he facturado este mes?", "How much have I invoiced this month?"))}><ChartNoAxesCombined size={20}/><span><strong>{tr("Analizar mi negocio", "Analyze my business")}</strong><small>{tr("Ingresos y resultados", "Income and results")}</small></span></Button>
            <Button variant="ghost" disabled={denied} onClick={() => setDraft(tr("Muéstrame los movimientos bancarios de este mes.", "Show me this month’s bank transactions."))}><Landmark size={20}/><span><strong>{tr("Consultar movimientos", "Explore transactions")}</strong><small>{tr("Información bancaria", "Banking information")}</small></span></Button>
          </div>}
          <small className="assistant-disclaimer">{t("aiWarning")}</small>
        </div>
      </section>
      {result && <Results key={`${mode}:${turns.length}`} reply={result} scope={`${entityId(user)}:${entityId(business)}`} groupId={entityId(business)}/>}
    </div>
  </section>;
}
