import { confirmMessage } from "@/components/confirmation";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  serviceColors,
  servicePayload,
  serviceSchema,
  type Service,
} from "./contracts";
export const serviceDraftKey = "serviceEditor";
export function ServiceEditor({
  onSaved,
}: {
  onSaved: (service: Service) => void;
}) {
  const { business, canRead } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const draft = useWorkspace((s) => s.incomeDrafts[serviceDraftKey]);
  const values = draft?.values || {};
  const dialog = useRef<HTMLDialogElement>(null);
  const cache = useQueryClient();
  const blocked = !!(draft?.busy || draft?.uncertain);
  const patch = (
    p: Parameters<
      ReturnType<typeof useWorkspace.getState>["setIncomeDraft"]
    >[1],
  ) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(serviceDraftKey, p);
  };
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      opener?.focus();
    };
  }, []);
  async function close() {
    if (draft?.busy) return;
    if (draft?.uncertain) {
      patch({ values: { ...values, open: "false" } });
      return;
    }
    if (draft?.dirty && !(await confirmMessage(t("docLeave"), "discard"))) return;
    patch({ values: {}, dirty: false, message: "" });
  }
  const change = (key: string, value: string) =>
    patch({ values: { ...values, [key]: value }, dirty: true, message: "" });
  async function save() {
    const current = useWorkspace.getState().incomeDrafts[serviceDraftKey];
    if (!canRead || current?.busy || current?.uncertain) return;
    let payload: ReturnType<typeof servicePayload>;
    try {
      payload = servicePayload(values);
    } catch {
      patch({
        message: tr(
          "Indica un nombre y una duración válida en minutos enteros, o déjala vacía.",
          "Enter a name and a valid whole-minute duration, or leave duration blank.",
        ),
      });
      return;
    }
    patch({ busy: true, message: "" });
    try {
      if (values.id) {
        const existing = serviceSchema.parse(
          await api.request(`/services/${encodeURIComponent(values.id)}`),
        );
        if (existing.groupId !== groupId || existing.id !== values.id)
          throw new Error("Scope mismatch");
      }
      if (useWorkspace.getState().scope !== scope) return;
      const saved = serviceSchema.parse(
        await api.request(
          values.id
            ? `/services/${encodeURIComponent(values.id)}`
            : "/services",
          {
            method: values.id ? "PATCH" : "POST",
            body: { ...payload, ...(!values.id ? { groupId } : {}) },
          },
        ),
      );
      if (
        saved.groupId !== groupId ||
        (values.id && saved.id !== values.id) ||
        (payload.workEnvironment &&
          saved.workEnvironment !== payload.workEnvironment) ||
        saved.weatherSensitive !== payload.weatherSensitive ||
        saved.name !== payload.name ||
        saved.defaultMinutes !== payload.defaultMinutes ||
        saved.isActive !== payload.isActive ||
        saved.color?.toLowerCase() !== payload.color.toLowerCase()
      )
        throw new Error("Service response mismatch");
      if (useWorkspace.getState().scope !== scope) return;
      patch({
        values: {},
        busy: false,
        dirty: false,
        message: tr("Servicio guardado.", "Service saved."),
      });
      void cache.invalidateQueries({
        queryKey: ["business", scope, "services"],
      });
      onSaved(saved);
    } catch (error) {
      const uncertain = !(
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "No se pudo confirmar el guardado. Conservamos los datos; revisa los servicios antes de repetir.",
              "The save could not be confirmed. Your input is retained; check services before trying again.",
            )
          : error instanceof ApiError && error.status === 409
            ? tr(
                "Ya existe un servicio con ese nombre. Elige otro nombre.",
                "A service with this name already exists. Choose another name.",
              )
            : t("error"),
      });
    }
  }
  return (
    <dialog
      ref={dialog}
      className="service-editor"
      aria-labelledby="service-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <header className="page-heading">
          <div>
            <h2 id="service-editor-title">
              {tr(
                values.id ? "Editar servicio" : "Añadir servicio",
                values.id ? "Edit service" : "Add service",
              )}
            </h2>
            <p>
              {tr(
                "Define el servicio para organizar el trabajo del negocio.",
                "Define the service to organize your business’s work.",
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            disabled={!!draft?.busy}
            onClick={close}
          >
            {tr("Cerrar", "Close")}
          </Button>
        </header>
        <fieldset disabled={blocked || !canRead}>
          <label>
            {tr("Nombre del servicio", "Service name")}
            <input
              autoFocus
              required
              value={values.name || ""}
              onChange={(e) => change("name", e.target.value)}
              placeholder={tr(
                "Ej. Mantenimiento de jardín",
                "e.g. Garden maintenance",
              )}
            />
          </label>
          <div className="service-editor-grid">
            <label>
              {tr(
                "Duración predeterminada (minutos)",
                "Default duration (minutes)",
              )}
              <input
                aria-label={tr(
                  "Duración predeterminada (minutos)",
                  "Default duration (minutes)",
                )}
                inputMode="numeric"
                type="number"
                min="0"
                step="1"
                value={values.minutes || ""}
                onChange={(e) => change("minutes", e.target.value)}
              />
              <small>
                {tr(
                  "Opcional. Puedes definirla al programar el trabajo.",
                  "Optional. You can set it when scheduling the work.",
                )}
              </small>
            </label>
            <label>
              {t("environment")}
              <select
                aria-label={t("environment")}
                value={values.environment || "indoor"}
                onChange={(e) => change("environment", e.target.value)}
              >
                {values.environment === "unspecified" && (
                  <option value="unspecified" disabled>
                    {tr("Sin especificar", "Unspecified")}
                  </option>
                )}
                {["indoor", "outdoor", "mixed"].map((v) => (
                  <option key={v} value={v}>
                    {t(v as "indoor")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="service-toggle">
            <input
              type="checkbox"
              checked={values.weather === "true"}
              onChange={(e) => change("weather", String(e.target.checked))}
            />
            <span>
              {t("weatherSensitive")}
              <small>
                {tr(
                  "Incluye el servicio en las alertas meteorológicas operativas.",
                  "Include this service in operational weather warnings.",
                )}
              </small>
            </span>
          </label>
          <fieldset className="service-colors">
            <legend>{tr("Color del servicio", "Service color")}</legend>
            {[
              ...new Set([values.color || serviceColors[0], ...serviceColors]),
            ].map((color) => (
              <button
                type="button"
                key={color}
                style={{ backgroundColor: color }}
                aria-label={`${tr("Color", "Color")} ${color}`}
                aria-pressed={values.color === color}
                onClick={() => change("color", color)}
              >
                {values.color === color ? "✓" : ""}
              </button>
            ))}
            <label>{tr("Color personalizado", "Custom color")}<input type="color" aria-label={tr("Color personalizado", "Custom color")} value={values.color?.length === 4 ? "#" + values.color.slice(1).split("").map(c => c + c).join("") : values.color || serviceColors[0]} onChange={e => change("color", e.target.value)}/></label>
          </fieldset>
          <label className="service-toggle">
            <input
              type="checkbox"
              checked={values.active !== "false"}
              onChange={(e) => change("active", String(e.target.checked))}
            />
            <span>
              {tr("Servicio activo", "Active service")}
              <small>
                {tr(
                  "Disponible para nuevas asignaciones.",
                  "Available for new assignments.",
                )}
              </small>
            </span>
          </label>
        </fieldset>
        {draft?.message && <p role="alert">{draft.message}</p>}
        <footer className="service-editor-footer">
          <Button
            type="button"
            variant="ghost"
            disabled={!!draft?.busy}
            onClick={close}
          >
            {tr("Cancelar", "Cancel")}
          </Button>
          <Button
            type="submit"
            disabled={blocked || !canRead || !values.name?.trim()}
          >
            {draft?.busy
              ? t("loading")
              : tr(
                  values.id ? "Guardar cambios" : "Añadir servicio",
                  values.id ? "Save changes" : "Add service",
                )}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
