import { confirmMessage } from "@/components/confirmation";
import { useId } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { entityId } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  parseEntries,
  parseWorkers,
  timeEntryPayload,
  type Worker,
} from "./contracts";
export const hoursDraftKey = (workerId: string, month: string) =>
  `hours:${workerId}:${month}`;
export function TimeEntryEditor({
  worker,
  month,
  allowed,
}: {
  worker: Worker;
  month: string;
  allowed: boolean;
}) {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const es = locale === "es";
  const scope = `${entityId(user)}:${entityId(business)}`,
    key = hoursDraftKey(worker.id, month);
  const draft = useWorkspace((s) => s.workerDrafts[key]);
  const cache = useQueryClient();
  const formId = useId();
  if (!draft?.values.mode || !allowed) return null;
  const values = draft.values;
  const patch = (p: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setWorkerDraft(key, p);
  };
  const disabled = draft.busy || draft.uncertain;
  async function save() {
    if (
      !allowed ||
      useWorkspace.getState().workerDrafts[key]?.busy ||
      draft?.uncertain
    )
      return;
    let body: Record<string, unknown>;
    try {
      if (values.mode === "advance") {
        if (
          !/^\d+(\.\d+)?$/.test(values.advanceAmount) ||
          !Number.isFinite(Number(values.advanceAmount))
        )
          throw new Error();
        body = { advanceAmount: Number(values.advanceAmount), month };
      } else body = timeEntryPayload(values, worker.id);
    } catch {
      patch({
        message: es
          ? "Revisa las fechas, el descanso y los importes."
          : "Check the dates, break and amounts.",
      });
      return;
    }
    if (!(await confirmMessage(es ? "¿Guardar estos cambios?" : "Save these changes?", "save")))
      return;
    patch({ busy: true, message: "" });
    const base = `/groups/${encodeURIComponent(entityId(business))}/time-tracking`;
    try {
      const result = await api.request(
        values.mode === "advance"
          ? `${base}/workers/${encodeURIComponent(worker.id)}`
          : `${base}/time-entries${values.id ? `/${encodeURIComponent(values.id)}` : ""}`,
        {
          method: values.mode === "advance" || values.id ? "PUT" : "POST",
          body,
        },
      );
      if (values.mode === "advance") {
        const [saved] = parseWorkers([result], entityId(business));
        if (
          saved.id !== worker.id ||
          saved.advanceAmount !== body.advanceAmount
        )
          throw new Error("Worker advance acknowledgement mismatch");
      } else {
        const [saved] = parseEntries([result], entityId(business), worker.id);
        if (!saved.id || (values.id && saved.id !== values.id))
          throw new Error("Entry identity mismatch");
      }
      patch({ busy: false, dirty: false, values: {}, message: "" });
      await cache.invalidateQueries({
        queryKey: ["business", scope, "worker-hours"],
      });
      await cache.invalidateQueries({
        queryKey: ["business", scope, "workers"],
      });
    } catch (error) {
      const uncertain = !(
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: t(uncertain ? "workersUncertain" : "workersFailed"),
      });
    }
  }
  return (
    <form
      className="worker-editor hours-entry-editor"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h3>
        {values.mode === "advance"
          ? t("workersAdvance")
          : values.id
            ? es
              ? "Editar registro"
              : "Edit entry"
            : es
              ? "Añadir horas"
              : "Add hours"}
      </h3>
      <fieldset disabled={disabled}>
        {(values.mode === "advance"
          ? [["advanceAmount", t("workersAdvance"), "number"]]
          : [
              ["startedAt", es ? "Inicio" : "Start", "datetime-local"],
              ["endedAt", es ? "Fin" : "End", "datetime-local"],
              [
                "breakMinutes",
                es ? "Descanso (minutos)" : "Break (minutes)",
                "number",
              ],
            ]
        ).map(([field, label, type]) => (
          <label key={field} htmlFor={`${formId}-${field}`}>
            {label}
            <input
              id={`${formId}-${field}`}
              required
              type={type}
              min={type === "number" ? 0 : undefined}
              step="any"
              value={values[field] || ""}
              onChange={(e) =>
                patch({
                  values: { ...values, [field]: e.target.value },
                  dirty: true,
                  message: "",
                })
              }
            />
          </label>
        ))}
        {values.mode !== "advance" && (
          <label className="worker-full-field" htmlFor={`${formId}-notes`}>
            {es ? "Notas" : "Notes"}
            <textarea
              id={`${formId}-notes`}
              maxLength={1000}
              value={values.notes || ""}
              onChange={(e) =>
                patch({
                  values: { ...values, notes: e.target.value },
                  dirty: true,
                })
              }
            />
          </label>
        )}
      </fieldset>
      {draft.message && <p role="status">{draft.message}</p>}
      <div className="actions">
        <Button disabled={disabled} type="submit">
          {t("save")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={draft.busy || draft.uncertain}
          onClick={async () => {
            if (
              !draft.dirty ||
              (await confirmMessage(es ? "¿Descartar los cambios?" : "Discard changes?", "discard"))
            )
              patch({ values: {}, dirty: false, message: "" });
          }}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
