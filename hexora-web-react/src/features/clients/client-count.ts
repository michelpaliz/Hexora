import { api } from "@/services/api";
import { parseClients } from "./contracts";

/** Existing list API has no count metadata; read bounded pages without delaying the list. */
export async function countClients(
  groupId: string,
  search: string,
  status: string,
  signal?: AbortSignal,
) {
  const ids = new Set<string>();
  for (let skip = 0; ; skip += 200) {
    const params = new URLSearchParams({
      groupId,
      q: search.trim(),
      limit: "200",
      skip: String(skip),
    });
    if (status !== "all") params.set("active", status);
    const page = parseClients(
      await api.request(`/clients?${params}`, { signal }),
      groupId,
    );
    // Do not display a false total if pagination drifts while clients are changing.
    for (const client of page) {
      if (ids.has(client.id))
        throw new Error("Client count changed during pagination");
      ids.add(client.id);
    }
    if (page.length < 200) return ids.size;
  }
}
