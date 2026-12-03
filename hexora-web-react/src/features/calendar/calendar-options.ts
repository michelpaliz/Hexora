import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/services/api";
import { entityId, userSchema } from "@/services/contracts";
import { parseClients } from "@/features/clients/contracts";
import { parseServices } from "@/features/services/contracts";
import { useCalendarAccess } from "./use-calendar";
export const groupDetailsSchema = z.object({
  _id: z.string().optional(),
  id: z.string().optional(),
  userIds: z.array(z.string()).optional(),
  ownerId: z.string().optional(),
  businessHours: z
    .object({
      start: z.string().nullish(),
      end: z.string().nullish(),
      timezone: z.string().optional(),
    })
    .nullish(),
});
export function useCalendarOptions() {
  const { scope, groupId, canEdit } = useCalendarAccess();
  return useQuery({
    queryKey: ["business", scope, "calendarOptions"],
    staleTime: 60000,
    enabled: canEdit,
    queryFn: async ({ signal }) => {
      const rawGroup = await api.request(
        `/groups/${encodeURIComponent(groupId)}`,
        { signal },
      );
      const clients: ReturnType<typeof parseClients> = [];
      const seenClients = new Set<string>();
      for (let page = 0; page < 50; page++) {
        const batch = parseClients(
          await api.request(
            `/clients?${new URLSearchParams({ groupId, limit: "200", skip: String(page * 200) })}`,
            { signal },
          ),
          groupId,
        );
        if (batch.some((client) => seenClients.has(client.id)))
          throw new Error("Repeated client page");
        batch.forEach((client) => seenClients.add(client.id));
        clients.push(...batch);
        if (batch.length < 200) break;
        if (page === 49) throw new Error("Incomplete clients");
      }
      const group = groupDetailsSchema.parse(rawGroup);
      if (entityId(group) !== groupId)
        throw new Error("Business scope mismatch");
      const users = await Promise.all(
        [
          ...new Set([
            ...(group.userIds ?? []),
            ...(group.ownerId ? [group.ownerId] : []),
          ]),
        ].map(async (id) => {
          const user = userSchema.parse(
            await api.request(`/users/${encodeURIComponent(id)}`, { signal }),
          );
          if (entityId(user) !== id) throw new Error("User mismatch");
          return user;
        }),
      );
      const services: ReturnType<typeof parseServices>["items"] = [];
      for (let page = 0; page < 100; page++) {
        const result = parseServices(
          await api.request(
            `/services?${new URLSearchParams({ groupId, limit: "100", skip: String(services.length) })}`,
            { signal },
          ),
          groupId,
        );
        services.push(...result.items);
        if (!result.hasMore) break;
        if (!result.items.length || page === 99)
          throw new Error("Incomplete services");
      }
      return {
        group,
        users,
        clients,
        services,
      };
    },
  });
}

/** Read membership separately: viewing assignee filters must not load editor catalogs. */
export function useCalendarMembers() {
  const { scope, groupId } = useCalendarAccess();
  return useQuery({
    queryKey: ["business", scope, "calendarMembers"],
    queryFn: async ({ signal }) => {
      const group = groupDetailsSchema.parse(
        await api.request(`/groups/${encodeURIComponent(groupId)}`, { signal }),
      );
      if (entityId(group) !== groupId)
        throw new Error("Business scope mismatch");
      return Promise.all(
        [
          ...new Set([
            ...(group.userIds ?? []),
            ...(group.ownerId ? [group.ownerId] : []),
          ]),
        ].map(async (id) => {
          const user = userSchema.parse(
            await api.request(`/users/${encodeURIComponent(id)}`, { signal }),
          );
          if (entityId(user) !== id) throw new Error("User mismatch");
          return user;
        }),
      );
    },
    staleTime: 60000,
    retry: false,
  });
}
