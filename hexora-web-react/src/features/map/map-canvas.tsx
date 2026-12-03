import { useEffect, useRef, useState } from "react";
import * as atlas from "azure-maps-control";
import "azure-maps-control/dist/atlas.min.css";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { tokenSchema, type ClientLocation } from "./contracts";
export default function MapCanvas({
  locations,
  selected,
  onSelect,
  fit,
  route,
}: {
  locations: ClientLocation[];
  selected: string | null;
  onSelect: (id: string) => void;
  fit: number;
  route?: number[][];
}) {
  const { locale, t } = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<atlas.Map | null>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const callback = useRef(onSelect);
  callback.current = onSelect;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    let map: atlas.Map | undefined;
    let observer: ResizeObserver | undefined;
    let themeObserver: MutationObserver | undefined;
    const systemTheme = matchMedia("(prefers-color-scheme: dark)");
    let updateTheme: (() => void) | undefined;
    setFailed(false);
    setReady(false);
    const timer = setTimeout(() => {
      if (!abort.signal.aborted) setFailed(true);
    }, 20000);
    void (async () => {
      try {
        let token = tokenSchema.parse(
          await api.request("/maps/token", { signal: abort.signal }),
        );
        if (abort.signal.aborted || !container.current) return;
        const style = () =>
          document.documentElement.dataset.theme === "dark" ||
          (document.documentElement.dataset.theme === "system" &&
            matchMedia("(prefers-color-scheme: dark)").matches)
            ? "night"
            : "road";
        map = new atlas.Map(container.current, {
          center: [-3.7038, 40.4168],
          zoom: 5,
          language: locale,
          style: style(),
          authOptions: {
            authType: atlas.AuthenticationType.anonymous,
            clientId: token.clientId,
            getToken: (resolve, reject) => {
              void (async () => {
                try {
                  if (Date.parse(token.expiresAt) < Date.now() + 120000)
                    token = tokenSchema.parse(
                      await api.request("/maps/token", {
                        signal: abort.signal,
                      }),
                    );
                  if (!abort.signal.aborted)
                    resolve(token.accessToken.replace(/^Bearer\s+/i, ""));
                } catch {
                  if (!abort.signal.aborted) {
                    setFailed(true);
                    reject(new Error("Map authentication failed"));
                  }
                }
              })();
            },
          },
        });
        mapRef.current = map;
        map.events.add("ready", () => {
          if (!abort.signal.aborted) {
            clearTimeout(timer);
            setReady(true);
            setFailed(false);
            map?.controls.add(new atlas.control.ZoomControl(), {
              position: atlas.ControlPosition.TopRight,
            });
          }
        });
        observer = new ResizeObserver(() => map?.resize());
        observer.observe(container.current);
        updateTheme = () => map?.setStyle({ style: style() });
        themeObserver = new MutationObserver(updateTheme);
        systemTheme.addEventListener("change", updateTheme);
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });
      } catch {
        if (!abort.signal.aborted) {
          clearTimeout(timer);
          setFailed(true);
        }
      }
    })();
    return () => {
      abort.abort();
      clearTimeout(timer);
      observer?.disconnect();
      themeObserver?.disconnect();
      if (updateTheme) systemTheme.removeEventListener("change", updateTheme);
      markers.current.clear();
      map?.dispose();
      mapRef.current = null;
    };
  }, [locale, revision]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.markers.clear();
    markers.current.clear();
    for (const location of locations) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-pin";
      markers.current.set(location.id, button);
      button.textContent = "●";
      button.title = location.name;
      button.setAttribute("aria-label", location.name);
      button.setAttribute("aria-pressed", String(location.id === selected));
      button.onclick = () => callback.current(location.id);
      map.markers.add(
        new atlas.HtmlMarker({
          position: [location.longitude, location.latitude],
          htmlContent: button,
        }),
      );
    }
    if (locations.length)
      map.setCamera({
        bounds: atlas.data.BoundingBox.fromPositions(
          locations.map((location) => [location.longitude, location.latitude]),
        ),
        padding: 60,
        maxZoom: 15,
        type: "jump",
      });
  }, [locations, ready, fit]);
  useEffect(() => {
    const map=mapRef.current;
    if(!map || !ready || !route || route.length<2)return;
    const source=new atlas.source.DataSource();
    map.sources.add(source);
    source.add(new atlas.data.Feature(new atlas.data.LineString(route)));
    const layer=new atlas.layer.LineLayer(source,undefined,{strokeColor:getComputedStyle(document.documentElement).getPropertyValue("--primary").trim(),strokeWidth:5});
    map.layers.add(layer);
    return ()=>{if(mapRef.current===map){map.layers.remove(layer);map.sources.remove(source);}};
  },[route,ready]);
  useEffect(() => {
    markers.current.forEach((button, id) => button.setAttribute("aria-pressed", String(id === selected)));
    const location = locations.find((point) => point.id === selected);
    if (ready && location)
      mapRef.current?.setCamera({
        center: [location.longitude, location.latitude],
        zoom: 16,
        type: "jump",
      });
  }, [selected, locations, ready]);
  return (
    <div>
      <div className="map-canvas" ref={container} aria-label={t("map")} />
      {failed ? (
        <State error>
          {t("mapFailed")}
          <Button onClick={() => setRevision((value) => value + 1)}>
            {t("retry")}
          </Button>
        </State>
      ) : (
        !ready && <State>{t("loading")}</State>
      )}
    </div>
  );
}
