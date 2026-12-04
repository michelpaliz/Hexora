import { planningSchema } from "./planning-contracts";
import {
  useQuery,
  useQueryClient,
  useMutation,
  useIsMutating,
} from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useWorkspace } from "@/stores/workspace";
import { api } from "@/services/api";
import { entityId, permissionsSchema } from "@/services/contracts";
import { parseAgenda, parseTasks, parseEvent, type CalendarEvent } from "./contracts";
import { useRef } from "react";

export function useCalendarAccess() {
  const { business } = useBusiness();
  const { user } = useSession();
  const groupId = entityId(business),
    userId = entityId(user),
    scope = `${userId}:${groupId}`;
  const permissions = useQuery({
    queryKey: ["business", scope, "permissions"],
    enabled: !!groupId && !!userId,
    queryFn: async ({ signal }) => {
      const data = permissionsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/permissions`,
          { signal },
        ),
      );
      if (data.groupId !== groupId) throw new Error("Business scope mismatch");
      return data;
    },
  });
  const canEdit = permissions.isSuccess && ["owner", "admin", "co-admin"].includes(
    permissions.data?.currentUserRole ?? "",
  );
  return {
    groupId,
    userId,
    scope,
    canEdit,
    role: permissions.data?.currentUserRole,
    accessReady: permissions.isSuccess,
    accessLoading: permissions.isPending,
    accessError: permissions.isError,
    retryAccess: permissions.refetch,
    canPlan: canEdit && business.features?.premiumAiChat === true,
  };
}
export function useCalendarEvents(
  range: { from: string; to: string },
  enabled: boolean,
) {
  const { groupId, scope, accessReady } = useCalendarAccess();
  return useQuery<CalendarEvent[]>({
    queryKey: ["business", scope, "calendar", range],
    enabled: enabled && accessReady && !!groupId,
    // Keep the previous range on screen while navigating (no loading flash);
    // never across businesses or users.
    placeholderData: (previous, query) =>
      query?.queryKey[1] === scope ? previous : undefined,
    queryFn: async ({ signal }) => {
      const items: ReturnType<typeof parseAgenda>["items"] = [];
      for (let page = 0; page < 100; page++) {
        const params = new URLSearchParams({
          groupId,
          ...range,
          types: "",
          aggregate: "none",
          limit: "100",
          skip: String(items.length),
        });
        const result = parseAgenda(
          await api.request(`/agenda/work?${params}`, { signal }),
          groupId,
        );
        items.push(...result.items);
        if (!result.hasMore) return items;
        if (!result.items.length) throw new Error("Invalid pagination");
      }
      throw new Error("CALENDAR_LIMIT");
    },
  });
}
export function useTasks(status: string, mine: boolean, enabled: boolean) {
  const { groupId, scope, accessReady } = useCalendarAccess();
  return useQuery({
    queryKey: ["business", scope, "calendarTasks", status, mine],
    enabled: enabled && accessReady && !!groupId,
    queryFn: async ({ signal }) =>
      parseTasks(
        await api.request(
          `/events/tasks?${new URLSearchParams({ groupId, status, mine: String(mine) })}`,
          { signal },
        ),
        groupId,
      ),
  });
}
export function useCalendarMutation(onSaved?: () => void) {
  const { scope, groupId, canEdit, canPlan } = useCalendarAccess();
  const client = useQueryClient();
  const mutationKey = ["business", scope, "calendarWrite"];
  const busy = useIsMutating({ mutationKey });
  const submitting = useRef(false);
  const mutation = useMutation({
    mutationKey,
    mutationFn: async ({
      path,
      body,
      method,
    }: {
      path: string;
      body?: unknown;
      method: string;
    }) => {
      if (!canEdit || useWorkspace.getState().scope !== scope)
        throw new Error("Forbidden");
      if (method === "REOPEN") {
        await api.request(path.replace(/\/done$/, "/status"), {
          method: "PATCH",
          body: { status: "pending" },
        });
        method = "PATCH";
      }
      if (path === "/insights/chat/events/confirm" && !canPlan)
        throw new Error("Forbidden");
      const raw = await api.request(path, { body, method });
      if (path === "/insights/chat/events/confirm") {
        const result = planningSchema.parse(raw);
        if (
          !["created", "updated"].includes(result.eventAssistant?.status ?? "")
        )
          throw new Error("Unconfirmed result");
        return result;
      }
      const result = parseEvent(
        method === "DELETE" ? (raw as { deleted: unknown }).deleted : raw,
        groupId,
      );
      const expectedId = path.match(
        /^\/events\/([^/]+)(?:\/(?:done|status))?$/,
      )?.[1];
      if (
        expectedId &&
        expectedId !== "tasks" &&
        (result._id || result.id) !== decodeURIComponent(expectedId)
      )
        throw new Error("Event mismatch");
      if (
        path.endsWith("/done") &&
        result.isDone !== (body as { isDone: boolean }).isDone
      )
        throw new Error("Completion not confirmed");
      return result;
    },
    onSuccess: async () => {
      if (useWorkspace.getState().scope === scope) onSaved?.();
      await Promise.all([
        client.invalidateQueries({ queryKey: ["business", scope, "calendar"] }),
        client.invalidateQueries({
          queryKey: ["business", scope, "calendarTasks"],
        }),
        client.invalidateQueries({
          queryKey: ["business", scope, "homePendingEvents"],
        }),
        client.invalidateQueries({
          queryKey: ["business", scope, "calendarEvent"],
        }),
      ]);
    },
  });
  const mutate: typeof mutation.mutate = (variables, options) => {
    if (submitting.current || client.isMutating({ mutationKey }) > 0) return;
    submitting.current = true;
    mutation.mutate(variables, {
      ...options,
      onSettled: (...args) => {
        submitting.current = false;
        options?.onSettled?.(...args);
      },
    });
  };
  return { ...mutation, mutate, isPending: mutation.isPending || busy > 0 };
}
