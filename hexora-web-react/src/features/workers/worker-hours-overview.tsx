import { useQueries } from "@tanstack/react-query";
import { useId, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { entityId } from "@/services/contracts";
import { api } from "@/services/api";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data-table";
import { formatMoney } from "@/features/invoices/summary";
import { parseWorkerTotals, workerMonthRange, type Worker } from "./contracts";
import { WorkerHours } from "./worker-hours";

export function WorkerHoursOverview({
  worker,
  month,
  onMonth,
  onBack,
  canManage,
  canExport,
}: {
  worker: Worker;
  month: string;
  onMonth: (month: string) => void;
  onBack: () => void;
  canManage: boolean;
  canExport: boolean;
}) {
  const { business, canReadWorkers } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const [showMonths, setShowMonths] = useState(false);
  const monthListId = useId();
  const es = locale === "es";
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const year = Number(month.slice(0, 4));
  const months = Array.from(
    { length: 12 },
    (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`,
  );
  const totals = useQueries({
    queries: months.map((value) => ({
      queryKey: ["business", scope, "worker-hours", worker.id, value, "totals"],
      enabled: canReadWorkers,
      staleTime: 30_000,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const params = new URLSearchParams({
          workerId: worker.id,
          month: value,
          ...workerMonthRange(value),
        });
        return parseWorkerTotals(
          await api.request(
            `/groups/${encodeURIComponent(groupId)}/time-tracking/totals?${params}`,
            { signal },
          ),
          worker.id,
        );
      },
    })),
  });
  const label = (value: string) =>
    new Intl.DateTimeFormat(locale, { month: "long" }).format(
      new Date(`${value}-01T12:00:00`),
    );
  const selectMonth = (value: string) => {
    onMonth(value);
    setShowMonths(false);
  };
  const changeYear = (delta: number) =>
    onMonth(`${year + delta}-${month.slice(5)}`);
  return (
    <section
      className="worker-hours-overview"
      aria-label={t("workersViewHours")}
    >
      <aside
        className="hours-months"
        aria-label={es ? "Resumen anual" : "Year overview"}
      >
        <div className="hours-year-toolbar">
          <Button
            size="icon"
            variant="ghost"
            onClick={onBack}
            aria-label={es ? "Volver a trabajadores" : "Back to workers"}
            title={es ? "Volver a trabajadores" : "Back to workers"}
          >
            <ArrowLeft size={18} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            disabled={year <= 1900}
            onClick={() => changeYear(-1)}
            aria-label={es ? "Año anterior" : "Previous year"}
            title={es ? "Año anterior" : "Previous year"}
          >
            <ChevronLeft size={18} />
          </Button>
          <strong aria-live="polite">{year}</strong>
          <Button
            size="icon"
            variant="ghost"
            disabled={year >= 9998}
            onClick={() => changeYear(1)}
            aria-label={es ? "Año siguiente" : "Next year"}
            title={es ? "Año siguiente" : "Next year"}
          >
            <ChevronRight size={18} />
          </Button>
        </div>
        <label className="hours-mobile-month">
          {t("workersMonth")}
          <select aria-label={t("workersMonth")} value={month} onChange={(e) => onMonth(e.target.value)}>
            {months.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        </label>
        <Button
          className="hours-month-list-toggle"
          variant="secondary"
          aria-expanded={showMonths}
          aria-controls={monthListId}
          onClick={() => setShowMonths((value) => !value)}
        >
          <CalendarDays size={16} aria-hidden="true" />
          {es ? "Ver resumen de los 12 meses" : "View all 12 months"}
        </Button>
        <div
          id={monthListId}
          className="hours-month-list"
          data-expanded={showMonths}
        >
          <DataTable className="hours-month-table">
            <thead>
              <tr>
                <th>{t("workersMonth")}</th>
                <th data-numeric>{t("workersHours")}</th>
                <th data-numeric>{es ? "Importe" : "Amount"}</th>
              </tr>
            </thead>
            <tbody>
              {months.map((value, i) => (
                <tr key={value} data-selected={value === month || undefined} onClick={() => selectMonth(value)}>
                  <td>
                    <button
                      className="hours-month-button"
                      aria-current={value === month ? "date" : undefined}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        selectMonth(value);
                      }}
                    >
                      <CalendarDays size={16} aria-hidden="true" />
                      <span>{label(value)}</span>
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </td>
                  <td data-numeric>
                    {totals[i].data
                      ? `${totals[i].data.totalHours.toLocaleString(locale)}h`
                      : "—"}
                  </td>
                  <td data-numeric>
                    {totals[i].data
                      ? formatMoney(
                          totals[i].data.totalPay,
                          totals[i].data.currency,
                          locale,
                        )
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </div>
        {totals.some((q) => q.isPending) && <p role="status">{t("loading")}</p>}
        {totals.some((q) => q.isError) && (
          <p className="hours-month-error" role="status">
            {es
              ? "Algunos totales no están disponibles."
              : "Some month totals are unavailable."}{" "}
            <Button
              variant="ghost"
              onClick={() =>
                totals.filter((q) => q.isError).forEach((q) => void q.refetch())
              }
            >
              {t("retry")}
            </Button>
          </p>
        )}
      </aside>
      <WorkerHours
        key={`${worker.id}:${month}`}
        worker={worker}
        month={month}
        canManage={canManage}
        canExport={canExport}
        onMonth={onMonth}
      />
    </section>
  );
}
