import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { Sparkles, Map as MapIcon, RefreshCw as ToolbarRefreshIcon } from "lucide-react";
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
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { localDate } from "@/features/calendar/contracts";
const CalendarPlanning = lazy(() => import("@/features/calendar/calendar-planning"));
const MapCanvas = lazy(() => import("./map-canvas"));
export default function MapView() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t } = useLocale();
  const access = useCalendarAccess();
  const planning = useWorkspace(s => s.mapPlanning);
  const setPlanning = useWorkspace(s => s.setMapPlanning);
  const showPlanning = access.canPlan && planning.open;
  const date = planning.date || localDate(new Date());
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
    <section className="workspace-fill map-workspace">
      <div className="page-heading">
        <h1>{t("map")}</h1>
      </div>
      {!showPlanning && <p>
        {t("mapNote")} <a href={flutterUrl}>{t("legacy")} ↗</a>
      </p>}
      <CompactPageToolbar
        tabs={access.canPlan && <>
          <Button variant={showPlanning ? "ghost" : "secondary"} aria-pressed={!showPlanning} onClick={() => setPlanning({open:false})}><MapIcon size={17}/>{t("map")}</Button>
          <Button variant={showPlanning ? "secondary" : "ghost"} aria-pressed={showPlanning} onClick={() => setPlanning({open:true})}><Sparkles size={17}/>{t("calPlan")}</Button>
        </>}
        filters={showPlanning && <input type="date" aria-label={t("calDate")} value={date} onChange={event => { if (event.target.value) setPlanning({date:event.target.value}); }}/>}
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
      {showPlanning ? <Suspense fallback={<State>{t("loading")}</State>}>
        <CalendarPlanning key={`${access.scope}:${date}`} date={date} context="map" location={locations.data?.find(point => point.id === selected)}/>
      </Suspense> : locations.isPending ? (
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
