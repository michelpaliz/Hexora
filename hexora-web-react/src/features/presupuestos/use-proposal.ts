import { confirmMessage } from "@/components/confirmation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { entityId, permissionsSchema } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
export function useProposal(key: string) {
  const { business, canRead } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const cache = useQueryClient();
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const permissions = useQuery({
    queryKey: ["business", scope, "permissions"],
    enabled: canRead,
    queryFn: async ({ signal }) => {
      const result = permissionsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/permissions`,
          { signal },
        ),
      );
      if (result.groupId !== groupId)
        throw new Error("Business scope mismatch");
      return result;
    },
  });
  const allowed =
    canRead &&
    !permissions.isError &&
    ["owner", "admin", "co-admin"].includes(
      permissions.data?.currentUserRole || "",
    );
  const patch = (
    p: Parameters<
      ReturnType<typeof useWorkspace.getState>["setIncomeDraft"]
    >[1],
  ) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(key, p);
  };
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  async function mutate(action: () => Promise<void>, label: string) {
    const current = useWorkspace.getState().incomeDrafts[key];
    if (useWorkspace.getState().scope !== scope || !allowed || current?.busy || current?.uncertain || !(await confirmMessage(label, "continue")))
      return;
    patch({ busy: true, message: "" });
    try {
      await action();
      patch({
        busy: false,
        dirty:
          key === "proposalTemplates" &&
          !!(
            useWorkspace.getState().incomeDrafts[key]?.values.aiInput ||
            useWorkspace.getState().incomeDrafts[key]?.values.aiProposal
          ),
        message: tr("Guardado.", "Saved."),
      });
      await cache.invalidateQueries({ queryKey: ["business", scope] });
    } catch (e) {
      const uncertain = !(
        e instanceof ApiError &&
        e.status !== 408 &&
        e.status >= 400 &&
        e.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "No se pudo confirmar el resultado. Revisa los registros antes de repetir.",
              "Could not confirm the result. Review the records before repeating.",
            )
          : e instanceof ApiError
            ? e.message
            : t("error"),
      });
    }
  }
  return {
    business,
    canRead,
    groupId,
    scope,
    draft,
    patch,
    allowed,
    mutate,
    tr,
    t,
    locale,
    cache,
    blocked: !!(draft?.busy || draft?.uncertain),
  };
}
