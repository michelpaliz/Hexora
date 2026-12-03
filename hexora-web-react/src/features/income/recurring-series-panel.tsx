import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n";

/** Selected-series summary; the owning workflow retains all mutation guards. */
export function RecurringSeriesPanel({
  name,
  client,
  status,
  frequency,
  nextRun,
  onClose,
  children,
}: {
  name: string;
  client: string;
  status: string;
  frequency: string;
  nextRun: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { locale } = useLocale();
  const es = locale === "es";
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    const element = dialog.current;
    return () => {
      element?.close();
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="recurring-series-panel"
      aria-label={name}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={es ? "Volver a las series" : "Back to series"}
          title={es ? "Volver a las series" : "Back to series"}
        >
          <ArrowLeft size={20} />
        </Button>
        <h2>{name}</h2>
      </header>
      <div className="recurring-panel-content">
        <div className="recurring-panel-identity">
          <Repeat2 size={24} aria-hidden="true" />
          <div>
            {client && <strong>{client}</strong>}
            <span className="status-badge recurring-series-status">
              {status}
            </span>
          </div>
        </div>
        <dl>
          <div>
            <dt>{es ? "Frecuencia" : "Frequency"}</dt>
            <dd>{frequency}</dd>
          </div>
          <div>
            <dt>{es ? "Próxima ejecución" : "Next run"}</dt>
            <dd>{nextRun}</dd>
          </div>
        </dl>
        {children}
      </div>
    </dialog>
  );
}
