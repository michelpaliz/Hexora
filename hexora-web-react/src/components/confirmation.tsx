import { useMotionDismiss } from "./motion/motion";
import { create } from "zustand";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Info,
  LoaderCircle,
  Save,
  Send,
  CheckCircle,
  type LucideIcon,
} from "lucide-react";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "./ui/button";
import "./confirmation.css";

type Options = {
  icon?: LucideIcon;
  title: string;
  description: string;
  information?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  dismissible?: boolean;
  /** Keep the dialog busy until the owning operation confirms success. Throw to keep it open. */
  onConfirm?: () => Promise<void>;
};
type Request = Options & {
  id: number;
  scope: string;
  resolve: (value: boolean) => void;
};
const useConfirmation = create<{ request?: Request }>(() => ({}));
let sequence = 0;
export function confirmAction(options: Options): Promise<boolean> {
  // Repeated clicks cannot queue duplicate writes. The active question owns focus.
  if (useConfirmation.getState().request) return Promise.resolve(false);
  return new Promise((resolve) =>
    useConfirmation.setState({
      request: {
        ...options,
        id: ++sequence,
        scope: useWorkspace.getState().scope || "",
        resolve,
      },
    }),
  );
}
function finish(request: Request, result: boolean) {
  if (useConfirmation.getState().request?.id !== request.id) return;
  useConfirmation.setState({ request: undefined });
  request.resolve(result);
}
export function ConfirmationViewport() {
  const request = useConfirmation((s) => s.request);
  const scope = useWorkspace((s) => s.scope);
  useEffect(() => {
    if (request && request.scope !== (scope || "")) finish(request, false);
  }, [scope, request]);
  useEffect(
    () => () => {
      const active = useConfirmation.getState().request;
      if (active) finish(active, false);
    },
    [],
  );
  return request ? (
    <ConfirmationDialog key={request.id} request={request} />
  ) : null;
}
function ConfirmationDialog({ request }: { request: Request }) {
  const { locale } = useLocale();
  const ref = useRef<HTMLDialogElement>(null),
    pending = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => {
      node.close();
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    const node = ref.current;
    if (busy) node?.focus();
    else if (document.activeElement === node)
      node?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [busy]);
  const dismiss = useMotionDismiss(ref, () => finish(request, false));
  const cancel = () => {
    if (!pending.current && request.dismissible !== false)
      dismiss();
  };
  const apply = async () => {
    if (pending.current || blocked) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await request.onConfirm?.();
      finish(request, true);
    } catch (e) {
      setBlocked(
        !!e &&
          typeof e === "object" &&
          "retryable" in e &&
          e.retryable === false,
      );
      setError(
        e instanceof Error
          ? e.message
          : locale === "es"
            ? "No se pudo completar la operación."
            : "The operation could not be completed.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const Icon = request.icon || (request.destructive ? AlertTriangle : Info);
  return (
    <dialog
      ref={ref}
      className="confirmation-dialog"
      aria-labelledby="confirmation-title"
      aria-describedby={
        request.information
          ? "confirmation-description confirmation-information"
          : "confirmation-description"
      }
      aria-busy={busy}
      tabIndex={-1}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      onKeyDown={(e) => {
        if (e.key === "Tab") {
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              "button:not(:disabled)",
            ),
          );
          const first = buttons[0],
            last = buttons.at(-1);
          if (!first) {
            e.preventDefault();
            e.currentTarget.focus();
          } else if (
            e.shiftKey &&
            (document.activeElement === first ||
              document.activeElement === e.currentTarget)
          ) {
            e.preventDefault();
            last!.focus();
          } else if (
            !e.shiftKey &&
            (document.activeElement === last ||
              document.activeElement === e.currentTarget)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }
      }}
    >
      <header>
        <Icon size={22} aria-hidden="true" />
        <h2 id="confirmation-title">{request.title}</h2>
      </header>
      <p id="confirmation-description">{request.description}</p>
      {request.information && (
        <p id="confirmation-information" className="confirmation-information">
          {request.information}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <Button
          type="button"
          variant="secondary"
          autoFocus
          disabled={busy || request.dismissible === false}
          onClick={cancel}
        >
          {request.cancelLabel || (locale === "es" ? "Cancelar" : "Cancel")}
        </Button>
        <Button
          type="button"
          data-destructive={request.destructive || undefined}
          disabled={busy || blocked}
          onClick={() => void apply()}
        >
          {busy && <LoaderCircle size={16} aria-hidden="true" />}
          {request.confirmLabel}
        </Button>
      </footer>
    </dialog>
  );
}

/** Migration adapter for existing localized questions; callers choose the action. */
export function confirmMessage(
  description: string,
  action:
    | "delete"
    | "discard"
    | "apply"
    | "save"
    | "send"
    | "issue"
    | "replace"
    | "continue"
    | "import"
    | "retry"
    | "newConversation"
    | "link"
    | "cancelExport" = "continue",
) {
  const es = document.documentElement.lang.startsWith("es");
  const labels = {
    delete: es ? "Eliminar" : "Delete",
    discard: es ? "Descartar cambios" : "Discard changes",
    apply: es ? "Aplicar propuesta" : "Apply proposal",
    save: es ? "Guardar cambios" : "Save changes",
    send: es ? "Confirmar envío" : "Confirm send",
    issue: es ? "Emitir documento" : "Issue document",
    replace: es ? "Sustituir" : "Replace",
    continue: es ? "Confirmar cambios" : "Confirm changes",
    import: es ? "Importar datos" : "Import data",
    retry: es ? "Reintentar envío" : "Retry send",
    newConversation: es ? "Iniciar conversación" : "Start conversation",
    link: es ? "Vincular transacción" : "Link transaction",
    cancelExport: es ? "Cancelar exportación" : "Cancel export",
  };
  return confirmAction({
    title: labels[action],
    description,
    confirmLabel: labels[action],
    icon:
      action === "save"
        ? Save
        : action === "send"
          ? Send
          : action === "apply"
            ? CheckCircle
            : undefined,
    destructive: action === "delete",
  });
}
