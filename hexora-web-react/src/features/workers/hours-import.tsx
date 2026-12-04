import { confirmMessage } from "@/components/confirmation";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { entityId } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { parseHoursImport } from "./contracts";
export function HoursImport({
  workerId,
  month,
}: {
  workerId: string;
  month: string;
}) {
  const { business } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const es = locale === "es";
  const scope = `${entityId(user)}:${entityId(business)}`,
    key = `hours-import:${workerId}:${month}`;
  const base = `/groups/${encodeURIComponent(entityId(business))}/time-tracking`;
  const draft = useWorkspace((s) => s.workerDrafts[key]);
  const cache = useQueryClient();
  const patch = (p: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setWorkerDraft(key, p);
  };
  const preview = draft?.values.preview
    ? parseHoursImport(JSON.parse(draft.values.preview), workerId, month)
    : null;
  const blocked = draft?.busy || draft?.uncertain;
  async function upload(file?: File) {
    if (
      !file ||
      useWorkspace.getState().workerDrafts[key]?.busy ||
      draft?.uncertain
    )
      return;
    if (!/\.(xlsx|xls)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      patch({
        message: es
          ? "Selecciona un Excel de hasta 5 MB."
          : "Choose an Excel file up to 5 MB.",
      });
      return;
    }
    patch({ busy: true, values: {}, dirty: false, message: "" });
    const body = new FormData();
    body.set("file", file);
    body.set("workerId", workerId);
    body.set("month", month);
    try {
      const result = parseHoursImport(
        await api.request(`${base}/import-excel/preview`, {
          method: "POST",
          body,
        }),
        workerId,
        month,
      );
      patch({
        busy: false,
        dirty: true,
        values: { preview: JSON.stringify(result) },
      });
    } catch {
      patch({
        busy: false,
        message: es
          ? "No se pudo analizar el archivo. Revisa la plantilla y vuelve a intentarlo."
          : "Could not analyze the file. Check the template and try again.",
      });
    }
  }
  async function confirmImport() {
    if (
      !preview ||
      !preview.ok ||
      preview.invalidRowCount ||
      preview.entries.some(
        (e) =>
          e.issues.length ||
          !e.startedAt ||
          !e.endedAt ||
          !Number.isFinite(Date.parse(e.startedAt)) ||
          !Number.isFinite(Date.parse(e.endedAt)),
      ) ||
      !preview.entries.length ||
      useWorkspace.getState().workerDrafts[key]?.busy ||
      draft?.uncertain
    )
      return;
    if (
      !(await confirmMessage(es
          ? `¿Importar ${preview.entries.length} registros para este trabajador y mes?`
          : `Import ${preview.entries.length} entries for this worker and month?`, "import"))
    )
      return;
    patch({ busy: true, message: "" });
    try {
      const result = z
        .object({ importedCount: z.number().int().nonnegative() })
        .parse(
          await api.request(`${base}/import-excel/confirm`, {
            method: "POST",
            body: { workerId, month, entries: preview.entries },
          }),
        );
      patch({
        busy: false,
        dirty: false,
        values: {},
        message: es
          ? `${result.importedCount} registros importados.`
          : `${result.importedCount} entries imported.`,
      });
      await cache.invalidateQueries({
        queryKey: ["business", scope, "worker-hours"],
      });
    } catch (e) {
      const uncertain = !(
        e instanceof ApiError &&
        e.status >= 400 &&
        e.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: t(uncertain ? "workersUncertain" : "workersFailed"),
      });
    }
  }
  async function template() {
    if (useWorkspace.getState().workerDrafts[key]?.busy) return;
    patch({ busy: true, message: "" });
    try {
      const file = (await api.request(
        `${base}/import-excel/template?${new URLSearchParams({ month })}`,
        { download: true },
      )) as Blob;
      if (useWorkspace.getState().scope !== scope) return;
      const url = URL.createObjectURL(file),
        a = document.createElement("a");
      a.href = url;
      a.download = `hours-template-${month}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      patch({ busy: false });
    } catch {
      patch({ busy: false, message: t("error") });
    }
  }
  return (
    <details
      className="hours-import"
      open={preview != null || !!draft?.message}
    >
      <summary>{es ? "Importar Excel" : "Import Excel"}</summary>
      <p className="muted">
        {es
          ? "Descarga la plantilla, completa un único trabajador y revisa los registros antes de confirmar. Los registros existentes no se reemplazan."
          : "Download the template, fill in one worker and review the entries before confirming. Existing entries are not replaced."}
      </p>
      <div className="hours-actions">
        <Button
          variant="ghost"
          disabled={blocked}
          onClick={() => void template()}
        >
          {es ? "Descargar plantilla" : "Download template"}
        </Button>
        <label>
          {es ? "Archivo Excel" : "Excel file"}
          <input
            type="file"
            accept=".xlsx,.xls"
            disabled={blocked}
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {draft?.busy && <p role="status">{t("loading")}</p>}
      {draft?.message && <p role="status">{draft.message}</p>}
      {preview && (
        <>
          <p>
            {month} · {preview.timeZone} · {preview.entries.length}{" "}
            {es ? "registros" : "entries"}
          </p>
          {preview.warnings.map((w, i) => (
            <p role="status" key={i}>
              {w}
            </p>
          ))}
          <ul className="hours-import-rows">
            {preview.entries.map((entry, i) => (
              <li key={i}>
                {entry.rowNumber}. {entry.date} · {entry.startTime}–
                {entry.endTime} · {entry.breakMinutes}{" "}
                {es ? "min de descanso" : "min break"}
                {entry.notes && <p>{entry.notes}</p>}
                {entry.issues.map((issue, j) => (
                  <p role="alert" key={j}>
                    {issue}
                  </p>
                ))}
              </li>
            ))}
          </ul>
          <div className="hours-actions">
            <Button
              disabled={
                blocked ||
                !preview.ok ||
                !preview.entries.length ||
                !!preview.invalidRowCount ||
                preview.entries.some((e) => e.issues.length > 0)
              }
              onClick={() => void confirmImport()}
            >
              {es ? "Confirmar importación" : "Confirm import"}
            </Button>
            <Button
              variant="ghost"
              disabled={blocked}
              onClick={() => patch({ values: {}, dirty: false, message: "" })}
            >
              {t("cancel")}
            </Button>
          </div>
        </>
      )}
    </details>
  );
}
