import { confirmMessage } from "@/components/confirmation";
import { useWorkspace } from "@/stores/workspace";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { EditingSurface, State } from "@/components/surfaces";
import { useCalendarAccess } from "./use-calendar";
const schema = z.object({
  _id: z.string().optional(),
  id: z.string().optional(),
  features: z
    .object({
      businessHours: z
        .object({
          start: z.string().nullish(),
          end: z.string().nullish(),
          timezone: z.string().optional(),
        })
        .nullish(),
    })
    .nullish(),
});
export default function BusinessHours() {
  const { scope, groupId, canEdit } = useCalendarAccess();
  const { t } = useLocale();
  const client = useQueryClient();
  const key = ["business", scope, "calendarHours"];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const data = schema.parse(
        await api.request(`/groups/${encodeURIComponent(groupId)}`, { signal }),
      );
      if (entityId(data) !== groupId) throw new Error("Business mismatch");
      return data;
    },
  });
  const draft = useWorkspace((s) => s.calendarFilters.hoursDraft);
  const setDraft = (
    draft: { start: string; end: string; timezone: string } | null,
  ) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace
        .getState()
        .setCalendarFilters({ hoursDraft: draft ?? undefined });
  };
  const hours = draft ?? {
    start: query.data?.features?.businessHours?.start ?? "09:00",
    end: query.data?.features?.businessHours?.end ?? "18:00",
    timezone: query.data?.features?.businessHours?.timezone ?? "Europe/Madrid",
  };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!canEdit || useWorkspace.getState().scope !== scope)
        throw new Error("Forbidden");
      new Intl.DateTimeFormat("en", { timeZone: hours.timezone });
      const data = schema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/business-hours`,
          { method: "PATCH", body: hours },
        ),
      );
      if (entityId(data) !== groupId) throw new Error("Business mismatch");
      const saved = data.features?.businessHours;
      if (
        !saved ||
        saved.start !== hours.start ||
        saved.end !== hours.end ||
        saved.timezone !== hours.timezone
      )
        throw new Error("Save not confirmed");
      return data;
    },
    onSuccess: (data) => {
      client.setQueryData(key, data);
      setDraft(null);
    },
  });
  return (
    <EditingSurface>
      <h2>{t("calHours")}</h2>
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              canEdit &&
              !mutation.isPending &&
              hours.start < hours.end &&
              (await confirmMessage(t("calReview"), "continue"))
            )
              mutation.mutate();
          }}
        >
          <div className="calendar-form">
            <label>
              {t("start")}
              <input
                disabled={!canEdit || mutation.isPending}
                type="time"
                required
                value={hours.start}
                onChange={(e) => setDraft({ ...hours, start: e.target.value })}
              />
            </label>
            <label>
              {t("end")}
              <input
                disabled={!canEdit || mutation.isPending}
                type="time"
                required
                value={hours.end}
                onChange={(e) => setDraft({ ...hours, end: e.target.value })}
              />
            </label>
            <label>
              {t("calTimeZone")}
              <input
                disabled={!canEdit || mutation.isPending}
                required
                value={hours.timezone}
                onChange={(e) =>
                  setDraft({ ...hours, timezone: e.target.value })
                }
              />
            </label>
          </div>
          {canEdit && (
            <Button disabled={mutation.isPending || hours.start >= hours.end}>
              {t("calSave")}
            </Button>
          )}
          {mutation.isError && <p role="alert">{t("calFailed")}</p>}
          {mutation.isSuccess && !draft && <p role="status">{t("calSaved")}</p>}
        </form>
      )}
    </EditingSurface>
  );
}
