import {
  CheckCircle2,
  History,
  LoaderCircle,
  Mail,
  Send,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n";

export function SendingProgress({
  jobs,
  ids,
  invoiceCount,
  busy,
  preparing,
  selectionCount,
  selectionInvoices,
  canReview,
  showResult,
  onReview,
  onHistory,
  onAttention,
}: {
  jobs: Record<string, string>;
  ids: string[];
  invoiceCount?: number;
  busy: boolean;
  preparing: boolean;
  selectionCount: number;
  selectionInvoices: number;
  canReview: boolean;
  showResult: boolean;
  onReview: () => void;
  onHistory: () => void;
  onAttention: () => void;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const sent = ids.filter((id) => jobs[id] === "sent").length;
  const failed = ids.filter((id) => jobs[id] === "failed").length;
  const uncertain = ids.filter((id) => jobs[id] === "uncertain").length;
  const processed = sent + failed + uncertain,
    remaining = Math.max(0, ids.length - processed);
  const active = busy || preparing;
  const showProgress =
    active || (showResult && ids.length > 0 && selectionCount === 0);
  const issues = failed > 0 || uncertain > 0 || (!busy && remaining > 0);
  const title = preparing
    ? tr("Preparando revisión…", "Preparing review…")
    : busy
      ? tr("Enviando facturas…", "Sending invoices…")
      : uncertain || remaining
        ? tr("Envío pendiente de comprobar", "Sending needs verification")
        : failed
          ? tr("Completado con incidencias", "Completed with issues")
          : tr("Envío completado", "Sending completed");
  const Icon = active ? LoaderCircle : issues ? TriangleAlert : CheckCircle2;
  return (
    <footer
      className="sending-footer workspace-actions"
      data-progress={showProgress}
      data-outcome={active ? "active" : issues ? "issues" : "success"}
      data-toast-avoid
      aria-label={tr("Estado del envío", "Sending status")}
    >
      {showProgress ? (
        <>
          <div
            className="sending-progress-heading"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <Icon
              size={22}
              className={
                active
                  ? "sending-progress-icon is-active"
                  : "sending-progress-icon"
              }
            />
            <div>
              <strong>{title}</strong>
              {!preparing && (
                <span className="sr-only">
                  {" "}
                  · {sent} {tr("enviados", "sent")} · {failed}{" "}
                  {tr("errores", "errors")} · {uncertain}{" "}
                  {tr("por comprobar", "to verify")}
                </span>
              )}
              <p>
                {preparing
                  ? `${selectionCount} ${tr("clientes", "customers")} · ${selectionInvoices} ${tr("facturas", "invoices")}`
                  : `${processed} ${tr("de", "of")} ${ids.length} ${tr("correos procesados", "emails processed")}${invoiceCount !== undefined ? ` · ${invoiceCount} ${tr("facturas", "invoices")}` : ""}`}
              </p>
            </div>
            {busy && ids.length > 0 && (
              <strong className="sending-progress-percent">
                {Math.round((processed / ids.length) * 100)}%
              </strong>
            )}
          </div>
          {active && (
            <progress
              className="sending-progress-track"
              aria-label={tr("Progreso del envío", "Sending progress")}
              max={Math.max(ids.length, 1)}
              value={preparing ? undefined : processed}
            />
          )}
          {!preparing && (
            <div className="sending-progress-metrics">
              <span data-state="sent">
                {sent} {tr("enviados", "sent")}
              </span>
              {remaining > 0 && (
                <span>
                  {remaining} {tr("pendientes", "pending")}
                </span>
              )}
              {failed > 0 && (
                <span data-state="failed">
                  {failed} {tr("errores", "errors")}
                </span>
              )}
              {uncertain > 0 && (
                <span data-state="uncertain">
                  {uncertain} {tr("por comprobar", "to verify")}
                </span>
              )}
              {!active && (
                <span>
                  {uncertain
                    ? tr(
                        "Comprueba el historial antes de reintentar.",
                        "Check history before retrying.",
                      )
                    : tr(
                        "Enviado no confirma entrega.",
                        "Sent does not confirm delivery.",
                      )}
                </span>
              )}
            </div>
          )}
          {!active && (
            <div className="sending-progress-actions">
              {issues && (
                <Button variant="secondary" onClick={onAttention}>
                  <TriangleAlert size={16} />
                  {tr("Revisar errores", "Review errors")}
                </Button>
              )}
              <Button
                variant={issues ? "ghost" : "secondary"}
                onClick={onHistory}
              >
                <History size={16} />
                {tr("Ver historial", "View history")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="sending-selection">
            <Mail size={18} />
            <span>
              {selectionCount
                ? `${selectionCount} ${tr("clientes", "customers")} · ${selectionInvoices} ${tr("facturas", "invoices")}`
                : tr(
                    "Selecciona clientes para continuar",
                    "Select customers to continue",
                  )}
            </span>
          </div>
          <Button disabled={!canReview} onClick={onReview}>
            <Send size={18} />
            {tr("Revisar envío", "Review sending")}
          </Button>
        </>
      )}
    </footer>
  );
}
