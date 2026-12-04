import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  ArrowRight,
  Sun,
  Moon,
  Monitor,
  Palette,
  Languages,
  PanelTop,
  CloudOff,
} from "lucide-react";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "./ui/button";

export const preferencesSchema = z.object({
  navigationDisplayMode: z
    .enum(["automatic", "iconsOnly", "iconsAndText"])
    .nullish(),
  navigationLayout: z.enum(["unified", "split"]).nullish(),
  globalHeaderPosition: z.enum(["top", "bottom"]).nullish(),
  topNavCollapsed: z.boolean().nullish(),
  themeMode: z.enum(["light", "dark", "system"]).nullish(),
  lightThemeVariant: z.enum(["neutral", "blue"]).nullish(),
  locale: z.enum(["es", "en"]).optional(),
});
export type Preferences = z.infer<typeof preferencesSchema>;
type BarPosition = "top" | "bottom";
const positionKey = (userId: string) =>
  `hexora.react.preferences.pending-position.${userId}`;
function readPendingPosition(userId: string): BarPosition | undefined {
  try {
    const value = localStorage.getItem(positionKey(userId));
    return value === "top" || value === "bottom" ? value : undefined;
  } catch {
    return undefined;
  }
}
function storePendingPosition(userId: string, value?: BarPosition) {
  try {
    if (value) localStorage.setItem(positionKey(userId), value);
    else localStorage.removeItem(positionKey(userId));
  } catch {
    /* Keep the current session usable when browser storage is unavailable. */
  }
}
const accordionKey = (userId: string) => `hexora.react.preferences.auto-collapse.${userId}`;
export function readAutoCollapse(userId: string): boolean {
  try { return localStorage.getItem(accordionKey(userId)) !== "false"; } catch { return true; }
}
export function useQuickPreferences(userId: string) {
  const [accordion, setAccordion] = useState(() => ({ userId, value: readAutoCollapse(userId) }));
  const autoCollapse = accordion.userId === userId ? accordion.value : readAutoCollapse(userId);
  const setAutoCollapse = (value: boolean) => {
    try { localStorage.setItem(accordionKey(userId), String(value)); } catch { /* Session-only fallback. */ }
    setAccordion({ userId, value });
  };
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === accordionKey(userId) || event.key === null) setAccordion({ userId, value: readAutoCollapse(userId) }); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [userId]);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), [userId]);
  const [local, setLocal] = useState(() => ({
    userId,
    position: readPendingPosition(userId),
  }));
  const localPosition =
    local.userId === userId ? local.position : readPendingPosition(userId);
  const client = useQueryClient();
  const key = ["preferences", userId];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      preferencesSchema.parse(
        await api.request("/users/me/preferences", { signal }),
      ),
    retry: false,
    retryOnMount: false,
  });
  const mutation = useMutation({
    mutationFn: async ({
      changes,
      owner,
    }: {
      changes: Partial<Preferences>;
      owner: string;
    }) => {
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      await api.request("/users/me/preferences", {
        method: "PATCH",
        body: changes,
        signal: controller.signal,
        responseType: "none",
      });
      controller.signal.throwIfAborted();
      return { changes, owner };
    },
    onSuccess: async ({ changes, owner }) => {
      // A late GET must not replace the acknowledged patch with older values.
      await client.cancelQueries({ queryKey: ["preferences", owner] });
      client.setQueryData<Preferences>(["preferences", owner], (old) => ({
        ...old,
        ...changes,
      }));
      if (changes.globalHeaderPosition) {
        storePendingPosition(owner);
        setLocal((current) =>
          current.userId === owner
            ? { userId: owner, position: undefined }
            : current,
        );
      }
    },
  });
  // A position left pending by an earlier session is confirmed only by the
  // account: equal saved data clears it, otherwise one automatic sync is tried.
  // The hook lives in the shell, so switching Settings tabs sends nothing.
  const reconciled = useRef("");
  useEffect(() => {
    if (!query.isSuccess || !localPosition || reconciled.current === userId) return;
    reconciled.current = userId;
    if (query.data.globalHeaderPosition === localPosition) {
      storePendingPosition(userId);
      setLocal({ userId, position: undefined });
    } else if (!mutation.isPending)
      mutation.mutate({ owner: userId, changes: { globalHeaderPosition: localPosition } });
  }, [query.isSuccess, query.data, localPosition, userId]); // eslint-disable-line react-hooks/exhaustive-deps
  const update = (changes: Partial<Preferences>) => {
    if (changes.globalHeaderPosition) {
      setLocal({ userId, position: changes.globalHeaderPosition });
      storePendingPosition(userId, changes.globalHeaderPosition);
    }
    mutation.mutate({
      owner: userId,
      changes: {
        ...(localPosition ? { globalHeaderPosition: localPosition } : {}),
        ...changes,
      },
    });
  };
  return {
    autoCollapse, setAutoCollapse,
    values: {
      ...query.data,
      ...(localPosition ? { globalHeaderPosition: localPosition } : {}),
    },
    disabled: query.isPending || query.isError || mutation.isPending,
    positionDisabled: mutation.isPending,
    localPositionPending: !!localPosition && !mutation.isPending,
    failed: mutation.isError || query.isError,
    loadFailed: query.isError,
    /** Account fields of the last failed write, excluding the separately
     *  tracked bar position, so the failure is shown beside that setting. */
    failedKeys:
      mutation.isError && mutation.variables?.owner === userId
        ? Object.keys(mutation.variables.changes).filter(
            (key) => key !== "globalHeaderPosition",
          )
        : [],
    saving: mutation.isPending,
    update,
    retry: () =>
      localPosition
        ? update({ globalHeaderPosition: localPosition })
        : mutation.isError && mutation.variables?.owner === userId
          ? mutation.mutate(mutation.variables)
          : void query.refetch(),
  };
}

export function QuickSettings({
  prefs,
  theme,
  locale,
  onAll,
  expanded = false,
}: {
  prefs: ReturnType<typeof useQuickPreferences>;
  theme: string;
  locale: "es" | "en";
  onAll: () => void;
  expanded?: boolean;
}) {
  const { t } = useLocale();
  const es = locale === "es";
  const p = prefs.values;
  // One failure notice, beside the setting whose account write failed.
  const fieldKeys: Record<string, string[]> = {
    display: ["navigationDisplayMode"],
    bar: ["topNavCollapsed"],
    appearance: ["themeMode", "lightThemeVariant"],
    language: ["locale"],
  };
  const failedField = prefs.saving
    ? undefined
    : Object.keys(fieldKeys).find((field) =>
        fieldKeys[field].some((key) => prefs.failedKeys.includes(key)),
      ) ?? (prefs.failedKeys.length ? "other" : undefined);
  const notice = (title: string, text: string) => (
    <div role="alert" className="quick-sync-notice">
      <CloudOff size={18} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
      <Button variant="ghost" disabled={prefs.saving} onClick={prefs.retry}>
        {t("retry")}
      </Button>
    </div>
  );
  const fieldFailure = (field: string) =>
    failedField === field &&
    notice(
      es ? "No se pudo guardar" : "Couldn’t save",
      es
        ? "Este ajuste no se ha guardado en tu cuenta."
        : "This setting wasn’t saved to your account.",
    );
  const segments = (
    label: string,
    value: string,
    choices: [string, string][],
    onChange: (value: string) => void,
    disabled = prefs.disabled,
  ) => (
    <fieldset className="quick-field" disabled={disabled}>
      <legend>{label}</legend>
      <div className="quick-segments">
        {choices.map(([id, text]) => (
          <button
            type="button"
            key={id}
            aria-pressed={value === id}
            onClick={() => onChange(id)}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className={`quick-settings${expanded ? " settings-expanded" : ""}`}>
      {/* A pending bar position has its own notice whose Retry also reloads. */}
      {prefs.loadFailed && !prefs.localPositionPending &&
        notice(
          es ? "Preferencias no disponibles" : "Preferences unavailable",
          es
            ? "No se pudieron cargar tus preferencias de cuenta."
            : "Your account preferences could not be loaded.",
        )}
      <section className="quick-group">
        {expanded && (
          <header>
            <h2>
              <PanelTop size={20} aria-hidden="true" />
              {es ? "Navegación" : "Navigation"}
            </h2>
            <p>
              {es
                ? "Elige cómo moverte por tu espacio de trabajo. Se sincroniza con tu cuenta, salvo «Contraer automáticamente»."
                : "Choose how you move around your workspace. Synced to your account, except “Automatically collapse”."}
            </p>
          </header>
        )}
        {segments(
          es ? "Visualización" : "Item display",
          p?.navigationDisplayMode || "iconsOnly",
          [
            ["automatic", "Auto"],
            ["iconsOnly", es ? "Iconos" : "Icons"],
            ["iconsAndText", es ? "Iconos y texto" : "Icons & text"],
          ],
          (v) =>
            prefs.update({
              navigationDisplayMode: v as Preferences["navigationDisplayMode"],
            }),
        )}
        {fieldFailure("display")}
        <fieldset className="quick-field quick-divider">
          <legend>{es ? "Comportamiento del menú" : "Menu behaviour"}</legend>
          <label className="quick-switch">
            {es ? "Contraer automáticamente" : "Automatically collapse"}
            <input type="checkbox" role="switch" checked={prefs.autoCollapse} onChange={event => prefs.setAutoCollapse(event.target.checked)} aria-describedby={`accordion-help-${expanded ? "full" : "quick"}`} />
          </label>
          <small id={`accordion-help-${expanded ? "full" : "quick"}`}>{es ? "Cierra las demás secciones al abrir una nueva. Se guarda en este navegador." : "Closes other sections when opening a new one. Saved in this browser."}</small>
        </fieldset>
        {segments(
          es ? "Barra principal" : "Main bar",
          p?.globalHeaderPosition || "top",
          [
            ["top", es ? "Superior" : "Top"],
            ["bottom", es ? "Inferior" : "Bottom"],
          ],
          (v) =>
            prefs.update({
              globalHeaderPosition: v as Preferences["globalHeaderPosition"],
            }),
          prefs.positionDisabled,
        )}
        {prefs.localPositionPending &&
          notice(
            es ? "Sincronización pendiente" : "Sync pending",
            es
              ? "La posición de la barra se ha aplicado aquí. Falta sincronizarla con tu cuenta."
              : "The bar position is applied here. Account sync is still pending.",
          )}
        <label className="quick-switch">
          {es ? "Mostrar barra principal" : "Show main bar"}
          <input
            type="checkbox"
            role="switch"
            checked={!p?.topNavCollapsed}
            disabled={prefs.disabled}
            onChange={(e) =>
              prefs.update({ topNavCollapsed: !e.target.checked })
            }
          />
        </label>
        {fieldFailure("bar")}
      </section>
      <section className="quick-group">
        {expanded && (
          <header>
            <h2>
              <Palette size={20} aria-hidden="true" />
              {es ? "Apariencia e idioma" : "Appearance & language"}
            </h2>
            <p>
              {es
                ? "Adapta Hexora a tu forma de trabajar. Se sincroniza con tu cuenta."
                : "Make Hexora feel right for you. Synced to your account."}
            </p>
          </header>
        )}
        <fieldset
          className="quick-field quick-divider"
          disabled={prefs.disabled}
        >
          <legend>{es ? "Apariencia" : "Appearance"}</legend>
          <div className="quick-segments quick-appearance">
            {[
              ["light", t("light"), Sun],
              ["lightBlue", es ? "Claro azul" : "Blue light", Palette],
              ["dark", t("dark"), Moon],
              ["system", t("system"), Monitor],
            ].map(([id, label, Icon]) => {
              const Glyph = Icon as typeof Sun;
              return (
                <button
                  type="button"
                  key={id as string}
                  aria-pressed={theme === id}
                  onClick={() =>
                    prefs.update(
                      id === "lightBlue"
                        ? { themeMode: "light", lightThemeVariant: "blue" }
                        : id === "light"
                          ? { themeMode: "light", lightThemeVariant: "neutral" }
                          : { themeMode: id as "dark" | "system" },
                    )
                  }
                >
                  <Glyph size={18} aria-hidden="true" />
                  {label as string}
                </button>
              );
            })}
          </div>
        </fieldset>
        {fieldFailure("appearance")}
        <div className="quick-divider quick-language">
          {!expanded && <Languages size={18} aria-hidden="true" />}
          {segments(
            t("language"),
            locale,
            [
              ["es", "Español"],
              ["en", "English"],
            ],
            (v) => prefs.update({ locale: v as "es" | "en" }),
          )}
        </div>
        {fieldFailure("language")}
      </section>
      {prefs.saving && <small role="status">{t("loading")}</small>}
      {fieldFailure("other")}
      {!expanded && (
        <Button className="quick-all" variant="ghost" onClick={onAll}>
          {es ? "Todas las preferencias" : "All preferences"}
          <ArrowRight size={18} />
        </Button>
      )}
    </div>
  );
}
