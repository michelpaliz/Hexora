import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/services/api";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { entityId, type Business } from "@/services/contracts";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { parseBilling } from "./contracts";
import {
  billingPayload,
  billingValues,
  groupUpload,
  identityPayload,
  imageMime,
  normalizeWebsite,
  parseBusiness,
  postalAutofill,
} from "./business-profile-contracts";

const draftKey = "businessProfile";
export function useBusinessProfile() {
  const { business, canRead, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { canEdit } = useCalendarAccess();
  const { locale, t } = useLocale();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    userId = entityId(user),
    scope = `${userId}:${groupId}`;
  const cache = useQueryClient();
  const key = ["business", scope, "homeBilling"];
  const state = useWorkspace((s) => s.incomeDrafts[draftKey]);
  const current = () => useWorkspace.getState().incomeDrafts[draftKey];
  const same = () => useWorkspace.getState().scope === scope;
  const patch = (data: Partial<NonNullable<typeof state>>) => {
    if (same()) useWorkspace.getState().setIncomeDraft(draftKey, data);
  };
  const flight = useRef<AbortController | null>(null);
  useEffect(() => () => flight.current?.abort(), []);
  const getBilling = async (signal?: AbortSignal) => {
    try {
      return parseBilling(
        await api.request(
          `/billing-profiles/group/${encodeURIComponent(groupId)}`,
          { signal },
        ),
        groupId,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  };
  const billing = useQuery({
    queryKey: key,
    enabled: canRead || canEdit || canWriteDocuments,
    queryFn: ({ signal }) => getBilling(signal),
    retry: false,
  });
  const refreshBusiness = async (signal?: AbortSignal) => {
    const saved = parseBusiness(
      await api.request(`/groups/${encodeURIComponent(groupId)}`, { signal }),
      groupId,
    );
    if (same())
      cache.setQueryData<Business[]>(["businesses", userId], (rows) =>
        rows?.map((row) => (entityId(row) === groupId ? saved : row)),
      );
    return saved;
  };
  const values = state?.values || {};
  function start(mode: "quick" | "fiscal") {
    if (
      flight.current ||
      state?.uncertain ||
      (mode === "quick" ? !canEdit : !canWriteDocuments)
    )
      return;
    if (state?.dirty && !window.confirm(t("docLeave"))) return;
    const initial = billingValues(billing.data);
    patch({
      values: {
        ...initial,
        name: business.name,
        description: business.description || "",
        mode,
        tab: "general",
        base: JSON.stringify({
          ...initial,
          name: business.name,
          description: business.description || "",
        }),
      },
      dirty: false,
      message: "",
      uncertain: false,
    });
  }
  function update(key: string, value: string) {
    const next = { ...current()?.values, [key]: value };
    if (key === "addressPostalCode")
      Object.assign(next, postalAutofill(value, next.addressCountry || ""));
    const base = JSON.parse(next.base || "{}") as Record<string, string>;
    patch({
      values: next,
      dirty: Object.keys(base).some((key) => next[key] !== base[key]),
      message: "",
    });
  }
  function close() {
    if (flight.current || state?.busy) return;
    if ((state?.dirty || state?.uncertain) && !window.confirm(t("docLeave")))
      return;
    // Uncertain writes remain locked until the user reloads authoritative saved data.
    if (state?.uncertain) return;
    patch({ values: {}, dirty: false, message: "" });
  }
  async function run(
    action: (
      signal: AbortSignal,
      write: <T>(fn: () => Promise<T>) => Promise<T>,
    ) => Promise<void>,
    success: string,
  ) {
    if (flight.current || current()?.busy || current()?.uncertain) return;
    const controller = new AbortController();
    flight.current = controller;
    patch({ busy: true, message: "" });
    let wrote = false;
    try {
      await action(controller.signal, async (fn) => {
        wrote = true;
        return fn();
      });
      if (same()) patch({ message: success });
    } catch (error) {
      const uncertain =
        wrote &&
        !(
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        );
      if (same())
        patch({
          uncertain,
          message: uncertain
            ? tr(
                "The save result could not be verified. Reload saved data before trying again.",
                "No se pudo verificar el resultado. Recarga los datos guardados antes de intentarlo de nuevo.",
              )
            : error instanceof Error && error.message === "conflict"
              ? tr(
                  "Saved data changed. Reload it before applying your edits.",
                  "Los datos guardados han cambiado. Recárgalos antes de aplicar tus cambios.",
                )
              : tr(
                  "Could not save. Check the fields and try again. Your edits are retained.",
                  "No se pudo guardar. Revisa los campos e inténtalo de nuevo. Se conservan tus cambios.",
                ),
        });
    } finally {
      flight.current = null;
      patch({ busy: false });
    }
  }
  async function save() {
    const v = current()?.values || {};
    const quick = v.mode === "quick";
    if ((quick ? !canEdit : !canWriteDocuments) || !current()?.dirty) return;
    await run(
      async (signal, write) => {
        const base = JSON.parse(v.base || "{}") as Record<string, string>;
        if (quick) {
          if (!v.name?.trim() || !v.description?.trim())
            throw new Error("identity");
          normalizeWebsite(v.website || "");
          if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
            throw new Error("email");
          if (v.name !== base.name || v.description !== base.description) {
            const raw = await api.request(
              `/groups/${encodeURIComponent(groupId)}`,
              { signal },
            );
            const saved = parseBusiness(raw, groupId);
            if (
              (saved.name !== base.name && saved.name !== v.name) ||
              ((saved.description || "") !== base.description &&
                saved.description !== v.description)
            )
              throw new Error("conflict");
            await write(() =>
              api.request(`/groups/${encodeURIComponent(groupId)}`, {
                method: "PUT",
                body: identityPayload(raw, groupId, v.name, v.description),
                signal,
                responseType: "none",
              }),
            );
            await refreshBusiness(signal);
            patch({
              values: {
                ...v,
                base: JSON.stringify({
                  ...base,
                  name: v.name,
                  description: v.description,
                }),
              },
            });
          }
        }
        const fields = quick
          ? ["website", "email"]
          : Object.keys(billingValues(billing.data));
        const changes = fields.filter((key) => v[key] !== base[key]);
        if (changes.length) {
          if (!canWriteDocuments) throw new Error("permission");
          const latest = await getBilling(signal);
          if (quick && !latest) throw new Error("missing profile");
          const latestValues = billingValues(latest);
          for (const key of changes)
            if (latestValues[key] !== base[key] && latestValues[key] !== v[key])
              throw new Error("conflict");
          const websiteOnly =
            changes.length === 1 && changes[0] === "website" && latest;
          const body = websiteOnly
            ? { website: normalizeWebsite(v.website || "") || "" }
            : billingPayload(groupId, {
                ...latestValues,
                ...Object.fromEntries(changes.map((key) => [key, v[key]])),
              });
          const saved = parseBilling(
            await write(() =>
              api.request(
                websiteOnly
                  ? `/billing-profiles/group/${encodeURIComponent(groupId)}/website`
                  : "/billing-profiles",
                { method: websiteOnly ? "PATCH" : "POST", body, signal },
              ),
            ),
            groupId,
          );
          if (!saved) throw new Error("Missing saved profile");
          if (same()) cache.setQueryData(key, saved);
        }
        patch({ values: {}, dirty: false, uncertain: false });
      },
      tr("Changes saved", "Cambios guardados"),
    );
  }
  async function upload(file: File, logo: boolean) {
    if (logo ? !canWriteDocuments || !billing.data : !canEdit) return;
    try {
      await imageMime(file, logo);
    } catch {
      patch({
        message: logo
          ? tr(
              "Choose a PNG or JPG image up to 15 MB.",
              "Selecciona una imagen PNG o JPG de hasta 15 MB.",
            )
          : tr(
              "Choose a PNG, JPG or WebP image up to 10 MB.",
              "Selecciona una imagen PNG, JPG o WebP de hasta 10 MB.",
            ),
      });
      return;
    }
    await run(
      async (signal, write) => {
        if (logo) {
          const body = new FormData();
          body.append("file", file);
          const saved = parseBilling(
            await write(() =>
              api.request(
                `/billing-profiles/group/${encodeURIComponent(groupId)}/logo/upload`,
                { method: "POST", body, signal },
              ),
            ),
            groupId,
          );
          if (!saved) throw new Error("Missing saved profile");
          if (same()) cache.setQueryData(key, saved);
          // Uploads save independently; keep any unrelated text draft intact.
          if (current()?.values.mode) {
            const v = current()!.values,
              base = JSON.parse(v.base || "{}");
            patch({
              values: {
                ...v,
                logoUrl: saved.logoUrl || "",
                base: JSON.stringify({ ...base, logoUrl: saved.logoUrl || "" }),
              },
            });
          }
        } else {
          const mimeType = await imageMime(file, false);
          const sas = groupUpload(
            await api.request(
              `/blob/groups/${encodeURIComponent(groupId)}/upload-sas`,
              {
                method: "POST",
                body: { mimeType, strategy: "versioned" },
                signal,
              },
            ),
            groupId,
          );
          const response = await fetch(sas.uploadUrl, {
            method: "PUT",
            body: file,
            credentials: "omit",
            headers: {
              "x-ms-blob-type": "BlockBlob",
              "Content-Type": mimeType,
            },
            signal,
          });
          if (!response.ok) throw new Error("Upload failed");
          await write(() =>
            api.request(`/groups/${encodeURIComponent(groupId)}/photo`, {
              method: "PATCH",
              body: { blobName: sas.blobName },
              signal,
              responseType: "none",
            }),
          );
          await refreshBusiness(signal);
        }
      },
      tr("Image saved automatically", "Imagen guardada automáticamente"),
    );
  }
  async function reload() {
    if (
      flight.current ||
      !window.confirm(
        tr(
          "Reload saved data and discard these local edits?",
          "¿Recargar los datos guardados y descartar estos cambios locales?",
        ),
      )
    )
      return;
    const controller = new AbortController();
    flight.current = controller;
    patch({ busy: true });
    try {
      const saved = await getBilling(controller.signal);
      await refreshBusiness(controller.signal);
      if (same()) cache.setQueryData(key, saved);
      patch({
        values: {},
        dirty: false,
        uncertain: false,
        message: tr("Saved data reloaded", "Datos guardados recargados"),
      });
    } catch {
      patch({ message: t("error") });
    } finally {
      flight.current = null;
      patch({ busy: false });
    }
  }
  return {
    business,
    billing,
    values,
    state,
    canEdit,
    canBill: canWriteDocuments,
    start,
    update,
    close,
    save,
    upload,
    reload,
    tr,
    t,
    groupId,
  };
}
