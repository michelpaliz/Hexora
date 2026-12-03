import { confirmMessage } from "@/components/confirmation";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { exportPayload, exportRunning, parseExport } from "./action-contracts";
import "@/components/catalog-editor.css";

export function TelegramExport({
  scope,
  userId,
  accountId,
  chatId,
  title,
  onClose,
}: {
  scope: string;
  userId: string;
  accountId: string;
  chatId: string;
  title: string;
  onClose: () => void;
}) {
  const { locale, t } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const key = JSON.stringify(["telegramExport", accountId, chatId]);
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const values = draft?.values ?? {};
  const patch = (p: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(key, p);
  };
  const change = (name: string, value: string) =>
    patch({ values: { ...values, [name]: value }, dirty: true, message: "" });
  const referenceKey = `hexora.react.telegram.export.${scope}.${accountId}.${chatId}`;
  const remember = (jobId?: string) => {
    try {
      if (jobId) sessionStorage.setItem(referenceKey, jobId);
      else sessionStorage.removeItem(referenceKey);
    } catch {
      /* Memory-only fallback. */
    }
  };
  useEffect(() => {
    try {
      const jobId = sessionStorage.getItem(referenceKey);
      if (jobId && !useWorkspace.getState().incomeDrafts[key]?.values.jobId)
        patch({
          values: {
            ...(useWorkspace.getState().incomeDrafts[key]?.values || {}),
            jobId,
          },
        });
    } catch {
      /* Memory-only fallback. */
    }
  }, [referenceKey]);
  const cache = useQueryClient();
  const jobKey = [
    "business",
    scope,
    "telegram",
    accountId,
    chatId,
    "export",
    values.jobId,
  ];
  const job = useQuery({
    queryKey: jobKey,
    enabled: !!values.jobId,
    queryFn: async ({ signal }) =>
      parseExport(
        await api.request(
          `/telegram/exports/${encodeURIComponent(values.jobId)}`,
          { signal },
        ),
        userId,
        accountId,
        chatId,
        values.jobId,
      ),
    retry: false,
    refetchInterval: (q) =>
      !q.state.error && exportRunning(q.state.data?.status) ? 2000 : false,
  });
  const dialog = useRef<HTMLDialogElement>(null);
  const download = useRef<AbortController | null>(null);
  const urls = useRef(new Set<string>());
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement;
    el.showModal();
    return () => {
      el.close();
      opener?.focus();
      download.current?.abort();
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  const busy = !!draft?.busy;
  const blocked = busy || !!draft?.uncertain || !!values.jobId;
  async function start() {
    const current = useWorkspace.getState().incomeDrafts[key];
    if (
      lock.current ||
      current?.busy ||
      current?.uncertain ||
      current?.values.jobId
    )
      return;
    let body;
    try {
      body = exportPayload(values, accountId, chatId);
    } catch {
      patch({
        message: tr(
          "Revisa las fechas y el límite de mensajes.",
          "Check the dates and message limit.",
        ),
      });
      return;
    }
    lock.current = true;
    patch({ busy: true, message: "" });
    try {
      const saved = parseExport(
        await api.request("/telegram/exports", { method: "POST", body }),
        userId,
        accountId,
        chatId,
      );
      if (useWorkspace.getState().scope !== scope) return;
      remember(saved.id);
      cache.setQueryData([...jobKey.slice(0, -1), saved.id], saved);
      patch({
        busy: false,
        dirty: false,
        values: { ...values, jobId: saved.id },
      });
    } catch (error) {
      const uncertain =
        !(error instanceof ApiError) ||
        error.status >= 500 ||
        error.status === 408;
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "No se pudo confirmar la creación. No repitas la exportación: podría seguir ejecutándose en el servidor.",
              "Creation could not be confirmed. Do not repeat the export: it may be running on the server.",
            )
          : tr(
              "No se pudo iniciar la exportación. Revisa las opciones y vuelve a intentarlo.",
              "Unable to start the export. Check the options and try again.",
            ),
      });
    } finally {
      lock.current = false;
    }
  }
  async function cancel() {
    if (
      !job.data ||
      lock.current ||
      !(await confirmMessage(tr("¿Cancelar esta exportación?", "Cancel this export?"), "cancelExport"))
    )
      return;
    lock.current = true;
    patch({ busy: true, message: "" });
    try {
      const saved = parseExport(
        await api.request(
          `/telegram/exports/${encodeURIComponent(job.data.id)}/cancel`,
          { method: "POST" },
        ),
        userId,
        accountId,
        chatId,
        job.data.id,
      );
      if (useWorkspace.getState().scope === scope)
        cache.setQueryData(jobKey, saved);
      patch({ busy: false });
    } catch {
      patch({
        busy: false,
        message: tr(
          "No se pudo confirmar la cancelación. Actualiza el estado.",
          "Cancellation could not be confirmed. Refresh the status.",
        ),
      });
      void job.refetch();
    } finally {
      lock.current = false;
    }
  }
  async function saveArchive() {
    if (!job.data || downloading) return;
    const controller = new AbortController();
    download.current = controller;
    setDownloading(true);
    setDownloadError(false);
    try {
      const blob = await api.request<Blob>(
        `/telegram/exports/${encodeURIComponent(job.data.id)}/download`,
        { download: true, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      urls.current.add(url);
      const link = document.createElement("a");
      link.href = url;
      link.download = (
        job.data.output?.archiveName || `telegram-${job.data.id}.zip`
      ).replace(/[\\/\u0000-\u001f]/g, "_");
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }, 1000);
    } catch {
      if (!controller.signal.aborted) setDownloadError(true);
    } finally {
      if (!controller.signal.aborted) setDownloading(false);
    }
  }
  const statuses = {
    queued: tr("En cola", "Queued"),
    running: tr("Exportando", "Exporting"),
    cancel_requested: tr("Cancelación solicitada", "Cancellation requested"),
    cancelled: tr("Cancelada", "Cancelled"),
    completed: tr("Completada", "Completed"),
    failed: tr("Fallida", "Failed"),
  };
  return (
    <dialog
      ref={dialog}
      className="record-editor telegram-export"
      aria-labelledby="telegram-export-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2 id="telegram-export-title">{tr("Exportar chat", "Export chat")}</h2>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          {t("close")}
        </Button>
      </header>
      <p>
        <strong>{title}</strong>
      </p>
      <p>
        {tr(
          "Exporta el chat completo con estos filtros, incluidos todos sus temas. El proceso continúa en el servidor al cerrar esta ventana.",
          "Export the whole chat with these filters, including all its topics. Processing continues on the server when this window is closed.",
        )}
      </p>
      {!values.jobId && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void start();
          }}
        >
          <fieldset disabled={blocked} className="telegram-export-fields">
            <label>
              {tr("Desde", "From")}
              <input
                type="date"
                value={values.from || ""}
                onChange={(e) => change("from", e.target.value)}
              />
            </label>
            <label>
              {tr("Hasta (incluido)", "Through (inclusive)")}
              <input
                type="date"
                min={values.from || undefined}
                value={values.to || ""}
                onChange={(e) => change("to", e.target.value)}
              />
            </label>
            <label>
              {tr("Límite de mensajes", "Message limit")}
              <input
                required
                type="number"
                min="1"
                step="1"
                value={values.limit ?? "10000"}
                onChange={(e) => change("limit", e.target.value)}
              />
            </label>
            <label>
              {tr("Formato", "Format")}
              <select
                value={values.format || "json"}
                onChange={(e) => change("format", e.target.value)}
              >
                <option value="json">JSON</option>
                <option value="jsonl">JSONL</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={values.media === "true"}
                onChange={(e) => change("media", String(e.target.checked))}
              />
              {tr("Solo multimedia", "Media only")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={values.documents === "true"}
                onChange={(e) => change("documents", String(e.target.checked))}
              />
              {tr("Solo documentos", "Documents only")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={values.files !== "false"}
                onChange={(e) => change("files", String(e.target.checked))}
              />
              {tr("Incluir archivos en el ZIP", "Include files in ZIP")}
            </label>
          </fieldset>
          <Button type="submit" disabled={blocked}>
            {busy ? t("loading") : tr("Iniciar exportación", "Start export")}
          </Button>
        </form>
      )}
      {values.jobId && (
        <section aria-live="polite">
          {job.isPending && <p>{t("loading")}</p>}
          {job.isError && <p role="alert">{t("error")}</p>}
          {job.data && (
            <>
              <h3>{statuses[job.data.status]}</h3>
              <dl className="telegram-export-stats">
                {[
                  [
                    tr("Mensajes revisados", "Messages scanned"),
                    job.data.progress.messagesScanned,
                  ],
                  [
                    tr("Mensajes exportados", "Messages exported"),
                    job.data.progress.messagesExported,
                  ],
                  [
                    tr("Archivos descargados", "Files downloaded"),
                    job.data.progress.filesDownloaded,
                  ],
                  [
                    tr("Archivos fallidos", "Files failed"),
                    job.data.progress.filesFailed,
                  ],
                ].map(([label, count]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{count}</dd>
                  </div>
                ))}
              </dl>
              {job.data.error?.message && (
                <p role="alert">{job.data.error.message}</p>
              )}
              {job.data.status === "completed" && (
                <Button
                  disabled={downloading}
                  onClick={() => void saveArchive()}
                >
                  {tr("Descargar ZIP", "Download ZIP")}
                </Button>
              )}
              {["queued", "running"].includes(job.data.status) && (
                <Button
                  variant="ghost"
                  data-destructive="true"
                  disabled={busy}
                  onClick={() => void cancel()}
                >
                  {tr("Cancelar exportación", "Cancel export")}
                </Button>
              )}
              {!exportRunning(job.data.status) && (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    remember();
                    patch({
                      values: { ...values, jobId: "" },
                      message: "",
                      uncertain: false,
                    });
                  }}
                >
                  {tr("Nueva exportación", "New export")}
                </Button>
              )}
            </>
          )}
          <Button
            variant="ghost"
            disabled={job.isFetching || busy}
            onClick={() => void job.refetch()}
          >
            {t("refresh")}
          </Button>
        </section>
      )}
      {draft?.message && <p role="alert">{draft.message}</p>}
      {downloadError && (
        <p role="alert">
          {tr(
            "No se pudo descargar el archivo. Vuelve a intentarlo.",
            "Unable to download the archive. Try again.",
          )}
        </p>
      )}
    </dialog>
  );
}
