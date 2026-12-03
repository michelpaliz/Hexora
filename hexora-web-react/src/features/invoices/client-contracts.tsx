import { confirmMessage } from "@/components/confirmation";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { api } from "@/services/api";
import { Button } from "@/components/ui/button";
import { State, EditingSurface } from "@/components/surfaces";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { parseClientContracts } from "./client-invoice-contracts";
export function ClientContracts({
  groupId,
  clientId,
  scope,
}: {
  groupId: string;
  clientId: string;
  scope: string;
}) {
  const { canWriteDocuments } = useBusiness(),
    { t, locale } = useLocale(),
    cache = useQueryClient(),
    tr = (es: string, en: string) => (locale === "es" ? es : en);
  const base = `/clients/${encodeURIComponent(clientId)}/contracts`,
    draftKey = `client-contract:${clientId}`;
  const { canEdit: canManageGroup } = useCalendarAccess();
  const canManageContracts = canWriteDocuments && canManageGroup;
  const state = useWorkspace((s) => s.incomeDrafts[draftKey]),
    values = state?.values || {};
  const update = (patch: Partial<NonNullable<typeof state>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(draftKey, patch);
  };
  const field = (key: string, value: string) =>
    update({ values: { ...values, [key]: value }, dirty: true });
  const query = useQuery({
    queryKey: ["business", scope, "client-contracts", clientId],
    queryFn: async ({ signal }) =>
      parseClientContracts(
        await api.request(base, { signal }),
        groupId,
        clientId,
      ),
  });
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(
      null,
    ),
    [opening, setOpening] = useState(false),
    [error, setError] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  async function open(id: string) {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setOpening(true);
    setError(false);
    setPreview(null);
    try {
      const ref = z.object({ url: z.url(), fileName: z.string() }).parse(
        await api.request(`${base}/${encodeURIComponent(id)}/file`, {
          signal: abort.signal,
        }),
      );
      const url = new URL(ref.url);
      if (url.protocol !== "https:" || url.username || url.password)
        throw new Error("Unsafe file URL");
      const response = await fetch(url, {
        signal: abort.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("File failed");
      const blob = await response.blob();
      if (!abort.signal.aborted && useWorkspace.getState().scope === scope)
        setPreview({ url: URL.createObjectURL(blob), name: ref.fileName });
    } catch {
      if (!abort.signal.aborted) setError(true);
    } finally {
      if (!abort.signal.aborted) setOpening(false);
    }
  }
  const writeLock = useRef(false);
  async function remove(id: string) {
    if (
      writeLock.current ||
      !canManageContracts ||
      state?.busy ||
      !(await confirmMessage(tr(
          "¿Eliminar este contrato y su archivo? Esta acción no se puede deshacer.",
          "Delete this contract and its file? This cannot be undone.",
        ), "delete"))
    )
      return;
    writeLock.current = true;
    update({ busy: true });
    setError(false);
    try {
      await api.request(`${base}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await cache.invalidateQueries({
        queryKey: ["business", scope, "client-contracts", clientId],
      });
      controller.current?.abort();
      setPreview(null);
    } catch {
      setError(true);
    } finally {
      writeLock.current = false;
      update({ busy: false });
    }
  }
  async function save() {
    if (
      writeLock.current ||
      !canManageContracts ||
      state?.busy ||
      state?.uncertain
    )
      return;
    if (
      !(await confirmMessage(tr(
          "¿Guardar este contrato y sus datos?",
          "Save this contract and its details?",
        ), "save"))
    )
      return;
    writeLock.current = true;
    update({ busy: true, message: "" });
    try {
      const fields = {
        title: values.title || null,
        status: values.status || "active",
        contractType: values.contractType || "custom",
        startDate: values.startDate || null,
        endDate: values.endDate || null,
        renewalDate: values.renewalDate || null,
        signedAt: values.signedAt || null,
        notes: values.notes || null,
        version: Number(values.version || 1),
        isCurrent: values.isCurrent === "true",
        tags: (values.tags || "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      };
      let body: unknown = fields;
      if (!values.id) {
        if (!state?.file) throw new Error("Missing file");
        const form = new FormData();
        form.set("file", state.file);
        for (const [key, value] of Object.entries(fields))
          if (value != null)
            form.set(
              key,
              typeof value === "object" ? JSON.stringify(value) : String(value),
            );
        body = form;
      }
      const response = await api.request(
        values.id ? `${base}/${encodeURIComponent(values.id)}` : base,
        { method: values.id ? "PATCH" : "POST", body },
      );
      parseClientContracts([response], groupId, clientId);
      update({
        busy: false,
        dirty: false,
        uncertain: false,
        values: {},
        file: undefined,
        message: "",
      });
      void cache.invalidateQueries({
        queryKey: ["business", scope, "client-contracts", clientId],
      });
    } catch {
      update({
        busy: false,
        uncertain: true,
        message: tr(
          "No se pudo confirmar el guardado. Actualiza la lista y comprueba el resultado antes de volver a intentarlo.",
          "Save could not be confirmed. Refresh the list and check the result before trying again.",
        ),
      });
    } finally {
      writeLock.current = false;
    }
  }
  return (
    <>
      <header className="page-heading">
        <h3>{tr("Contratos", "Contracts")}</h3>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {t("refresh")}
        </Button>
        {canManageContracts && !values.open && (
          <Button
            onClick={() =>
              update({
                values: {
                  open: "true",
                  status: "active",
                  contractType: "custom",
                  version: "1",
                },
              })
            }
          >
            {tr("Añadir contrato", "Add contract")}
          </Button>
        )}
      </header>
      {values.open && (
        <EditingSurface>
          <form
            className="workflow-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset disabled={state?.busy || state?.uncertain}>
              {!values.id && (
                <label>
                  PDF
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    required={!state?.file}
                    onChange={(e) =>
                      update({ file: e.target.files?.[0], dirty: true })
                    }
                  />
                  {state?.file?.name}
                </label>
              )}
              <label>
                {tr("Título", "Title")}
                <input
                  value={values.title || ""}
                  onChange={(e) => field("title", e.target.value)}
                />
              </label>
              <label>
                {t("status")}
                <select
                  value={values.status || "active"}
                  onChange={(e) => field("status", e.target.value)}
                >
                  {[
                    ["draft", tr("Borrador", "Draft")],
                    ["active", tr("Activo", "Active")],
                    ["expired", tr("Caducado", "Expired")],
                    ["terminated", tr("Finalizado", "Terminated")],
                    ["archived", tr("Archivado", "Archived")],
                  ].map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr("Tipo", "Type")}
                <select
                  value={values.contractType || "custom"}
                  onChange={(e) => field("contractType", e.target.value)}
                >
                  {[
                    ["custom", tr("Otro", "Other")],
                    ["service", tr("Servicio", "Service")],
                    ["maintenance", tr("Mantenimiento", "Maintenance")],
                    ["rental", tr("Alquiler", "Rental")],
                    ["nda", tr("Confidencialidad", "Confidentiality")],
                  ].map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {[
                ["startDate", tr("Inicio", "Start")],
                ["endDate", tr("Fin", "End")],
                ["renewalDate", tr("Renovación", "Renewal")],
                ["signedAt", tr("Firma", "Signed")],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="date"
                    min={key === "endDate" ? values.startDate : undefined}
                    value={values[key] || ""}
                    onChange={(e) => field(key, e.target.value)}
                  />
                </label>
              ))}
              <label>
                {tr("Versión", "Version")}
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={values.version || "1"}
                  onChange={(e) => field("version", e.target.value)}
                />
              </label>
              <label>
                {tr("Etiquetas separadas por comas", "Comma-separated tags")}
                <input
                  value={values.tags || ""}
                  onChange={(e) => field("tags", e.target.value)}
                />
              </label>
              <label>
                {tr("Notas", "Notes")}
                <textarea
                  value={values.notes || ""}
                  onChange={(e) => field("notes", e.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={values.isCurrent === "true"}
                  onChange={(e) => field("isCurrent", String(e.target.checked))}
                />
                {tr("Contrato actual", "Current contract")}
              </label>
              <Button type="submit">
                {tr("Revisar y guardar", "Review and save")}
              </Button>
            </fieldset>
            {state?.message && <p role="alert">{state.message}</p>}
            {state?.uncertain && (
              <Button
                type="button"
                variant="secondary"
                onClick={async () => {
                  const result = await query.refetch();
                  if (
                    result.isSuccess &&
                    (await confirmMessage(tr(
                        "¿Has comprobado que es necesario volver a guardar?",
                        "Have you checked that saving again is necessary?",
                      ), "save"))
                  )
                    update({ uncertain: false, message: "" });
                }}
              >
                {tr("Comprobar antes de reintentar", "Check before retrying")}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={state?.busy}
              onClick={async () => {
                if (
                  (state?.dirty || state?.uncertain) &&
                  !(await confirmMessage(t("docLeave"), "discard"))
                )
                  return;
                update({
                  values: {},
                  dirty: false,
                  uncertain: false,
                  file: undefined,
                  message: "",
                });
              }}
            >
              {t("cancel")}
            </Button>
          </form>
        </EditingSurface>
      )}
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <>
          {!query.data.length && <State>{t("empty")}</State>}
          {query.data.map((c) => (
            <article className="client-contract-row" key={c.id}>
              <div>
                <strong>{c.title || c.fileName}</strong>
                <p>
                  {(
                    {
                      active: tr("Activo", "Active"),
                      draft: tr("Borrador", "Draft"),
                      expired: tr("Caducado", "Expired"),
                      terminated: tr("Finalizado", "Terminated"),
                      archived: tr("Archivado", "Archived"),
                    } as Record<string, string>
                  )[c.status || ""] ||
                    c.status ||
                    "—"}{" "}
                  · {c.startDate?.slice(0, 10) || "—"} –{" "}
                  {c.endDate?.slice(0, 10) || "—"}
                  {c.isCurrent ? ` · ${tr("Actual", "Current")}` : ""}
                </p>
                {c.notes && <p>{c.notes}</p>}
              </div>
              <div className="actions">
                <Button
                  variant="secondary"
                  disabled={opening}
                  onClick={() => void open(c.id)}
                >
                  {tr("Ver PDF", "View PDF")}
                </Button>
                {canManageContracts && (
                  <Button
                    variant="ghost"
                    disabled={state?.busy || !!values.open}
                    onClick={() => void remove(c.id)}
                  >
                    {tr("Eliminar", "Delete")}
                  </Button>
                )}
                {canManageContracts && (
                  <Button
                    variant="ghost"
                    disabled={state?.busy}
                    onClick={async () => {
                      if (
                        (state?.dirty || state?.uncertain) &&
                        !(await confirmMessage(t("docLeave"), "discard"))
                      )
                        return;
                      update({
                        values: {
                          open: "true",
                          id: c.id,
                          title: c.title || "",
                          status: c.status || "active",
                          contractType: c.contractType || "custom",
                          startDate: c.startDate?.slice(0, 10) || "",
                          endDate: c.endDate?.slice(0, 10) || "",
                          renewalDate: c.renewalDate?.slice(0, 10) || "",
                          signedAt: c.signedAt?.slice(0, 10) || "",
                          notes: c.notes || "",
                          version: String(c.version || 1),
                          isCurrent: String(c.isCurrent || false),
                          tags: c.tags?.join(", ") || "",
                        },
                        file: undefined,
                        dirty: false,
                        uncertain: false,
                        message: "",
                      });
                    }}
                  >
                    {t("docEdit")}
                  </Button>
                )}
              </div>
            </article>
          ))}
        </>
      )}
      {error && <p role="alert">{t("error")}</p>}
      {opening && <State>{t("loading")}</State>}
      {preview && (
        <section>
          <Button variant="ghost" onClick={() => setPreview(null)}>
            {tr("Cerrar PDF", "Close PDF")}
          </Button>
          <HexoraPdfViewer url={preview.url} filename={preview.name} />
        </section>
      )}
    </>
  );
}
