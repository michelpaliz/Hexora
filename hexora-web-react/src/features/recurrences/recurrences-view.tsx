import { confirmMessage } from "@/components/confirmation";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { recurrenceFrequency, recurrenceCalendarDate } from "./detail-format";
import "./recurrence-detail.css";
import { RowActions } from "@/components/row-actions";
import { DataTable } from "@/components/data-table";

import { useEffect, useRef, useState } from "react";
import "@/features/invoices/invoice-list.css";
import "./recurrence-list.css";
import {
  useColumnFilters,
  ColumnFilterHeader,
  ColumnFilterStatus,
} from "@/components/column-filters";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  ArrowDownUp,
  Pencil,
  Trash2,
  Plus,
  RefreshCw,
  Search,
  X,
  Pause,
  Play,
} from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { State } from "@/components/surfaces";
import { parseClients, clientSchema } from "@/features/clients/contracts";
import { formatMoney } from "@/features/invoices/summary";
import {
  parseDocument,
  documentId,
  documentNumber,
} from "@/features/income/document-contracts";
import { DocumentDetail } from "@/features/income/document-detail";
import {
  activitySchema,
  frequencies,
  newForm,
  parseSeries,
  parseSeriesList,
  payload,
  revision,
  type Form,
  type Series,
} from "./contracts";
import { RecurrenceDialog } from "./recurrence-dialog";
import RecurrenceEditor, { frequencyLabel } from "./recurrence-editor";
const empty: Record<string, string> = {};
const path = "/recurring-invoices";
export default function RecurrencesView() {
  const { business, canWriteDocuments } = useBusiness(),
    { user } = useSession(),
    { locale, t } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`,
    es = locale === "es";
  const tr = (a: string, b: string) => (es ? a : b);
  const cache = useQueryClient();
  const draft = useWorkspace((s) => s.incomeDrafts.recurringInvoices),
    values = draft?.values || empty;
  const patch = (p: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft("recurringInvoices", p);
  };
  const fields = (p: Record<string, string>) =>
    patch({
      values: {
        ...(useWorkspace.getState().incomeDrafts.recurringInvoices?.values ||
          {}),
        ...p,
      },
    });
  const setFilter = (p: Record<string, string>) => fields({ ...p, page: "0" });
  const [debounced, setDebounced] = useState(values.search || ""),
    [invoice, setInvoice] = useState("");
  const lock = useRef(false);
  const [openingEdit, setOpeningEdit] = useState("");
  const editRequest = useRef<AbortController | null>(null);
  useEffect(() => () => editRequest.current?.abort(), []);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(values.search || ""), 250);
    return () => clearTimeout(timer);
  }, [values.search]);
  const list = useQuery({
    queryKey: ["business", scope, "recurrences"],
    queryFn: async ({ signal }) =>
      parseSeriesList(
        await api.request(`${path}?${new URLSearchParams({ groupId })}`, {
          signal,
        }),
        groupId,
      ),
  });
  const clients = useQuery({
    queryKey: ["business", scope, "recurrence-clients"],
    // Flutter's clients contract returns the complete business list; it does not
    // advertise pagination. Re-requesting it with skip can repeat the same rows.
    queryFn: async ({ signal }) =>
      parseClients(
        await api.request(`/clients?${new URLSearchParams({ groupId })}`, {
          signal,
        }),
        groupId,
      ),
  });
  const loadFailure = (error: unknown) => {
    if (error instanceof z.ZodError) {
      const paths = [
        ...new Set(
          error.issues.map(
            (issue) => issue.path.join(".") || tr("respuesta", "response"),
          ),
        ),
      ]
        .slice(0, 4)
        .join(", ");
      return tr(
        `El servidor devolvió datos con un formato no compatible (${paths}).`,
        `The server returned an unsupported data format (${paths}).`,
      );
    }
    if (error instanceof ApiError) {
      if (error.status === 401)
        return tr(
          "La sesión ha caducado. Vuelve a iniciar sesión.",
          "Your session expired. Sign in again.",
        );
      if (error.status === 403) return t("denied");
      return tr(
        `La solicitud falló (HTTP ${error.status}).`,
        `The request failed (HTTP ${error.status}).`,
      );
    }
    if (error instanceof TypeError)
      return tr(
        "No se pudo conectar con el servidor.",
        "Could not connect to the server.",
      );
    return tr(
      "No se pudo validar la respuesta para este negocio.",
      "Could not validate the response for this business.",
    );
  };
  const clientMap = new Map(clients.data?.map((c) => [c.id, c]));
  const clientName = (s: Series) =>
    clientMap.get(s.clientId)?.name || s.clientName || s.clientId;
  const statusLabel = (v: string) =>
    ({
      active: tr("Activas", "Active"),
      paused: tr("Pausadas", "Paused"),
      canceled: tr("Canceladas", "Canceled"),
      completed: tr("Completadas", "Completed"),
    })[v] || v;
  const date = (v: string | null | undefined, timezone?: string | null) => {
    if (!v || !Number.isFinite(Date.parse(v))) return "—";
    try {
      return new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        ...(timezone ? { timeZone: timezone } : {}),
      }).format(new Date(v));
    } catch {
      return "—";
    }
  };
  const money = (s: Series) =>
    formatMoney(
      s.totals?.total ?? s.grandTotal ?? s.total ?? null,
      s.currency,
      locale,
    );
  const selected = values.selected || "";
  const detail = useQuery({
    queryKey: ["business", scope, "recurrence-detail", selected],
    enabled: !!selected,
    queryFn: async ({ signal }) =>
      parseSeries(
        await api.request(`${path}/${encodeURIComponent(selected)}`, {
          signal,
        }),
        groupId,
        selected,
      ),
  });
  const tab = values.tab || "rule";
  useEffect(() => {
    if (selected) heading.current?.focus();
  }, [selected]);
  const generated = useQuery({
    queryKey: ["business", scope, "recurrence-generated", selected],
    enabled: !!selected && detail.isSuccess && tab === "generated",
    queryFn: async ({ signal }) => {
      const raw = z
        .object({
          invoices: z.array(z.unknown()),
          count: z.number().int().nonnegative(),
        })
        .parse(
          await api.request(
            `${path}/${encodeURIComponent(selected)}/invoices`,
            { signal },
          ),
        );
      return {
        ...raw,
        invoices: raw.invoices.map((v) => parseDocument(v, groupId)),
      };
    },
  });
  const activity = useQuery({
    queryKey: ["business", scope, "recurrence-activity", selected],
    enabled: !!selected && detail.isSuccess && tab === "activity",
    queryFn: async ({ signal }) =>
      activitySchema.parse(
        await api.request(`${path}/${encodeURIComponent(selected)}/activity`, {
          signal,
        }),
      ),
  });
  const [relatedPage, setRelatedPage] = useState(0);
  useEffect(() => setRelatedPage(0), [selected, tab]);
  const form: Form | undefined = values.form
    ? (JSON.parse(values.form) as Form)
    : undefined;
  async function leaveForm() {
    if (
      draft?.busy ||
      ((draft?.dirty || draft?.uncertain) && !(await confirmMessage(t("docLeave"), "discard")))
    )
      return;
    fields({ form: "" });
    patch({ dirty: false, uncertain: false, message: "" });
  }
  async function start(s?: Series) {
    if (
      draft?.busy ||
      ((draft?.dirty || draft?.uncertain) && !(await confirmMessage(t("docLeave"), "discard")))
    )
      return;
    fields({
      form: JSON.stringify(newForm(s)),
      wizardStep: s ? "3" : "0",
      selected: s?.id || selected,
    });
    patch({ dirty: false, uncertain: false, message: "" });
  }
  async function editSeries(id: string) {
    if (!canWriteDocuments || lock.current || draft?.busy || draft?.uncertain)
      return;
    lock.current = true;
    const controller = new AbortController();
    editRequest.current = controller;
    setOpeningEdit(id);
    patch({ message: "" });
    try {
      const latest = parseSeries(
        await api.request(`${path}/${encodeURIComponent(id)}`, {
          signal: controller.signal,
        }),
        groupId,
        id,
      );
      if (controller.signal.aborted || useWorkspace.getState().scope !== scope)
        return;
      if (!["active", "paused"].includes(latest.status))
        throw new ApiError(409, "Series no longer editable");
      cache.setQueryData(["business", scope, "recurrence-detail", id], latest);
      start(latest);
    } catch {
      if (!controller.signal.aborted)
        patch({
          message: tr(
            "No se pudo abrir la recurrencia para editar. Actualiza la lista y vuelve a intentarlo.",
            "Could not open the recurrence for editing. Refresh the list and try again.",
          ),
        });
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setOpeningEdit("");
    }
  }
  async function write(
    label: string,
    action: () => Promise<unknown>,
    onSuccess?: () => void,
  ) {
    const current = useWorkspace.getState().incomeDrafts.recurringInvoices;
    if (
      !canWriteDocuments ||
      lock.current ||
      current?.busy ||
      current?.uncertain ||
      !(await confirmMessage(label, "continue"))
    )
      return;
    lock.current = true;
    patch({ busy: true, message: "" });
    try {
      await action();
      if (useWorkspace.getState().scope !== scope) return;
      patch({
        busy: false,
        dirty: false,
        message: tr("Cambios guardados.", "Changes saved."),
      });
      onSuccess?.();
      await cache.invalidateQueries({ queryKey: ["business", scope] });
    } catch (e) {
      const uncertain = !(
        e instanceof ApiError &&
        e.status >= 400 &&
        e.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "Resultado incierto. Actualiza la lista y revisa la serie y su historial antes de repetir. El borrador se conserva.",
              "Uncertain result. Refresh the list and check the series and its history before repeating. Your draft is retained.",
            )
          : tr(
              "No se pudo guardar. Revisa los datos y permisos; si la serie cambió, vuelve a abrirla. El borrador se conserva.",
              "Could not save. Check the data and permissions; if the series changed, reopen it. Your draft is retained.",
            ),
      });
    } finally {
      lock.current = false;
    }
  }
  async function preflight(s: Series) {
    const latest = parseSeries(
      await api.request(`${path}/${encodeURIComponent(s.id)}`),
      groupId,
      s.id,
    );
    if (revision(latest) !== revision(s))
      throw new ApiError(409, "Series changed");
    if (useWorkspace.getState().scope !== scope)
      throw new ApiError(409, "Scope changed");
  }
  function save() {
    if (!form) return;
    let body: ReturnType<typeof payload>;
    try {
      body = payload(form, groupId);
    } catch {
      patch({ message: t("error") });
      return;
    }
    void write(
      tr(
        `¿Guardar la recurrencia «${form.name}» para futuras emisiones?`,
        `Save recurrence “${form.name}” for future occurrences?`,
      ),
      async () => {
        if (form.source) await preflight(form.source);
        else {
          const client = clientSchema.parse(
            await api.request(`/clients/${encodeURIComponent(form.clientId)}`),
          );
          if (
            client.groupId !== groupId ||
            client.id !== form.clientId ||
            !client.isActive ||
            useWorkspace.getState().scope !== scope
          )
            throw new ApiError(409, "Client changed");
        }
        const saved = parseSeries(
          await api.request(
            form.source
              ? `${path}/${encodeURIComponent(form.source.id)}`
              : path,
            { method: form.source ? "PUT" : "POST", body },
          ),
          groupId,
          form.source?.id,
        );
        if (useWorkspace.getState().scope === scope)
          fields({ form: "", selected: saved.id, tab: "rule" });
      },
    );
  }
  function closeDetail() {
    if (draft?.busy) return;
    setInvoice("");
    fields({ selected: "" });
    requestAnimationFrame(() =>
      document.getElementById(`recurrence-${selected}`)?.focus(),
    );
  }
  const row = detail.data;
  function statusAction(
    s: Series,
    action: "pause" | "resume" | "cancel" | "run",
  ) {
    const label =
      action === "run"
        ? tr(
            "¿Generar la próxima factura de esta serie ahora? Revisa el calendario: esta acción puede adelantar la próxima emisión.",
            "Generate this series’ next invoice now? Review the schedule: this can bring the next occurrence forward.",
          )
        : action === "cancel"
          ? tr(
              `¿Eliminar la recurrencia «${s.name}» de futuras emisiones? Se cancelará la programación. Las facturas emitidas y el historial se conservarán.`,
              `Remove recurrence “${s.name}” from future occurrences? Scheduling will be canceled. Issued invoices and history will be preserved.`,
            )
          : tr(
              "¿Cambiar el estado de esta recurrencia?",
              "Change this recurrence status?",
            );
    void write(
      label,
      async () => {
        await preflight(s);
        const result = await api.request(
          `${path}/${encodeURIComponent(s.id)}${action === "cancel" ? "/cancel" : action === "run" ? "/run" : ""}`,
          {
            method: action === "cancel" || action === "run" ? "POST" : "PUT",
            ...(action === "pause" || action === "resume"
              ? { body: { status: action === "pause" ? "paused" : "active" } }
              : {}),
          },
        );
        if (action === "cancel") {
          const response = z
            .object({ ok: z.literal(true), id: z.string().optional() })
            .parse(result);
          if (response.id && response.id !== s.id)
            throw new Error("Cancellation scope mismatch");
        }
      },
      () => {
        if (action === "cancel") {
          fields({ page: "0" });
          patch({
            message: tr(
              "Recurrencia eliminada de futuras emisiones. Puedes consultar su historial con el filtro Canceladas.",
              "Recurrence removed from future scheduling. Its history remains available under Canceled.",
            ),
          });
        }
        if (action === "run") {
          fields({ tab: "generated" });
          patch({
            message: tr(
              "Solicitud procesada. Revisa las facturas generadas y la actividad para comprobar el resultado.",
              "Request processed. Check generated invoices and activity for the outcome.",
            ),
          });
        }
      },
    );
  }
  const searchedRows = (list.data || [])
    .filter((s) => {
      const status = values.status || "active";
      if (
        status !== "all" &&
        (status === "inactive" ? s.status === "active" : s.status !== status)
      )
        return false;
      if (
        values.inactive !== "yes" &&
        clientMap.get(s.clientId)?.isActive === false
      )
        return false;
      if (values.client && s.clientId !== values.client) return false;
      if (values.frequency && s.frequency !== values.frequency) return false;
      if (
        values.due === "yes" &&
        (!s.nextRunAt || Date.parse(s.nextRunAt) > Date.now() + 7 * 86400000)
      )
        return false;
      return `${clientName(s)} ${s.name}`
        .toLocaleLowerCase(locale)
        .includes(debounced.toLocaleLowerCase(locale));
    })
    .sort((a, b) => {
      const sort = values.sort || "next",
        sign = values.desc === "yes" ? -1 : 1;
      if (sort === "amount") {
        const av = a.totals?.total ?? a.total,
          bv = b.totals?.total ?? b.total;
        if (av == null) return bv == null ? 0 : 1;
        if (bv == null) return -1;
        return sign * (a.currency.localeCompare(b.currency) || av - bv);
      }
      if (sort === "next") {
        if (!a.nextRunAt) return b.nextRunAt ? 1 : 0;
        if (!b.nextRunAt) return -1;
        return (
          sign *
          (Date.parse(a.nextRunAt) - Date.parse(b.nextRunAt) ||
            clientName(a).localeCompare(clientName(b), locale))
        );
      }
      const text = (s: Series) =>
        sort === "client"
          ? clientName(s)
          : sort === "frequency"
            ? frequencyLabel(s.frequency, es)
            : sort === "status"
              ? statusLabel(s.status)
              : s.name;
      return sign * text(a).localeCompare(text(b), locale);
    });
  const columnFilters = useColumnFilters(
    "recurringInvoices",
    searchedRows,
    [
      { id: "client", label: tr("Cliente", "Client"), value: clientName },
      {
        id: "name",
        label: tr("Concepto", "Description"),
        value: (r) => r.name,
      },
      {
        id: "frequency",
        label: tr("Frecuencia", "Frequency"),
        value: (r) => r.frequency,
        format: (v) => frequencyLabel(String(v), es),
      },
      {
        id: "next",
        label: tr("Próxima emisión", "Next issue"),
        value: (r) => r.nextRunAt?.slice(0, 10),
        type: "date",
      },
      {
        id: "amount",
        label: tr("Importe", "Amount"),
        value: (r) => r.totals?.total ?? r.total,
        type: "number",
      },
      {
        id: "status",
        label: tr("Estado", "Status"),
        value: (r) => r.status,
        format: (v) => statusLabel(String(v)),
      },
    ],
    () => fields({ page: "0" }),
  );
  const rows = columnFilters.rows;
  const page = Math.min(
    Number(values.page || 0),
    Math.max(0, Math.ceil(rows.length / 25) - 1),
  );
  const filterCount = [
    (values.status || "active") !== "all",
    !!values.client,
    !!values.frequency,
    values.due === "yes",
    values.inactive === "yes",
  ].filter(Boolean).length;
  const message = draft?.message && (
    <div
      role={draft.uncertain ? "alert" : "status"}
      className="recurrence-message"
    >
      {draft.message}
      {draft.uncertain && (
        <Button
          variant="secondary"
          onClick={async () => {
            if (
              (await confirmMessage(tr(
                  "¿Has comprobado en el servidor si la operación se completó? No repitas una creación o generación que ya exista.",
                  "Have you checked the server records for completion? Do not repeat a creation or generation that already exists.",
                ), "continue"))
            )
              patch({ uncertain: false, message: "" });
          }}
        >
          {tr("He revisado los registros", "I have checked the records")}
        </Button>
      )}
    </div>
  );
  if (form && canWriteDocuments)
    return (
      <>
        {message}
        <RecurrenceEditor
          form={form}
          step={Math.min(
            form.source ? 6 : 4,
            Math.max(0, Number(values.wizardStep) || 0),
          )}
          setStep={(step) =>
            fields({
              wizardStep: String(step),
              tab: step === 5 ? "generated" : step === 6 ? "activity" : "rule",
            })
          }
          history={
            <section className="editing-surface">
              <h2>
                {tab === "generated"
                  ? tr("Facturas generadas", "Generated invoices")
                  : tr("Actividad", "Activity")}
              </h2>
              {(
                tab === "generated" ? generated.isPending : activity.isPending
              ) ? (
                <State>{t("loading")}</State>
              ) : (
                  tab === "generated" ? generated.isError : activity.isError
                ) ? (
                <State error>
                  {t("error")}
                  <Button
                    type="button"
                    onClick={() =>
                      tab === "generated"
                        ? void generated.refetch()
                        : void activity.refetch()
                    }
                  >
                    {t("retry")}
                  </Button>
                </State>
              ) : (
                <>
                  {tab === "generated" ? (
                    <>
                      <p>
                        {generated.data?.count ?? 0}{" "}
                        {tr("facturas generadas", "generated invoices")}
                      </p>
                      <ul>
                        {generated.data?.invoices
                          .slice(relatedPage * 25, relatedPage * 25 + 25)
                          .map((d) => (
                            <li key={d.id}>
                              {d.invoiceNumber || d.id} ·{" "}
                              {formatMoney(
                                d.total ?? null,
                                d.currency || "EUR",
                                locale,
                              )}
                            </li>
                          ))}
                      </ul>
                    </>
                  ) : (
                    <>
                      {activity.data?.limited && (
                        <p>
                          {tr(
                            "Se muestra el historial reciente disponible.",
                            "Showing the available recent history.",
                          )}
                        </p>
                      )}
                      {!activity.data?.items.length && (
                        <p>
                          {tr(
                            "Sin actividad registrada.",
                            "No recorded activity.",
                          )}
                        </p>
                      )}
                      <ul>
                        {activity.data?.items
                          .slice(relatedPage * 25, relatedPage * 25 + 25)
                          .map((a) => (
                            <li key={a.id}>
                              {date(a.at)} ·{" "}
                              {(
                                {
                                  created: tr("Creada", "Created"),
                                  updated: tr("Actualizada", "Updated"),
                                  generated: tr("Generada", "Generated"),
                                  skipped: tr("Omitida", "Skipped"),
                                  failed: tr("Error", "Failed"),
                                  canceled: tr("Cancelada", "Canceled"),
                                  completed: tr("Completada", "Completed"),
                                } as Record<string, string>
                              )[a.type] || a.type}{" "}
                              · {a.user?.name}
                              {a.reason && <p>{a.reason}</p>}
                            </li>
                          ))}
                      </ul>
                    </>
                  )}
                  <div className="actions">
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={!relatedPage}
                      onClick={() => setRelatedPage((p) => p - 1)}
                    >
                      {t("previous")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={
                        (relatedPage + 1) * 25 >=
                        (tab === "generated"
                          ? generated.data?.invoices.length || 0
                          : activity.data?.items.length || 0)
                      }
                      onClick={() => setRelatedPage((p) => p + 1)}
                    >
                      {t("next")}
                    </Button>
                  </div>
                </>
              )}
            </section>
          }
          dirty={!!draft?.dirty}
          change={(p) => {
            fields({ form: JSON.stringify({ ...form, ...p }) });
            patch({ dirty: true, message: "" });
          }}
          groupId={groupId}
          scope={scope}
          busy={!!draft?.busy}
          locked={!!draft?.uncertain}
          save={save}
          close={leaveForm}
        />
      </>
    );
  return (
    <TableWorkspaceLayout
      className="recurrences-page recurrence-register"
      aria-label={t("recurringInvoices")}
    >
      {!selected && message}
      <div className="table-workspace-body">
        <CompactPageToolbar
          filterMode="menu"
          search={
            <>
              <label className="search recurrence-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  aria-label={tr(
                    "Buscar clientes o conceptos",
                    "Search clients or descriptions",
                  )}
                  placeholder={tr("Buscar clientes…", "Search clients…")}
                  value={values.search || ""}
                  onChange={(e) => setFilter({ search: e.target.value })}
                />
              </label>
            </>
          }
          filters={
            <>
              <label>
                {tr("Estado", "Status")}
                <select
                  value={values.status || "active"}
                  onChange={(e) => setFilter({ status: e.target.value })}
                >
                  {[
                    "all",
                    "active",
                    "inactive",
                    "paused",
                    "canceled",
                    "completed",
                  ].map((v) => (
                    <option key={v} value={v}>
                      {v === "all"
                        ? t("all")
                        : v === "inactive"
                          ? tr("Inactivas", "Inactive")
                          : statusLabel(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr("Cliente", "Client")}
                <select
                  value={values.client || ""}
                  onChange={(e) => setFilter({ client: e.target.value })}
                >
                  <option value="">{t("all")}</option>
                  {clients.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr("Frecuencia", "Frequency")}
                <select
                  value={values.frequency || ""}
                  onChange={(e) => setFilter({ frequency: e.target.value })}
                >
                  <option value="">{t("all")}</option>
                  {frequencies.map((f) => (
                    <option key={f} value={f}>
                      {frequencyLabel(f, es)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={values.due === "yes"}
                  onChange={(e) =>
                    setFilter({ due: e.target.checked ? "yes" : "no" })
                  }
                />
                {tr(
                  "Próximos 7 días (incluye pendientes)",
                  "Next 7 days (includes overdue)",
                )}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={values.inactive === "yes"}
                  onChange={(e) =>
                    setFilter({ inactive: e.target.checked ? "yes" : "no" })
                  }
                />
                {tr("Mostrar clientes inactivos", "Show inactive clients")}
              </label>
              {(filterCount > 0 || values.search || columnFilters.active) && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    setFilter({
                      status: "all",
                      client: "",
                      frequency: "",
                      due: "no",
                      inactive: "no",
                      search: "",
                    })
                  }
                >
                  {tr("Limpiar filtros", "Clear filters")}
                </Button>
              )}
              <label className="recurrence-sort">
                <ArrowDownUp size={16} />
                <select
                  aria-label={tr("Ordenar recurrencias", "Sort recurrences")}
                  value={columnFilters.view.sort?.id || values.sort || "next"}
                  onChange={(e) => {
                    setFilter({ sort: e.target.value, desc: "no" });
                    columnFilters.set({
                      ...columnFilters.view,
                      sort: { id: e.target.value, desc: false },
                    });
                  }}
                >
                  {[
                    ["next", tr("Próxima creación", "Next creation")],
                    ["client", tr("Cliente A–Z", "Client A–Z")],
                    ["name", tr("Concepto", "Description")],
                    ["amount", tr("Importe", "Amount")],
                    ["frequency", tr("Frecuencia", "Frequency")],
                    ["status", tr("Estado", "Status")],
                  ].map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </>
          }
          actions={
            <>
              <span className="recurrence-count" role="status">
                {list.isSuccess ? `${rows.length}/${list.data.length}` : "—"}
              </span>
              <Help label={t("refresh")}>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={t("refresh")}
                  disabled={list.isFetching}
                  onClick={() => {
                    void list.refetch();
                    void clients.refetch();
                    if (selected) void detail.refetch();
                  }}
                >
                  <RefreshCw size={18} />
                </Button>
              </Help>
            </>
          }
          primary={
            <>
              {canWriteDocuments && (
                <Button
                  disabled={draft?.busy || draft?.uncertain}
                  onClick={() => start()}
                >
                  <Plus size={18} />
                  {tr("Crear recurrencia", "Create recurrence")}
                </Button>
              )}
            </>
          }
          activeFilterCount={filterCount}
        />

        {clients.isError && (
          <State error>
            {tr(
              "No se pudieron cargar los nombres y estados de clientes.",
              "Client names and statuses could not be loaded.",
            )}
            <span>{loadFailure(clients.error)}</span>
            <Button onClick={() => void clients.refetch()}>{t("retry")}</Button>
          </State>
        )}
        {list.isPending ? (
          <State>{t("loading")}</State>
        ) : list.isError ? (
          <State error>
            {t("error")}
            <span>{loadFailure(list.error)}</span>
            <Button onClick={() => void list.refetch()}>{t("retry")}</Button>
          </State>
        ) : (
          <>
            <div className="recurrence-table-scroll table-scroll invoice-register">
              <ColumnFilterStatus control={columnFilters} />
              <DataTable
                data-layout="cards"
                className="recurrence-table series-list-table"
              >
                <thead>
                  <tr>
                    {[
                      ["client", tr("Cliente", "Client")],
                      ["name", tr("Concepto", "Description")],
                      ["frequency", tr("Frecuencia", "Frequency")],
                      ["next", tr("Próxima emisión", "Next issue")],
                      ["amount", tr("Importe", "Amount")],
                      ["status", tr("Estado", "Status")],
                    ].map(([key]) => (
                      <th
                        key={key}
                        data-numeric={key === "amount" || undefined}
                        aria-sort={
                          columnFilters.view.sort?.id === key
                            ? columnFilters.view.sort.desc
                              ? "descending"
                              : "ascending"
                            : "none"
                        }
                      >
                        <ColumnFilterHeader control={columnFilters} id={key} />
                      </th>
                    ))}
                    <th data-column="actions">
                      <span className="sr-only">
                        {tr("Acciones", "Actions")}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(page * 25, page * 25 + 25).map((s) => (
                    <tr
                      key={s.id}
                      data-selected={selected === s.id}
                      onClick={() => {
                        fields({ selected: s.id, tab: "rule" });
                        patch({ message: "" });
                      }}
                    >
                      <td>
                        <button
                          id={`recurrence-${s.id}`}
                          className="recurrence-open"
                          aria-label={`${tr("Abrir recurrencia", "Open recurrence")}: ${clientName(s)} — ${s.name}`}
                          onClick={() => {
                            fields({ selected: s.id, tab: "rule" });
                          }}
                        >
                          {clientName(s)}
                        </button>
                      </td>
                      <td>{s.name}</td>
                      <td data-label={tr("Frecuencia", "Frequency")}>
                        {frequencyLabel(s.frequency, es)}
                        {s.interval > 1 ? ` × ${s.interval}` : ""}
                      </td>
                      <td data-label={tr("Próxima emisión", "Next issue")}>
                        {date(s.nextRunAt, s.timezone)}
                      </td>
                      <td
                        data-numeric
                        className="recurrence-amount"
                        data-label={tr("Importe", "Amount")}
                      >
                        {money(s)}
                      </td>
                      <td data-label={tr("Estado", "Status")}>
                        <span className={`recurrence-status ${s.status}`}>
                          {statusLabel(s.status)}
                        </span>
                      </td>
                      <td
                        data-column="actions"
                        className="recurrence-row-actions"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {canWriteDocuments &&
                          ["active", "paused"].includes(s.status) && (
                            <RowActions name={s.name}>
                              <Button
                                role="menuitem"
                                variant="ghost"
                                disabled={
                                  !!openingEdit ||
                                  !!draft?.busy ||
                                  !!draft?.uncertain
                                }
                                aria-label={`${tr("Editar recurrencia", "Edit recurrence")}: ${s.name}`}
                                onClick={() => void editSeries(s.id)}
                              >
                                <Pencil size={16} aria-hidden="true" />
                                {openingEdit === s.id
                                  ? t("loading")
                                  : tr("Editar", "Edit")}
                              </Button>
                              <div role="separator" />
                              <Help
                                label={tr(
                                  "Detiene futuras emisiones; conserva las facturas y el historial.",
                                  "Stops future occurrences; preserves invoices and history.",
                                )}
                              >
                                <Button
                                  role="menuitem"
                                  data-destructive
                                  variant="ghost"
                                  disabled={
                                    !!openingEdit ||
                                    !!draft?.busy ||
                                    !!draft?.uncertain
                                  }
                                  aria-label={`${tr("Eliminar recurrencia", "Remove recurrence")}: ${s.name}`}
                                  onClick={() => statusAction(s, "cancel")}
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                  {tr("Eliminar", "Remove")}
                                </Button>
                              </Help>
                            </RowActions>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
            {!rows.length && (
              <State>
                {tr(
                  "No hay recurrencias con estos filtros.",
                  "No recurrences match these filters.",
                )}
              </State>
            )}
            <div className="pagination">
              <span>
                {rows.length
                  ? `${page * 25 + 1}–${Math.min((page + 1) * 25, rows.length)} / ${rows.length}`
                  : "0"}
              </span>
              <Button
                variant="ghost"
                disabled={!page}
                onClick={() => fields({ page: String(page - 1) })}
              >
                {t("previous")}
              </Button>
              <Button
                variant="ghost"
                disabled={(page + 1) * 25 >= rows.length}
                onClick={() => fields({ page: String(page + 1) })}
              >
                {t("next")}
              </Button>
            </div>
          </>
        )}
      </div>
      {selected && (
        <RecurrenceDialog
          label={tr("Detalle de recurrencia", "Recurrence details")}
          busy={!!draft?.busy}
          onClose={() => (invoice ? setInvoice("") : closeDetail())}
        >
          {message}
          <section
            className="editing-surface recurrence-detail"
            aria-label={tr("Detalle de recurrencia", "Recurrence details")}
          >
            <header className="recurrence-detail-header">
              <div>
                <h2 ref={heading} tabIndex={-1}>
                  {row?.name || t("loading")}
                </h2>
                {row && (
                  <div className="recurrence-detail-subtitle">
                    <span>{clientName(row)}</span>
                    <span className={`recurrence-status ${row.status}`}>
                      {
                        {
                          active: tr("Activa", "Active"),
                          paused: tr("Pausada", "Paused"),
                          canceled: tr("Cancelada", "Canceled"),
                          completed: tr("Completada", "Completed"),
                        }[row.status]
                      }
                    </span>
                  </div>
                )}
              </div>
              <Help label={t("close")}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("close")}
                  disabled={draft?.busy}
                  onClick={closeDetail}
                >
                  <X size={18} aria-hidden="true" />
                </Button>
              </Help>
            </header>
            {detail.isPending ? (
              <State>{t("loading")}</State>
            ) : detail.isError ? (
              <State error>
                {t("error")}
                <Button onClick={() => void detail.refetch()}>
                  {t("retry")}
                </Button>
              </State>
            ) : (
              row && (
                <>
                  <dl className="recurrence-detail-summary">
                    <div>
                      <dt>{tr("Importe recurrente", "Recurring amount")}</dt>
                      <dd className="recurrence-summary-amount">
                        {money(row)}
                      </dd>
                    </div>
                    <div>
                      <dt>{tr("Próxima emisión", "Next issue")}</dt>
                      <dd className="recurrence-summary-next">
                        {date(row.nextRunAt, row.timezone)}
                      </dd>
                    </div>
                    <div>
                      <dt>{tr("Finaliza", "Ends")}</dt>
                      <dd>
                        {row.endDate
                          ? recurrenceCalendarDate(row.endDate, locale)
                          : row.count
                            ? tr(
                                `${row.runCount ?? 0} de ${row.count} emisiones`,
                                `${row.runCount ?? 0} of ${row.count} occurrences`,
                              )
                            : tr("Sin fin", "Never")}
                      </dd>
                    </div>
                  </dl>
                  {canWriteDocuments && (
                    <div className="recurrence-detail-actions">
                      <Button
                        disabled={
                          !!draft?.busy ||
                          !!draft?.uncertain ||
                          !!openingEdit ||
                          !["active", "paused"].includes(row.status)
                        }
                        onClick={() => void editSeries(row.id)}
                      >
                        <Pencil size={16} aria-hidden="true" />
                        {tr("Editar recurrencia", "Edit recurrence")}
                      </Button>
                      {row.status === "active" && (
                        <Button
                          variant="secondary"
                          disabled={draft?.busy || draft?.uncertain}
                          aria-describedby="recurrence-run-explanation"
                          onClick={() => statusAction(row, "run")}
                        >
                          {tr(
                            "Generar próxima factura",
                            "Generate next invoice",
                          )}
                        </Button>
                      )}
                      {["active", "paused"].includes(row.status) && (
                        <RowActions name={row.name}>
                          <Button
                            role="menuitem"
                            variant="ghost"
                            disabled={draft?.busy || draft?.uncertain}
                            onClick={() =>
                              statusAction(
                                row,
                                row.status === "active" ? "pause" : "resume",
                              )
                            }
                          >
                            {row.status === "active" ? (
                              <Pause size={16} aria-hidden="true" />
                            ) : (
                              <Play size={16} aria-hidden="true" />
                            )}
                            {row.status === "active"
                              ? tr("Pausar", "Pause")
                              : tr("Reanudar", "Resume")}
                          </Button>
                          <hr role="separator" />
                          <Button
                            role="menuitem"
                            variant="ghost"
                            data-destructive
                            disabled={draft?.busy || draft?.uncertain}
                            onClick={() => statusAction(row, "cancel")}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                            {tr("Eliminar recurrencia", "Remove recurrence")}
                          </Button>
                        </RowActions>
                      )}
                    </div>
                  )}
                  {canWriteDocuments && row.status === "active" && (
                    <p
                      id="recurrence-run-explanation"
                      className="recurrence-run-explanation"
                    >
                      {tr(
                        "La generación manual solicita la próxima factura ahora y puede adelantar la emisión prevista. Se pedirá confirmación.",
                        "Manual generation requests the next invoice now and may bring the scheduled issue forward. Confirmation is required.",
                      )}
                    </p>
                  )}
                  <div
                    className="recurrence-tabs"
                    role="group"
                    aria-label={tr(
                      "Secciones de recurrencia",
                      "Recurrence sections",
                    )}
                  >
                    {[
                      ["rule", tr("Regla", "Rule")],
                      ["template", tr("Plantilla", "Template")],
                      [
                        "generated",
                        tr("Facturas generadas", "Generated invoices"),
                      ],
                      ["activity", tr("Actividad", "Activity")],
                    ].map(([v, l]) => (
                      <Button
                        key={v}
                        variant="ghost"
                        aria-pressed={tab === v}
                        onClick={() => fields({ tab: v })}
                      >
                        {l}
                      </Button>
                    ))}
                  </div>
                  {tab === "rule" && (
                    <dl className="recurrence-rule recurrence-detail-grid">
                      <div>
                        <dt>{tr("Frecuencia", "Frequency")}</dt>
                        <dd>
                          {recurrenceFrequency(
                            row.frequency,
                            row.interval,
                            locale,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>{tr("Inicio", "Start")}</dt>
                        <dd>{recurrenceCalendarDate(row.startDate, locale)}</dd>
                      </div>
                      <div>
                        <dt>{tr("Hora de emisión", "Issue time")}</dt>
                        <dd>{row.timeOfDay || "—"}</dd>
                      </div>
                      <div>
                        <dt>{tr("Zona horaria", "Time zone")}</dt>
                        <dd>{row.timezone || "UTC"}</dd>
                      </div>
                      <div>
                        <dt>{tr("Día de emisión", "Billing day")}</dt>
                        <dd>{row.billDay ?? "—"}</dd>
                      </div>
                      <div>
                        <dt>{tr("Fecha de factura", "Invoice date")}</dt>
                        <dd>
                          {row.invoiceDateMode === "execution_day"
                            ? tr("Día de ejecución", "Execution day")
                            : row.invoiceDateMode === "fixed_day"
                              ? `${tr("Día fijo", "Fixed day")}: ${row.invoiceDateDay}`
                              : `${tr("Desplazamiento", "Offset")}: ${row.invoiceDateOffsetDays}`}
                        </dd>
                      </div>
                      <div className="recurrence-detail-exceptions">
                        <dt>{tr("Exclusiones", "Exclusions")}</dt>
                        <dd>
                          {row.exceptions
                            .map((value) =>
                              recurrenceCalendarDate(value, locale),
                            )
                            .join(", ") || "—"}
                        </dd>
                      </div>
                    </dl>
                  )}
                  {tab === "template" && (
                    <>
                      <p>{row.notes}</p>
                      <div className="recurrence-table-scroll">
                        <DataTable className="recurrence-table">
                          <thead>
                            <tr>
                              {[
                                tr("Concepto", "Description"),
                                tr("Cantidad", "Quantity"),
                                tr("Precio unitario", "Unit price"),
                                tr("IVA (%)", "Tax (%)"),
                              ].map((l) => (
                                <th key={l}>{l}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {row.lines.map((l, i) => (
                              <tr key={i}>
                                <td>{l.description}</td>
                                <td>
                                  {l.quantity} {l.unit}
                                </td>
                                <td>
                                  {formatMoney(
                                    l.unitPrice,
                                    row.currency,
                                    locale,
                                  )}
                                </td>
                                <td>{l.taxRate}</td>
                              </tr>
                            ))}
                          </tbody>
                        </DataTable>
                      </div>
                      <p>
                        {tr("Descuento fijo", "Fixed discount")}:{" "}
                        {formatMoney(row.discountAmount, row.currency, locale)}{" "}
                        · {tr("Descuento", "Discount")}: {row.discountPercent}%
                      </p>
                    </>
                  )}
                  {tab === "generated" &&
                    (generated.isPending ? (
                      <State>{t("loading")}</State>
                    ) : generated.isError ? (
                      <State error>
                        {t("error")}
                        <Button onClick={() => void generated.refetch()}>
                          {t("retry")}
                        </Button>
                      </State>
                    ) : (
                      <>
                        <p>
                          {generated.data.count}{" "}
                          {tr("facturas generadas", "generated invoices")}
                        </p>
                        {generated.data.invoices
                          .slice(relatedPage * 25, relatedPage * 25 + 25)
                          .map((d) => (
                            <Button
                              className="recurrence-generated"
                              key={documentId(d)}
                              variant="ghost"
                              onClick={() => setInvoice(documentId(d))}
                            >
                              {documentNumber(d) || documentId(d)} ·{" "}
                              {date(d.issueDate)} ·{" "}
                              {formatMoney(
                                d.totals?.total ?? d.total ?? null,
                                d.currency,
                                locale,
                              )}
                            </Button>
                          ))}
                      </>
                    ))}
                  {tab === "activity" &&
                    (activity.isPending ? (
                      <State>{t("loading")}</State>
                    ) : activity.isError ? (
                      <State error>
                        {t("error")}
                        <Button onClick={() => void activity.refetch()}>
                          {t("retry")}
                        </Button>
                      </State>
                    ) : (
                      <>
                        {activity.data.limited && (
                          <p>
                            {tr(
                              "Se muestra el historial reciente disponible.",
                              "Showing the available recent history.",
                            )}
                          </p>
                        )}
                        {activity.data.items.length === 0 && (
                          <State>
                            {tr(
                              "Sin actividad registrada.",
                              "No recorded activity.",
                            )}
                          </State>
                        )}
                        <ol>
                          {activity.data.items
                            .slice(relatedPage * 25, relatedPage * 25 + 25)
                            .map((a) => (
                              <li key={a.id}>
                                {date(a.at)} ·{" "}
                                {{
                                  created: tr("Creada", "Created"),
                                  updated: tr("Actualizada", "Updated"),
                                  generated: tr("Generada", "Generated"),
                                  skipped: tr("Omitida", "Skipped"),
                                  failed: tr("Error", "Failed"),
                                  canceled: tr("Cancelada", "Canceled"),
                                  completed: tr("Completada", "Completed"),
                                }[a.type] || a.type}{" "}
                                · {a.user?.name}
                                {a.reason && <p>{a.reason}</p>}
                              </li>
                            ))}
                        </ol>
                      </>
                    ))}
                  {["activity", "generated"].includes(tab) && (
                    <div className="actions">
                      <Button
                        variant="ghost"
                        disabled={!relatedPage}
                        onClick={() => setRelatedPage((p) => p - 1)}
                      >
                        {t("previous")}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={
                          (relatedPage + 1) * 25 >=
                          (tab === "activity"
                            ? (activity.data?.items.length ?? 0)
                            : (generated.data?.invoices.length ?? 0))
                        }
                        onClick={() => setRelatedPage((p) => p + 1)}
                      >
                        {t("next")}
                      </Button>
                    </div>
                  )}
                </>
              )
            )}
          </section>
          {invoice && (
            <DocumentDetail
              kind="invoice"
              id={invoice}
              ids={generated.data?.invoices.map(documentId) || []}
              onSelect={setInvoice}
              onClose={() => setInvoice("")}
            />
          )}
        </RecurrenceDialog>
      )}
    </TableWorkspaceLayout>
  );
}
