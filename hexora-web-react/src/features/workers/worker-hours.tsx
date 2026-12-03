import { confirmMessage } from "@/components/confirmation";
import { DataTable } from "@/components/data-table";
import { RowActions } from "@/components/row-actions";
import { CalendarDays, Clock, CheckCircle2 } from "lucide-react";
import {
  ChevronLeft,
  ChevronRight,
  Timer,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { formatMoney } from "@/features/invoices/summary";
import {
  workerMonthRange,
  parseEntries,
  parseWorkerTotals,
  workerName,
  type Worker,
  type TimeEntry,
} from "./contracts";
import { TimeEntryEditor, hoursDraftKey } from "./time-entry-editor";
import "./worker-hours.css";
import { HoursImport } from "./hours-import";
export function WorkerHours({
  worker,
  month,
  canManage = false,
  canExport = false,
  onMonth,
}: {
  worker: Worker;
  month: string;
  canManage?: boolean;
  canExport?: boolean;
  onMonth?: (month: string) => void;
}) {
  const { business, canReadWorkers } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const es = locale === "es";
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const base = `/groups/${encodeURIComponent(groupId)}/time-tracking`;
  const params = new URLSearchParams({
    workerId: worker.id,
    month,
    ...workerMonthRange(month),
  });
  const cache = useQueryClient();
  const [missingDays, setMissingDays] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [preview, setPreview] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const alive = useRef(true),
    actionBusy = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  const draftKey = hoursDraftKey(worker.id, month);
  const draft = useWorkspace((s) => s.workerDrafts[draftKey]);
  const entries = useQuery({
    queryKey: ["business", scope, "worker-hours", worker.id, month, "entries"],
    enabled: canReadWorkers,
    queryFn: async ({ signal }) =>
      parseEntries(
        await api.request(`${base}/time-entries?${params}`, { signal }),
        groupId,
        worker.id,
      ),
  });
  const totals = useQuery({
    queryKey: ["business", scope, "worker-hours", worker.id, month, "totals"],
    enabled: canReadWorkers,
    queryFn: async ({ signal }) =>
      parseWorkerTotals(
        await api.request(`${base}/totals?${params}`, { signal }),
        worker.id,
      ),
  });
  const fmt = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  const localInput = (value: string) => {
    const d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, -1);
  };
  const editorBusy = !!(draft?.busy || draft?.uncertain);
  const startEditor = async (entry?: TimeEntry, advance = false, day?: string) => {
    if (
      !canManage ||
      editorBusy ||
      (draft?.dirty &&
        !(await confirmMessage(es ? "¿Descartar los cambios?" : "Discard changes?", "discard")))
    )
      return;
    useWorkspace.getState().setWorkerDraft(draftKey, {
      dirty: false,
      message: "",
      values: advance
        ? {
            mode: "advance",
            advanceAmount: String(
              totals.data?.advanceAmount ?? worker.advanceAmount ?? 0,
            ),
          }
        : {
            mode: "entry",
            id: entry?.id || "",
            startedAt: entry
              ? localInput(entry.startedAt)
              : `${day || month + "-01"}T08:00`,
            endedAt: entry?.endedAt
              ? localInput(entry.endedAt)
              : `${day || month + "-01"}T17:00`,
            breakMinutes: String(entry?.breakMinutes ?? 0),
            notes: entry?.notes || "",
          },
    });
  };
  async function remove(entry: TimeEntry) {
    if (
      !canManage ||
      !entry.id ||
      actionBusy.current ||
      editorBusy ||
      !(await confirmMessage(es ? "¿Eliminar este registro de horas?" : "Delete this time entry?", "delete"))
    )
      return;
    actionBusy.current = true;
    setBusy(true);
    setError("");
    try {
      await api.request(
        `${base}/time-entries/${encodeURIComponent(entry.id)}`,
        { method: "DELETE", responseType: "none" },
      );
      await cache.invalidateQueries({
        queryKey: ["business", scope, "worker-hours"],
      });
    } catch {
      if (alive.current)
        setError(
          es
            ? "No se pudo confirmar la eliminación. Actualiza los registros antes de volver a intentarlo."
            : "Could not confirm deletion. Refresh entries before trying again.",
        );
    } finally {
      actionBusy.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function exportFile(
    kind: "excel" | "payroll" | "calendar",
    download = false,
  ) {
    if (!canExport || actionBusy.current) return;
    actionBusy.current = true;
    setBusy(true);
    setError("");
    try {
      const p = new URLSearchParams(params);
      p.set("lang", locale);
      const path =
        kind === "excel"
          ? "/export"
          : kind === "payroll"
            ? "/export/pdf/preview"
            : "/export/pdf/monthly-calendar";
      const blob = (await api.request(`${base}${path}?${p}`, {
        download: kind === "excel",
        blob: kind !== "excel",
      })) as Blob;
      if (!alive.current || useWorkspace.getState().scope !== scope) return;
      const filename = `hours-${worker.id}-${month}-${kind}.${kind === "excel" ? "xlsx" : "pdf"}`;
      const url = URL.createObjectURL(blob);
      if (kind === "excel" || download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else setPreview({ url, filename });
    } catch (e) {
      if (alive.current)
        setError(
          t(e instanceof ApiError && e.status === 403 ? "denied" : "error"),
        );
    } finally {
      actionBusy.current = false;
      if (alive.current) setBusy(false);
    }
  }
  if (!canReadWorkers) return <State>{t("denied")}</State>;
  const rows = [...(entries.data || [])].sort(
    (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt),
  );
  const days = new Map<string, TimeEntry[]>();
  for (const row of rows) {
    const day = localInput(row.startedAt).slice(0, 10);
    days.set(day, [...(days.get(day) || []), row]);
  }
  if (missingDays) {
    const [y, m] = month.split("-").map(Number);
    for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
      const key = `${month}-${String(d).padStart(2, "0")}`;
      if (!days.has(key)) days.set(key, []);
    }
  }
  return (
    <section
      className="worker-hours"
      aria-label={`${t("workersViewHours")} · ${workerName(worker)}`}
    >
      <header className="hours-worker-header">
        <h2>{workerName(worker)}</h2>
        <span className="hours-worker-status">
          {t(worker.status === "active" ? "active" : "archived")}
        </span>
        {totals.isPending ? (
          <State>{t("loading")}</State>
        ) : totals.isError ? (
          <State error>
            {es
              ? "No se pudo cargar el resumen de pago."
              : "Could not load the payment summary."}
            <Button onClick={() => void totals.refetch()}>{t("retry")}</Button>
          </State>
        ) : (
          <div className="worker-hours-totals">
            {totals.data.advanceAmount != null && (
              <span>
                {t("workersAdvance")}
                <strong>
                  {formatMoney(
                    totals.data.advanceAmount,
                    totals.data.currency,
                    locale,
                  )}
                </strong>
              </span>
            )}
            {totals.data.netPay != null && (
              <span>
                {t("workersNet")}
                <strong>
                  {formatMoney(
                    totals.data.netPay,
                    totals.data.currency,
                    locale,
                  )}
                </strong>
              </span>
            )}
            {canManage && (
              <Button
                variant="ghost"
                disabled={editorBusy || busy}
                onClick={() => startEditor(undefined, true)}
              >
                {es ? "Editar anticipo" : "Edit advance"}
              </Button>
            )}
          </div>
        )}
      </header>
      <div className="hours-period-heading">
        <h3>
          {new Intl.DateTimeFormat(locale, {
            month: "long",
            year: "numeric",
          }).format(new Date(`${month}-01T12:00:00`))}
        </h3>
        {onMonth &&
          [-1, 1].map((delta) => (
            <Button
              key={delta}
              size="icon"
              variant="ghost"
              title={t(delta < 0 ? "workersPrevMonth" : "workersNextMonth")}
              aria-label={t(
                delta < 0 ? "workersPrevMonth" : "workersNextMonth",
              )}
              onClick={() => {
                const [y, m] = month.split("-").map(Number);
                const next = new Date(Date.UTC(y, m - 1 + delta, 1));
                onMonth(next.toISOString().slice(0, 7));
              }}
            >
              {delta < 0 ? (
                <ChevronLeft size={18} />
              ) : (
                <ChevronRight size={18} />
              )}
            </Button>
          ))}
      </div>
      <details className="hours-options">
        <summary>
          <SlidersHorizontal size={18} aria-hidden="true" />
          {es ? "Opciones" : "Options"}
        </summary>
        <div className="hours-actions">
          {canManage && (
            <Button disabled={editorBusy || busy} onClick={() => startEditor()}>
              {es ? "Añadir horas" : "Add hours"}
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={entries.isFetching || totals.isFetching || busy}
            onClick={() => {
              void entries.refetch();
              void totals.refetch();
            }}
          >
            {t("refresh")}
          </Button>
          <label>
            <input
              type="checkbox"
              checked={missingDays}
              onChange={(e) => setMissingDays(e.target.checked)}
            />
            {es ? "Mostrar días sin horas" : "Show days without hours"}
          </label>
          {canExport && (
            <details className="hours-export">
              <summary>{es ? "Informes" : "Reports"}</summary>
              <div>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void exportFile("excel")}
                >
                  Excel
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void exportFile("payroll")}
                >
                  {es ? "Resumen de pago PDF" : "Payroll PDF"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void exportFile("payroll", true)}
                >
                  {es ? "Descargar PDF de pago" : "Download payroll PDF"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void exportFile("calendar")}
                >
                  {es ? "Calendario mensual PDF" : "Monthly calendar PDF"}
                </Button>
              </div>
            </details>
          )}
        </div>
        {canExport && <HoursImport workerId={worker.id} month={month} />}
      </details>
      {error && <p role="alert">{error}</p>}
      {totals.data && (
        <div
          className="hours-summary-chips"
          aria-label={es ? "Resumen del mes" : "Month summary"}
        >
          <span>
            <Clock size={14} aria-hidden="true" />
            {totals.data.totalHours.toLocaleString(locale)} h
          </span>
          {entries.isSuccess && (
            <span>
              <CalendarDays size={14} aria-hidden="true" />
              {rows.length} {es ? "registros" : "entries"}
            </span>
          )}
          <span>
            {es ? "Bruto" : "Gross"}:{" "}
            {formatMoney(totals.data.totalPay, totals.data.currency, locale)}
          </span>
          {totals.data.advanceAmount != null && (
            <span>
              {t("workersAdvance")}:{" "}
              {formatMoney(
                totals.data.advanceAmount,
                totals.data.currency,
                locale,
              )}
            </span>
          )}
          {totals.data.netPay != null && (
            <span>
              {t("workersNet")}:{" "}
              {formatMoney(totals.data.netPay, totals.data.currency, locale)}
            </span>
          )}
          {worker.defaultHourlyRate != null && worker.currency && (
            <span>
              {es ? "Tarifa predeterminada" : "Default rate"}:{" "}
              {formatMoney(worker.defaultHourlyRate, worker.currency, locale)}/h
            </span>
          )}
        </div>
      )}
      <TimeEntryEditor worker={worker} month={month} allowed={canManage} />
      {entries.isPending ? (
        <State>{t("loading")}</State>
      ) : entries.isError ? (
        <State error>
          {t(
            entries.error instanceof ApiError && entries.error.status === 403
              ? "denied"
              : "error",
          )}
          <Button onClick={() => void entries.refetch()}>{t("retry")}</Button>
        </State>
      ) : !days.size ? (
        <div className="hours-empty">
          <Timer size={28} aria-hidden="true" />
          <h3>{t("workersNoHours")}</h3>
          {canManage && (
            <>
              <p>
                {es
                  ? "Registra las primeras horas de este mes para este trabajador."
                  : "Add this worker’s first time entry for the selected month."}
              </p>
              <Button
                disabled={editorBusy || busy}
                onClick={() => startEditor()}
              >
                <Plus size={18} aria-hidden="true" />
                {es ? "Registrar horas" : "Record hours"}
              </Button>
            </>
          )}
        </div>
      ) : (
        <DataTable className="hours-entry-table" data-layout="cards">
          <thead>
            <tr>
              <th>{es ? "Fecha y registro" : "Date and entry"}</th>
              <th>{es ? "Estado y duración" : "Status and duration"}</th>
              <th>{es ? "Horario" : "Time"}</th>
              <th data-column="actions">
                <span className="sr-only">{es ? "Acciones" : "Actions"}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {[...days]
              .sort(([a], [b]) => a.localeCompare(b))
              .flatMap(([day, records]) => {
                const date = new Date(`${day}T12:00:00`);
                const dateLabel = new Intl.DateTimeFormat(locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }).format(date);
                const dateCell = (
                  <div className="hours-entry-date">
                    <span className="hours-date-badge" aria-hidden="true">
                      <small>
                        {new Intl.DateTimeFormat(locale, {
                          month: "short",
                        }).format(date)}
                      </small>
                      <strong>{date.getDate()}</strong>
                    </span>
                    <span>{dateLabel}</span>
                  </div>
                );
                if (!records.length)
                  return [
                    <tr key={day} className="hours-missing-day">
                      <td>{dateCell}</td>
                      <td colSpan={2}>
                        {es ? "Sin horas registradas" : "No hours recorded"}
                      </td>
                      <td data-column="actions">
                        {canManage && (
                          <Button
                            variant="ghost"
                            disabled={editorBusy || busy}
                            onClick={() => startEditor(undefined, false, day)}
                            aria-label={`${es ? "Añadir horas" : "Add hours"}: ${dateLabel}`}
                            title={es ? "Añadir horas" : "Add hours"}
                          >
                            <Plus size={18} />
                          </Button>
                        )}
                      </td>
                    </tr>,
                  ];
                return records.map((entry, i) => (
                  <tr className="hours-record" key={entry.id || `${day}-${i}`}>
                    <td>
                      {dateCell}
                      {entry.notes && (
                        <p className="hours-notes">{entry.notes}</p>
                      )}
                    </td>
                    <td>
                      <div className="hours-entry-badges">
                        <span className="status-badge hours-entry-status">
                          {entry.endedAt ? (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          ) : (
                            <Clock size={13} aria-hidden="true" />
                          )}
                          {entry.endedAt
                            ? es
                              ? "Completado"
                              : "Completed"
                            : es
                              ? "En curso"
                              : "Running"}
                        </span>
                        <span className="status-badge hours-entry-duration">
                          <Clock size={13} aria-hidden="true" />
                          {entry.durationMinutes == null
                            ? "—"
                            : `${Math.floor(entry.durationMinutes / 60)} h${entry.durationMinutes % 60 ? ` ${Math.round(entry.durationMinutes % 60)} min` : ""}`}
                        </span>
                      </div>
                      {!!entry.breakMinutes && (
                        <small className="hours-break">
                          {entry.breakMinutes}{" "}
                          {es ? "min de descanso" : "min break"}
                        </small>
                      )}
                    </td>
                    <td>
                      <time
                        dateTime={entry.startedAt}
                        title={fmt(entry.startedAt)}
                      >
                        {new Intl.DateTimeFormat(locale, {
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(entry.startedAt))}
                      </time>
                      {entry.endedAt && (
                        <>
                          –
                          <time
                            dateTime={entry.endedAt}
                            title={fmt(entry.endedAt)}
                          >
                            {localInput(entry.endedAt).slice(0, 10) !== day && (
                              <>
                                {new Intl.DateTimeFormat(locale, {
                                  month: "short",
                                  day: "numeric",
                                }).format(new Date(entry.endedAt))}{" "}
                              </>
                            )}
                            {new Intl.DateTimeFormat(locale, {
                              hour: "numeric",
                              minute: "2-digit",
                            }).format(new Date(entry.endedAt))}
                          </time>
                        </>
                      )}
                    </td>
                    <td data-column="actions">
                      {canManage && entry.id && (
                        <RowActions
                          name={`${dateLabel} · ${fmt(entry.startedAt)}`}
                        >
                          <Button
                            role="menuitem"
                            variant="ghost"
                            disabled={!!entry.locked || editorBusy || busy}
                            onClick={() => startEditor(entry)}
                          >
                            {es ? "Editar registro" : "Edit entry"}
                          </Button>
                          <hr />
                          <Button
                            role="menuitem"
                            data-destructive
                            variant="ghost"
                            disabled={editorBusy || busy}
                            onClick={() => void remove(entry)}
                          >
                            {es ? "Eliminar registro" : "Delete entry"}
                          </Button>
                        </RowActions>
                      )}
                    </td>
                  </tr>
                ));
              })}
          </tbody>
        </DataTable>
      )}
      {entries.isSuccess && rows.length > 0 && (
        <footer className="hours-records-footer">
          <span>
            <CalendarDays size={18} aria-hidden="true" />
            {rows.length.toLocaleString(locale)} {es ? "registros" : "entries"}
            {totals.data && (
              <>
                {" "}
                ·{" "}
                <strong>
                  {totals.data.totalHours.toLocaleString(locale)}{" "}
                  {es ? "h totales" : "total hours"}
                </strong>
              </>
            )}
          </span>
          {canManage && (
            <Button disabled={editorBusy || busy} onClick={() => startEditor()}>
              <Plus size={18} aria-hidden="true" />
              {es ? "Registrar horas" : "Record hours"}
            </Button>
          )}
        </footer>
      )}
      {preview && (
        <section className="hours-pdf">
          <Button variant="ghost" onClick={() => setPreview(null)}>
            {es ? "Cerrar PDF" : "Close PDF"}
          </Button>
          <HexoraPdfViewer url={preview.url} filename={preview.filename} />
        </section>
      )}
    </section>
  );
}
