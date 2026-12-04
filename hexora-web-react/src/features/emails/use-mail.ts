import { confirmMessage } from "@/components/confirmation";
import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { entityId } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
export function useMail() {
  const { business } = useBusiness(),
    { user } = useSession(),
    { locale, t } = useLocale();
  const groupId = entityId(business),
    userId = entityId(user),
    scope = `${userId}:${groupId}`;
  return {
    groupId,
    userId,
    scope,
    locale,
    t,
    text: (en: string, es: string) => (locale.startsWith("es") ? es : en),
    params: new URLSearchParams({ groupId }).toString(),
  };
}
export function useMailDraft(name: string) {
  const ctx = useMail(),
    key = `mail:${name}`,
    cache = useQueryClient(),
    lock = useRef(false);
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const values = draft?.values ?? {};
  const set = (patch: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === ctx.scope)
      useWorkspace.getState().setIncomeDraft(key, patch);
  };
  const change = (patch: Record<string, string>) =>
    set({
      values: {
        ...useWorkspace.getState().incomeDrafts[key]?.values,
        ...patch,
      },
      dirty: true,
      message: undefined,
    });
  const reset = (values: Record<string, string> = {}) =>
    set({
      values,
      dirty: false,
      busy: false,
      uncertain: false,
      message: undefined,
    });
  const discard = async () =>
    !draft?.busy &&
    (!(draft?.dirty || draft?.uncertain) || (await confirmMessage(ctx.t("docLeave"), "discard")));
  async function run(
    work: () => Promise<void>,
    success?: string,
    preserveDirty = false,
    uncertaintyLocks = true,
  ) {
    if (lock.current || draft?.busy || draft?.uncertain) return;
    lock.current = true;
    set({ busy: true, message: undefined });
    try {
      await work();
      if (useWorkspace.getState().scope !== ctx.scope) return;
      set({
        dirty: preserveDirty,
        message: success ?? ctx.text("Saved.", "Guardado."),
      });
      void cache.invalidateQueries({
        queryKey: ["business", ctx.scope, "mail"],
      });
    } catch (error) {
      const uncertain =
        uncertaintyLocks &&
        !(
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 409
        );
      set({
        uncertain,
        message: uncertain
          ? ctx.text(
              "The result could not be confirmed. Check the mailbox or saved record before trying again. Your draft is retained.",
              "No se pudo confirmar el resultado. Revisa el buzón o el registro antes de volver a intentarlo. Conservamos el borrador.",
            )
          : ctx.text(
              "The request failed. Check your permissions and input, then try again. Your draft is retained.",
              "La solicitud falló. Revisa tus permisos y los datos e inténtalo de nuevo. Conservamos el borrador.",
            ),
      });
    } finally {
      lock.current = false;
      set({ busy: false });
    }
  }
  return { ...ctx, key, draft, values, change, reset, discard, run, set, api };
}
