import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { RefreshCw as ToolbarRefreshIcon } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { State, EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { locationsSchema } from "./contracts";
import { useWorkspace } from "@/stores/workspace";
const MapCanvas = lazy(() => import("./map-canvas"));
export default function MapView() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t } = useLocale();
  const groupId = entityId(business);
  const search = useWorkspace((state) => state.mapSearch);
  const setSearch = useWorkspace((state) => state.setMapSearch);
  const [selected, setSelected] = useState<string | null>(null);
  const [fit, setFit] = useState(0);
  const locations = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "map-locations"],
    queryFn: async ({ signal }) =>
      locationsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/time-tracking/client-locations`,
          { signal },
        ),
      ).clients,
  });
  const filtered = useMemo(
    () =>
      (locations.data ?? []).filter((point) =>
        `${point.name} ${point.label ?? ""}`
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase().trim()),
      ),
    [locations.data, search],
  );
  return (
    <section>
      <div className="page-heading">
        <h1>{t("map")}</h1>
      </div>
      <p>
        {t("mapNote")} <a href={flutterUrl}>{t("legacy")} ↗</a>
      </p>
      <CompactPageToolbar
        search={
          <>
            <input
              aria-label={t("mapSearch")}
              placeholder={t("mapSearch")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSelected(null);
              }}
            />
          </>
        }

        actions={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setSearch("");
                setSelected(null);
                setFit((value) => value + 1);
              }}
            >
              {t("mapFit")}
            </Button>
            <Button
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              disabled={locations.isFetching}
              variant="secondary"
              onClick={() => void locations.refetch()}
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
      />
      {locations.isPending ? (
        <State>{t("loading")}</State>
      ) : locations.isError ? (
        <State error>
          {locations.error instanceof ApiError && locations.error.status === 403
            ? t("denied")
            : t("error")}
          <Button onClick={() => void locations.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <div className="map-layout">
          <div className="map-locations">
            {!filtered.length ? (
              <State>{t("mapEmpty")}</State>
            ) : (
              filtered.map((point) => (
                <button
                  key={point.id}
                  className="map-location"
                  aria-pressed={selected === point.id}
                  onClick={() => setSelected(point.id)}
                >
                  <strong>{point.name}</strong>
                  <span>{point.label}</span>
                  {selected === point.id && (
                    <span>
                      {t("coordinates")}: {point.latitude}, {point.longitude}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
          <EditingSurface>
            <Suspense fallback={<State>{t("loading")}</State>}>
              <MapCanvas
                locations={filtered}
                selected={selected}
                onSelect={setSelected}
                fit={fit}
              />
            </Suspense>
          </EditingSurface>
        </div>
      )}
    </section>
  );
}
