import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CircleX,
  Info,
  LoaderCircle,
  TriangleAlert,
  X,
} from "lucide-react";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import {
  MAX_VISIBLE_TOASTS,
  toast,
  useToasts,
  type Toast,
  type ToastKind,
} from "./toast";
import "./toast.css";

const icons: Record<ToastKind, typeof Info> = {
  success: CheckCircle2,
  error: CircleX,
  warning: TriangleAlert,
  info: Info,
  loading: LoaderCircle,
};

/**
 * Distance from the bottom of the layout viewport to keep clear: a bottom
 * workspace bar, the on-screen keyboard, and any `[data-toast-avoid]` element
 * (chat composers, sticky action bars) occupying the lower part of the screen.
 */
function measureBottomInset() {
  const height = window.innerHeight;
  const vv = window.visualViewport;
  let inset = vv ? Math.max(0, height - (vv.offsetTop + vv.height)) : 0;
  const keyboard = inset;
  for (const el of document.querySelectorAll<HTMLElement>(
    ".global-bottom-bar, [data-toast-avoid]",
  )) {
    const rect = el.getBoundingClientRect();
    if (!rect.height || rect.bottom < height * 0.5 || rect.top < height * 0.5)
      continue;
    inset = Math.max(inset, height - rect.top, keyboard);
  }
  return Math.round(inset);
}

export function ToastViewport() {
  const { locale } = useLocale();
  const scope = useWorkspace((s) => s.scope);
  const toasts = useToasts((s) => s.toasts);
  const announcement = useToasts((s) => s.announcement);
  const [paused, setPaused] = useState(false);
  const [inset, setInset] = useState(0);
  const visible = toasts
    .filter((t) => t.scope === (scope || ""))
    .slice(-MAX_VISIBLE_TOASTS);

  // Toasts never outlive the business/session they were created in.
  useEffect(() => {
    useToasts.setState((s) => ({
      toasts: s.toasts.filter((t) => t.scope === (scope || "")),
    }));
  }, [scope]);

  useLayoutEffect(() => {
    if (!visible.length) return;
    const update = () => setInset(measureBottomInset());
    update();
    const vv = window.visualViewport;
    window.addEventListener("resize", update);
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("resize", update);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [visible.length]);

  return (
    <>
      <section
        className="toast-viewport"
        aria-label={locale === "es" ? "Avisos" : "Notifications"}
        style={{ "--toast-inset": `${inset}px` } as React.CSSProperties}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node))
            setPaused(false);
        }}
        hidden={!visible.length}
      >
        <ol>
          {visible.map((t) => (
            <ToastItem key={t.id} toast={t} paused={paused} />
          ))}
        </ol>
      </section>
      {/* Persistent live regions: success/info politely, errors assertively. */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        <span key={`p-${announcement.seq}`}>{announcement.polite}</span>
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        <span key={`a-${announcement.seq}`}>{announcement.assertive}</span>
      </div>
    </>
  );
}

function ToastItem({ toast: t, paused }: { toast: Toast; paused: boolean }) {
  const { locale } = useLocale();
  const Icon = icons[t.kind];
  const remaining = useRef(t.duration);
  const started = useRef(0);
  useEffect(() => {
    remaining.current = t.duration;
  }, [t.version, t.duration]);
  useEffect(() => {
    if (t.leaving || remaining.current == null || paused) return;
    started.current = Date.now();
    const timer = setTimeout(() => toast.dismiss(t.id), remaining.current);
    return () => {
      clearTimeout(timer);
      if (remaining.current != null)
        remaining.current = Math.max(
          1000,
          remaining.current - (Date.now() - started.current),
        );
    };
  }, [t.id, t.version, t.leaving, paused]);
  return (
    <li
      className="toast"
      data-kind={t.kind}
      data-leaving={t.leaving || undefined}
      data-motion="toast"
    >
      <Icon
        className="toast-icon"
        size={18}
        aria-hidden="true"
        data-spin={t.kind === "loading" || undefined}
      />
      <div className="toast-text">
        <strong>{t.title}</strong>
        {t.description && <p>{t.description}</p>}
        {t.action && (
          <button
            type="button"
            className="toast-action"
            onClick={t.action.onClick}
          >
            {t.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        className="toast-close"
        aria-label={locale === "es" ? "Cerrar aviso" : "Dismiss notification"}
        title={locale === "es" ? "Cerrar aviso" : "Dismiss notification"}
        onClick={() => toast.dismiss(t.id)}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </li>
  );
}
