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
import { localDate, validDate } from "@/features/calendar/contracts";
const CalendarPlanning = lazy(() => import("@/features/calendar/calendar-planning"));
const MapCanvas = lazy(() => import("./map-canvas"));
export default function MapView() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const access = useCalendarAccess();
  const planning = useWorkspace(s => s.mapPlanning);
  const setPlanning = useWorkspace(s => s.setMapPlanning);
  const showPlanning = access.canPlan && planning.open;
  const date = planning.date && validDate(planning.date) ? planning.date : localDate(new Date());
  const groupId = entityId(business);
  const search = useWorkspace((state) => state.mapSearch);
  const setSearch = useWorkspace((state) => state.setMapSearch);
  const [selection, setSelection] = useState<{ scope: string; id: string | null } | null>(null);
  const selected = selection?.scope === access.scope ? selection.id : null;
  const setSelected = (id: string | null) => setSelection({ scope: access.scope, id });
  const [fit, setFit] = useState(0);
  const locations = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "map-locations"],
    enabled: access.accessReady && !!groupId,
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
          .normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase(locale)
          .includes(search.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase(locale).trim()),
      ),
    [locations.data, search, locale],
  );
  if (access.accessLoading) return <State>{t("loading")}</State>;
  if (access.accessError) return <State error>{t("error")}<Button onClick={() => void access.retryAccess()}>{t("retry")}</Button></State>;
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
        filters={showPlanning && <input type="date" aria-label={t("calDate")} value={date} onChange={event => { if (validDate(event.target.value)) setPlanning({date:event.target.value}); }}/>}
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

        activeFilterCount={Number(!!search.trim())}
        onClear={() => { setSearch(""); setSelected(null); }}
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
      {showPlanning && locations.isError && <State error>{tr("No se pudieron actualizar las ubicaciones. La planificación no utilizará el cliente seleccionado hasta recuperarlas.", "Locations could not be refreshed. Planning will not use the selected customer until they are recovered.")}<Button onClick={() => void locations.refetch()}>{t("retry")}</Button></State>}
      {showPlanning ? <Suspense fallback={<State>{t("loading")}</State>}>
        <CalendarPlanning key={`${access.scope}:${date}`} date={date} context="map" location={locations.isError ? undefined : locations.data?.find(point => point.id === selected)}/>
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
              <State>{search.trim() ? tr("No hay ubicaciones que coincidan con la búsqueda.", "No locations match your search.") : tr("No hay ubicaciones activas. Añade y habilita la ubicación de servicio en la ficha del cliente para verla aquí.", "No active locations. Add and enable a service location in the client record to show it here.")}</State>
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
              {filtered.length > 0 ? <MapCanvas
                key={access.scope}
                locations={filtered}
                selected={selected}
                onSelect={setSelected}
                fit={fit}
              /> : <State>{t("mapEmpty")}</State>}
            </Suspense>
          </EditingSurface>
        </div>
      )}
    </section>
  );
}
