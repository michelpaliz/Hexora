import { useEffect, useRef } from "react";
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
  useEffect(() => () => flight.current?.abort(), []);
  const patch = (data: Partial<NonNullable<typeof draft>>) => {
    if (same()) useWorkspace.getState().setIncomeDraft(key, data);
  };
  const update = (name: string, value: string) =>
    patch({ values: { ...current()?.values, [name]: value }, dirty: true });
  async function run(
    action: (signal: AbortSignal) => Promise<void>,
    retainDirty = false,
  ) {
    if (
      !access.canEdit ||
      flight.current ||
      current()?.busy ||
      current()?.uncertain
    )
      return;
    const controller = new AbortController();
    flight.current = controller;
    patch({ busy: true, message: "" });
    try {
      await action(controller.signal);
      if (same()) {
        patch({
          dirty: retainDirty || !!(current()?.values.mode && current()?.dirty),
          message: tr("Saved.", "Guardado."),
        });
        await cache.invalidateQueries({ queryKey: ["business", access.scope] });
      }
    } catch (e) {
      if (same()) {
        const uncertain = !(
          e instanceof ApiError &&
          e.status >= 400 &&
          e.status < 500
        );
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
                : e instanceof Error
                  ? e.message
                  : t("error"),
        });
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
    locked: !!(draft?.busy || draft?.uncertain),
    base: `/groups/${encodeURIComponent(access.groupId)}`,
  };
}
