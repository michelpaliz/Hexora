import { confirmMessage } from "@/components/confirmation";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { parseWorkers, workerPayload, type Worker } from "./contracts";

export function WorkerEditor({
  worker,
  allowed,
  onSaved,
}: {
  worker?: Worker;
  allowed: boolean;
  onSaved: (worker: Worker) => void;
}) {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`,
    key = worker?.id || "create";
  const cache = useQueryClient();
  const draft = useWorkspace((s) => s.workerDrafts[key]);
  const initial = {
    displayName: worker?.displayName || "",
    alias: worker?.alias || "",
    roleTag: worker?.roleTag || "",
    externalId: worker?.externalId || "",
    notes: worker?.notes || "",
    defaultHourlyRate:
      worker?.defaultHourlyRate == null ? "" : String(worker.defaultHourlyRate),
    currency: worker?.currency || "",
    operationalRole: worker?.operationalRole || "worker",
    status: worker?.status || "active",
  };
  const values = draft?.values || initial;
  const patch = (
    value: Parameters<
      ReturnType<typeof useWorkspace.getState>["setWorkerDraft"]
    >[1],
  ) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setWorkerDraft(key, value);
  };
  async function save() {
    if (
      !allowed ||
      useWorkspace.getState().workerDrafts[key]?.busy ||
      draft?.uncertain
    )
      return;
    let body;
    try {
      body = workerPayload(values);
    } catch {
      patch({ message: t("workersInvalid") });
      return;
    }
    if (!(await confirmMessage(t("workersConfirm"), "continue"))) return;
    patch({ busy: true, message: "" });
    try {
      const [saved] = parseWorkers(
        [
          await api.request(
            `/groups/${encodeURIComponent(groupId)}/time-tracking/workers${worker ? `/${encodeURIComponent(worker.id)}` : ""}`,
            { method: worker ? "PUT" : "POST", body },
          ),
        ],
        groupId,
      );
      if (worker && saved.id !== worker.id)
        throw new Error("Worker identity mismatch");
      patch({ busy: false, dirty: false, message: t("workersSaved") });
      await cache.invalidateQueries({
        queryKey: ["business", scope, "workers"],
      });
      if (useWorkspace.getState().scope === scope) {
        if (!worker) patch({ values: initial, message: "" });
        onSaved(saved);
      }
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
      className="worker-editor"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2>{worker ? t("workersEdit") : t("workersAdd")}</h2>
      <fieldset disabled={!allowed || draft?.busy || draft?.uncertain}>
        {(
          [
            ["displayName", "workersName"],
            ["roleTag", "jobTitle"],
            ["alias", "workersAlias"],
            ["externalId", "externalReference"],
            ["defaultHourlyRate", "workersRate"],
            ["currency", "workersCurrency"],
          ] as const
        ).map(([field, label]) => (
          <label key={field}>
            {t(label)}
            <input
              value={values[field] || ""}
              required={field === "displayName"}
              inputMode={field === "defaultHourlyRate" ? "decimal" : undefined}
              maxLength={field === "currency" ? 3 : 200}
              onChange={(event) =>
                patch({
                  values: {
                    ...values,
                    [field]:
                      field === "currency"
                        ? event.target.value.toUpperCase()
                        : event.target.value,
                  },
                  dirty: true,
                  message: "",
                })
              }
            />
          </label>
        ))}
        <label>
          {t("operationalRole")}
          <select
            value={values.operationalRole}
            onChange={(e) =>
              patch({
                values: { ...values, operationalRole: e.target.value },
                dirty: true,
              })
            }
          >
            <option value="worker">{t("worker")}</option>
            <option value="supervisor">{t("supervisor")}</option>
          </select>
        </label>
        {worker && (
          <label>
            {t("status")}
            <select
              value={values.status}
              onChange={(e) =>
                patch({
                  values: { ...values, status: e.target.value },
                  dirty: true,
                })
              }
            >
              <option value="active">{t("active")}</option>
              <option value="archived">{t("archived")}</option>
            </select>
          </label>
        )}
        <label className="worker-full-field">
          {t("notes")}
          <textarea
            rows={3}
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
      </fieldset>
      {!worker && <p className="muted">{t("workersExternalHelp")}</p>}
      {draft?.message && <p role="status">{draft.message}</p>}
      <div className="actions">
        <Button
          type="submit"
          disabled={!allowed || !draft?.dirty || draft.busy || draft.uncertain}
        >
          {t(draft?.busy ? "loading" : "workersSave")}
        </Button>
        {draft?.dirty && !draft.busy && !draft.uncertain && (
          <Button
            type="button"
            variant="ghost"
            onClick={async () => {
              if ((await confirmMessage(t("docLeave"), "discard")))
                patch({ values: initial, dirty: false, message: "" });
            }}
          >
            {t("workersReset")}
          </Button>
        )}
      </div>
    </form>
  );
}
