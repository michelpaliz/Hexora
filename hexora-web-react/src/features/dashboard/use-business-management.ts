import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { ApiError } from "@/services/api";
/** Scoped drafts use the shell's existing leave and uncertain-write guards. */
export function useBusinessManagement(key: string) {
  const access = useCalendarAccess(),
    cache = useQueryClient(),
    { locale, t } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const view = useWorkspace((s) => s.businessManagementViews[key]) || {};
  const setView = (field: string, value: string) => {
    if (same())
      useWorkspace
        .getState()
        .setBusinessManagementView(key, { [field]: value });
  };
  const current = () => useWorkspace.getState().incomeDrafts[key];
  const same = () => useWorkspace.getState().scope === access.scope;
  const flight = useRef<AbortController | null>(null);
  const [notice, setNotice] = useState<{
    message: string;
    tone: "success" | "warning" | "error";
  } | null>(null);
  useEffect(() => {
    setNotice(null);
    return () => flight.current?.abort();
  }, [access.scope]);
  const patch = (data: Partial<NonNullable<typeof draft>>) => {
    if (same()) useWorkspace.getState().setIncomeDraft(key, data);
  };
  const update = (name: string, value: string) =>
    patch({ values: { ...current()?.values, [name]: value }, dirty: true });
  async function run(
    action: (signal: AbortSignal) => Promise<void | { warning: string }>,
    retainDirty = false,
    successMessage = tr("Saved.", "Guardado."),
  ) {
    if (
      !access.canEdit ||
      !same() ||
      flight.current ||
      current()?.busy ||
      current()?.uncertain
    )
      return;
    const controller = new AbortController();
    flight.current = controller;
    setNotice(null);
    patch({ busy: true, message: "" });
    try {
      const result = await action(controller.signal);
      if (same()) {
        const message = result?.warning || successMessage;
        patch({
          dirty: retainDirty || !!(current()?.values.mode && current()?.dirty),
          message,
        });
        setNotice({ message, tone: result?.warning ? "warning" : "success" });
        await cache.invalidateQueries({ queryKey: ["business", access.scope] });
      }
    } catch (e) {
      if (same()) {
        const uncertain = !(
          e instanceof ApiError &&
          e.status >= 400 &&
          e.status < 500
        );
        const code = e instanceof ApiError ? e.code : undefined;
        const knownMessage =
          code === "INVITATION_ALREADY_PENDING"
            ? tr(
                "A pending invitation already exists. Review Invitations and use Resend if needed.",
                "Ya existe una invitación pendiente. Revisa Invitaciones y utiliza Reenviar si es necesario.",
              )
            : e instanceof ApiError && e.status === 429
              ? tr(
                  "Too many requests. Wait a few minutes before trying again.",
                  "Demasiadas solicitudes. Espera unos minutos antes de volver a intentarlo.",
                )
              : e instanceof ApiError && e.status === 403
                ? tr(
                    "You no longer have permission for this action. Refresh to review access.",
                    "Ya no tienes permiso para esta acción. Actualiza para revisar el acceso.",
                  )
                : e instanceof ApiError && e.status === 404
                  ? tr(
                      "This record is no longer available. Refresh the list.",
                      "Este registro ya no está disponible. Actualiza la lista.",
                    )
                  : undefined;
        patch({
          uncertain,
          message:
            e instanceof Error && e.message === "DELIVERY_FAILED"
              ? tr(
                  "Invitation saved, but email delivery failed. Review the invitation before resending.",
                  "Invitación guardada, pero falló el correo. Revisa la invitación antes de reenviarla.",
                )
              : uncertain
                ? tr(
                    "The result could not be confirmed. Refresh and review before trying again.",
                    "No se pudo confirmar el resultado. Actualiza y revisa antes de volver a intentarlo.",
                  )
                : knownMessage || (e instanceof Error ? e.message : t("error")),
        });
        setNotice({ message: current()?.message || t("error"), tone: "error" });
      }
    } finally {
      flight.current = null;
      patch({ busy: false });
    }
  }
  return {
    ...access,
    view,
    setView,
    locale,
    t,
    tr,
    draft,
    patch,
    update,
    run,
    notice,
    dismissNotice: () => setNotice(null),
    locked: !!(draft?.busy || draft?.uncertain),
    base: `/groups/${encodeURIComponent(access.groupId)}`,
  };
}
