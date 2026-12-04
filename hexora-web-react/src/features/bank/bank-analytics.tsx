import { api } from "@/services/api";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseBankImports } from "./contracts";
import { BankAdvanced } from "./bank-advanced";
import { bankRoutes, type BankDestination } from "./navigation";
import { useNavigate } from "react-router-dom";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { DataTable } from "@/components/data-table";
import { toast } from "@/components/toast/toast";
import { X } from "lucide-react";
import {
  AnalyticsNotice,
  AnalyticsSkeleton,
  ChartCard,
  ChartLegend,
  KpiCard,
  KpiGrid,
  SignIndicator,
} from "@/components/analytics/analytics-ui";
import {
  BarChart,
  RankedBars,
  ShareBar,
  type ChartDatum,
  type ChartSeries,
} from "@/components/analytics/charts";
import {
  formatAmount,
  formatCount,
  formatSigned,
  signOf,
} from "@/components/analytics/format";
import {
  fetchBankAnalytics,
  totalPeriods,
  fetchAnalyticsEntries,
  entryStatistics,
  type BankPeriod,
} from "./analytics-data";
import { periodCoverage, periodSlots, type PeriodSlot } from "./analytics-periods";
import {
  AnalyticsFilters,
  validAnalyticsYear,
  type AppliedAnalyticsFilters,
} from "./analytics-filters";
import "./analytics.css";

type Params = { batch: string; year: string; month: string };

export default function BankAnalytics({
  groupId,
  scope,
  reportOverride,
}: {
  groupId: string;
  scope: string;
  reportOverride?: string;
}) {
  const { locale, t } = useLocale();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const tr = (en: string, es: string) => (locale.startsWith("es") ? es : en);
  const filters = useWorkspace((s) => s.bankFilters);
  const update = useWorkspace((s) => s.setBankFilters);
  const batch = filters.analyticsBatch ?? "all",
    year = filters.analyticsYear ?? "",
    month = filters.analyticsMonth ?? "",
    report = reportOverride ?? filters.analyticsReport ?? "overview",
    top = filters.analyticsTop ?? "20";
  const validYear = validAnalyticsYear(year);
  const advanced = report === "status" || report === "comparison";
  const batchesQuery = useQuery({
    queryKey: ["business", scope, "bankImports"],
    enabled: advanced,
    queryFn: async ({ signal }) =>
      parseBankImports(
        await api.request(`/statements?${new URLSearchParams({ groupId })}`, {
          signal,
        }),
        groupId,
      ),
  });
  // Server aggregates for the complete authorized statement set; unchanged contract.
  const query = useQuery({
    enabled: validYear && !advanced,
    queryKey: ["business", scope, "bankAnalytics", batch, year, month],
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      fetchBankAnalytics(groupId, batch, year, month, signal),
    retry: false,
  });
  const derived =
    ["ticket", "linked", "activity"].includes(report) ||
    (report === "volume" && !!month);
  const entries = useQuery({
    queryKey: ["business", scope, "bankAnalyticsEntries", batch, year, month],
    staleTime: 30_000,
    enabled: validYear && derived,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      fetchAnalyticsEntries(groupId, batch, year, month, signal),
    retry: false,
  });
  const stats = useMemo(
    () => entryStatistics(entries.data ?? []),
    [entries.data],
  );

  // While new filters load, the previous result stays on screen (dimmed) and is
  // described by the filters that produced it, never by the pending ones.
  const current: Params = { batch, year, month };
  const settled = useRef<Params>(current);
  useEffect(() => {
    if (query.data && !query.isPlaceholderData)
      settled.current = { batch, year, month };
  });
  const shown = query.isPlaceholderData ? settled.current : current;
  const monthly = !!shown.year;

  const data = query.data;
  const batches = advanced ? batchesQuery.data?.batches : data?.batches;
  const rows =
    (monthly ? data?.summary.months : data?.summary.years)?.filter(
      (r) =>
        (!shown.year || r.year === Number(shown.year)) &&
        (!shown.month || r.month === Number(shown.month)),
    ) ?? [];
  const totals = totalPeriods(rows);
  const allMonths = data?.summary.months ?? [];

  const [selected, setSelected] = useState<string | null>(null);
  const shownKey = `${shown.batch}|${shown.year}|${shown.month}`;
  useEffect(() => setSelected(null), [shownKey, report]);

  const money = (n: number) => formatAmount(n, locale);
  const signed = (n: number) => formatSigned(n, locale);
  const count = (n: number) => formatCount(n, locale);
  const periodLabel = (r: { year: number; month?: number }) =>
    r.month
      ? new Intl.DateTimeFormat(locale, {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(Date.UTC(r.year, r.month - 1, 1)))
      : String(r.year);
  const shortMonth = (m: number) =>
    new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(2026, m - 1, 1)),
    );
  const incomeLabel = tr("Incoming", "Entradas"),
    expenseLabel = tr("Outgoing", "Salidas"),
    netLabel = tr("Net cash flow", "Flujo neto");
  const flows: ChartSeries[] = [
    { id: "incoming", label: incomeLabel },
    { id: "outgoing", label: expenseLabel },
  ];
  const netSeries: ChartSeries[] = [{ id: "net", label: netLabel }];
  const reports = Object.entries(bankRoutes).flatMap(([destination, route]) =>
    "report" in route
      ? [[route.report, t(destination as BankDestination)] as [string, string]]
      : [],
  );
  const title = reports.find(([id]) => id === report)?.[1] ?? reports[0][1];

  const noteFor = (slot: { year: number; month?: number }) => {
    const coverage = periodCoverage(slot, allMonths);
    return coverage.kind === "current"
      ? tr("In progress", "En curso")
      : coverage.kind === "partial"
        ? tr(
            `Movements in ${coverage.months} of 12 months`,
            `Movimientos en ${coverage.months} de 12 meses`,
          )
        : undefined;
  };
  const toData = (
    slots: PeriodSlot[],
    values: (r: BankPeriod) => Record<string, number>,
  ): ChartDatum[] =>
    slots.map((slot) => ({
      key: slot.key,
      label: periodLabel(slot),
      axisLabel: slot.month ? shortMonth(slot.month) : String(slot.year),
      values: slot.row ? values(slot.row) : {},
      missing: !slot.row,
      note: noteFor(slot),
    }));
  const slots = periodSlots(rows, monthly);
  const averaged = report === "averages";
  const per = (r: BankPeriod, v: number) => (averaged ? v / (r.count || 1) : v);
  const flowData = toData(slots, (r) => ({
    incoming: per(r, r.income),
    outgoing: per(r, r.expense),
  }));
  const netData = toData(slots, (r) => ({ net: per(r, r.net) }));
  const flagged = flowData.some((d) => d.note);
  const flagNote = flagged
    ? tr(
        "* Period in progress or with movements in only some months.",
        "* Período en curso o con movimientos solo en algunos meses.",
      )
    : undefined;
  const selectedSlot = slots.find((s) => s.key === selected && s.row);

  // Monthly analysis for the overview when the main charts show years.
  const monthYears = [...new Set(allMonths.map((m) => m.year))].sort((a, b) => b - a);
  const [monthYearChoice, setMonthYear] = useState<number | null>(null);
  const monthYear =
    monthYearChoice !== null && monthYears.includes(monthYearChoice)
      ? monthYearChoice
      : monthYears[0];
  const monthData =
    !monthly && monthYear !== undefined
      ? toData(
          periodSlots(
            allMonths.filter((m) => m.year === monthYear),
            true,
          ),
          (r) => ({ incoming: r.income, outgoing: r.expense }),
        )
      : [];

  const applied: AppliedAnalyticsFilters = { batch, year, month, top };
  const apply = (next: AppliedAnalyticsFilters) =>
    update({
      analyticsBatch: next.batch,
      analyticsYear: next.year,
      analyticsMonth: next.month,
      analyticsTop: next.top,
    });
  const refresh = async () => {
    if (advanced) {
      void batchesQuery.refetch();
      void cache.invalidateQueries({
        queryKey: [
          "business",
          scope,
          report === "status" ? "bankStatus" : "bankComparison",
        ],
      });
      return;
    }
    const results = await Promise.all([
      query.refetch(),
      ...(derived ? [entries.refetch()] : []),
    ]);
    if (results.some((r) => r.isError))
      toast.error(tr("Bank graphs couldn't be updated", "No se pudieron actualizar los gráficos bancarios"), {
        key: `bank-analytics:${scope}`,
        description: tr(
          "The previous figures are not shown so partial totals never look complete.",
          "No se muestran las cifras anteriores para que unos totales parciales no parezcan completos.",
        ),
      });
  };
  const loading = query.isPending || (derived && entries.isPending);
  const refreshing =
    (query.isFetching && !query.isPending) ||
    (derived && entries.isFetching && !entries.isPending);

  const flowLegend = <ChartLegend items={flows.map((s) => ({ label: s.label, series: s.id }))} />;
  const netLegend = (
    <ChartLegend
      items={[
        { label: tr("More incoming", "Más entradas"), series: "", icon: <SignIndicator sign="positive" label="+" /> },
        { label: tr("More outgoing", "Más salidas"), series: "", icon: <SignIndicator sign="negative" label="−" /> },
      ]}
    />
  );
  const flowFormat = (v: number) => money(v);
  const netFormat = (v: number) => signed(v);
  const periodWord = monthly ? tr("month", "mes") : tr("year", "año");
  const flowsCard = (wide = true) => (
    <ChartCard
      wide={wide}
      title={
        averaged
          ? tr(`Average per movement by ${periodWord}`, `Media por movimiento por ${periodWord}`)
          : tr(`Incoming and outgoing by ${periodWord}`, `Entradas y salidas por ${periodWord}`)
      }
      description={flagNote}
      legend={flowLegend}
    >
      <BarChart
        label={tr("Incoming and outgoing by period", "Entradas y salidas por período")}
        series={flows}
        data={flowData}
        format={flowFormat}
        selected={selected}
        onSelect={setSelected}
      />
    </ChartCard>
  );
  const netCard = (wide = false) => (
    <ChartCard
      wide={wide}
      title={tr(`Net cash flow by ${periodWord}`, `Flujo neto por ${periodWord}`)}
      description={tr(
        "Incoming minus outgoing. Not a profit figure.",
        "Entradas menos salidas. No es un resultado de beneficio.",
      )}
      legend={netLegend}
    >
      <BarChart
        label={tr("Net cash flow by period", "Flujo neto por período")}
        series={netSeries}
        data={netData}
        diverging
        format={netFormat}
        selected={selected}
        onSelect={setSelected}
      />
    </ChartCard>
  );
  const shareCard = (
    <ChartCard
      title={tr("Incoming and outgoing share", "Reparto de entradas y salidas")}
      description={tr(
        "Share of total money moved (incoming + outgoing). Not profitability.",
        "Proporción del dinero movido (entradas + salidas). No indica rentabilidad.",
      )}
    >
      {totals.income || totals.expense ? (
        <ShareBar
          label={tr("Incoming and outgoing share", "Reparto de entradas y salidas")}
          parts={[
            { key: "incoming", label: incomeLabel, value: totals.income, series: "incoming", display: money(totals.income) },
            { key: "outgoing", label: expenseLabel, value: totals.expense, series: "outgoing", display: money(totals.expense) },
          ]}
        />
      ) : (
        <p className="analytics-empty">{tr("No money moved in this period.", "No hubo movimientos de dinero en este período.")}</p>
      )}
    </ChartCard>
  );

  return (
    <section
      className="bank-analytics"
      aria-label={tr("Bank graphs", "Gráficos bancarios")}
    >
      <AnalyticsFilters
        report={report}
        reports={reports}
        onReport={(value) => {
          const destination = Object.entries(bankRoutes).find(
            ([, route]) => "report" in route && route.report === value,
          )?.[0];
          update({ analyticsReport: value });
          if (destination) void navigate("/" + destination);
        }}
        applied={applied}
        onApply={apply}
        batches={batches}
        showYear={report !== "status"}
        showMonth={!advanced}
        showTop={report === "merchants"}
        refreshing={query.isFetching || (derived && entries.isFetching)}
        onRefresh={() => void refresh()}
      />
      <header className="analytics-heading">
        <h2>{title}</h2>
        <p>{tr("Imported statements · calendar periods (UTC)", "Extractos importados · períodos naturales (UTC)")}</p>
      </header>
      {!advanced && (
        <AnalyticsNotice>
          {tr(
            "Imported statements don't specify a currency, so amounts are shown in the statement's units without a symbol. If your statements use different currencies, select one statement so totals don't mix them.",
            "Los extractos importados no indican la moneda, así que los importes se muestran en sus unidades, sin símbolo. Si tus extractos usan monedas distintas, selecciona un extracto para no mezclarlas en los totales.",
          )}
        </AnalyticsNotice>
      )}
      {advanced ? (
        <BankAdvanced
          groupId={groupId}
          scope={scope}
          batch={batch}
          year={year}
          report={report as "status" | "comparison"}
        />
      ) : !validYear ? (
        <State error>
          {tr(
            "Enter a year from 1900 to 9999.",
            "Introduce un año entre 1900 y 9999.",
          )}
        </State>
      ) : loading ? (
        <AnalyticsSkeleton charts={report === "overview" ? 3 : 1} />
      ) : query.isError || (derived && entries.isError) ? (
        <State error>
          {t("error")}
          <Button onClick={() => void refresh()}>{t("retry")}</Button>
        </State>
      ) : !rows.length ? (
        <State>{t("bankEmpty")}</State>
      ) : (
        <div
          className="analytics-content"
          data-refreshing={refreshing || undefined}
          aria-busy={refreshing || undefined}
        >
          <KpiGrid
            className="bank-graph-metrics"
            label={tr("Summary for the applied filters", "Resumen de los filtros aplicados")}
          >
            <KpiCard
              primary
              label={netLabel}
              value={signed(totals.net)}
              detail={<SignIndicator sign={signOf(totals.net)} />}
            />
            <KpiCard label={incomeLabel} series="incoming" value={money(totals.income)} />
            <KpiCard label={expenseLabel} series="outgoing" value={money(totals.expense)} />
            <KpiCard label={t("bankTransactions")} value={count(totals.count)} />
          </KpiGrid>
          {selectedSlot?.row && (
            <div className="analytics-selection" role="status">
              <span className="analytics-selection-label">
                {tr("Selected period", "Período seleccionado")}:{" "}
                <strong>{periodLabel(selectedSlot)}</strong>
              </span>
              <span>
                {incomeLabel} <strong>{money(selectedSlot.row.income)}</strong>
              </span>
              <span>
                {expenseLabel} <strong>{money(selectedSlot.row.expense)}</strong>
              </span>
              <span>
                {netLabel} <strong>{signed(selectedSlot.row.net)}</strong>
              </span>
              {!shown.year && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    apply({ ...applied, year: String(selectedSlot.year), month: "" })
                  }
                >
                  {tr(`View months of ${selectedSlot.year}`, `Ver meses de ${selectedSlot.year}`)}
                </Button>
              )}
              {shown.year && !shown.month && selectedSlot.month && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    apply({ ...applied, month: String(selectedSlot.month) })
                  }
                >
                  {tr("Show only this month", "Ver solo este mes")}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={tr("Clear selection", "Quitar selección")}
                title={tr("Clear selection", "Quitar selección")}
                onClick={() => setSelected(null)}
              >
                <X size={16} />
              </Button>
            </div>
          )}
          <div className="analytics-grid">
            {report === "overview" && (
              <>
                {flowsCard()}
                {netCard()}
                {shareCard}
                {monthData.length > 0 && (
                  <ChartCard
                    wide
                    title={tr(`Monthly analysis · ${monthYear}`, `Análisis mensual · ${monthYear}`)}
                    description={tr(
                      "Months without movements are shown as gaps, not as zero.",
                      "Los meses sin movimientos se muestran como huecos, no como cero.",
                    )}
                    legend={flowLegend}
                    aside={
                      monthYears.length > 1 ? (
                        <select
                          className="analytics-period-select"
                          aria-label={tr("Year shown", "Año mostrado")}
                          value={monthYear}
                          onChange={(e) => setMonthYear(Number(e.target.value))}
                        >
                          {monthYears.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      ) : undefined
                    }
                  >
                    <BarChart
                      label={tr("Monthly incoming and outgoing", "Entradas y salidas mensuales")}
                      series={flows}
                      data={monthData}
                      format={flowFormat}
                    />
                  </ChartCard>
                )}
              </>
            )}
            {report === "trends" && (
              <>
                {flowsCard()}
                {netCard(true)}
              </>
            )}
            {report === "averages" && (
              <>
                {flowsCard()}
                {netCard(true)}
                <p className="analytics-footnote">
                  {tr(
                    "Each amount is divided by all transactions in that period, including zero-value movements.",
                    "Cada importe se divide entre todos los movimientos del período, incluidos los de valor cero.",
                  )}
                </p>
              </>
            )}
            {report === "split" && shareCard}
            {report === "volume" && !month && (
              <ChartCard
                wide
                title={tr(`Transactions by ${periodWord}`, `Movimientos por ${periodWord}`)}
                description={flagNote}
              >
                <BarChart
                  label={tr("Transactions by period", "Movimientos por período")}
                  series={[{ id: "neutral", label: t("bankTransactions") }]}
                  data={toData(slots, (r) => ({ neutral: r.count }))}
                  format={(v) => count(v)}
                />
              </ChartCard>
            )}
            {report === "merchants" && (
              <>
                <AnalyticsNotice>
                  {tr(
                    "Combined ranking uses up to 100 merchants per statement, so merchants outside those lists are excluded.",
                    "La clasificación combina hasta 100 comercios por extracto; no incluye los que quedan fuera de esas listas.",
                  )}
                </AnalyticsNotice>
                {(["income", "expense"] as const).map((kind) => (
                  <ChartCard
                    key={kind}
                    title={kind === "income" ? incomeLabel : expenseLabel}
                  >
                    {data!.summary.topMerchants[kind].length ? (
                      <RankedBars
                        label={kind === "income" ? incomeLabel : expenseLabel}
                        series={kind === "income" ? "incoming" : "outgoing"}
                        rows={data!.summary.topMerchants[kind]
                          .slice(0, Number(top))
                          .map((m, i) => ({
                            key: `${m.merchant}-${i}`,
                            label: m.merchant || tr("Unknown", "Desconocido"),
                            value: m.total,
                            display: money(m.total),
                          }))}
                      />
                    ) : (
                      <p className="analytics-empty">{t("bankEmpty")}</p>
                    )}
                  </ChartCard>
                ))}
              </>
            )}
            {report === "ticket" && (
              <ChartCard
                wide
                title={tr("Average and largest movement", "Importe medio y mayor importe")}
                legend={flowLegend}
              >
                <BarChart
                  label={tr("Average and largest movement", "Importe medio y mayor importe")}
                  series={flows}
                  data={[
                    {
                      key: "average",
                      label: tr("Average ticket", "Importe medio"),
                      values: { incoming: stats.averageIncome, outgoing: stats.averageExpense },
                    },
                    {
                      key: "largest",
                      label: tr("Largest ticket", "Mayor importe"),
                      values: { incoming: stats.largestIncome, outgoing: stats.largestExpense },
                    },
                  ]}
                  format={flowFormat}
                />
              </ChartCard>
            )}
            {report === "linked" && (
              <ChartCard
                title={tr("Linked movements", "Movimientos vinculados")}
                description={tr(
                  "Movements linked to a contact or document.",
                  "Movimientos vinculados a un contacto o documento.",
                )}
              >
                <ShareBar
                  label={tr("Linked movements", "Movimientos vinculados")}
                  parts={[
                    { key: "linked", label: tr("Linked", "Vinculados"), value: stats.linked, series: "linked", display: count(stats.linked) },
                    { key: "unlinked", label: tr("Unlinked", "Sin vincular"), value: stats.unlinked, series: "unlinked", display: count(stats.unlinked) },
                  ]}
                />
              </ChartCard>
            )}
            {(report === "activity" || (report === "volume" && !!month)) && (
              <ChartCard
                wide
                title={tr("Daily activity", "Actividad diaria")}
                description={tr(
                  "UTC dates · latest 84 days with activity. Days without movements are not shown.",
                  "Fechas UTC · últimos 84 días con actividad. No se muestran los días sin movimientos.",
                )}
              >
                {stats.days.length ? (
                  <BarChart
                    label={tr("Transactions per day", "Movimientos por día")}
                    series={[{ id: "neutral", label: t("bankTransactions") }]}
                    data={stats.days.slice(-84).map((d) => {
                      const date = new Date(`${d.date}T00:00:00Z`);
                      return {
                        key: d.date,
                        label: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(date),
                        axisLabel: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(date),
                        values: { neutral: d.count },
                      };
                    })}
                    format={(v) => count(v)}
                  />
                ) : (
                  <p className="analytics-empty">{t("bankEmpty")}</p>
                )}
              </ChartCard>
            )}
          </div>
          <details className="bank-graph-data">
            <summary>{tr("View period data", "Ver datos por período")}</summary>
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {[
                      tr("Period", "Período"),
                      incomeLabel,
                      expenseLabel,
                      netLabel,
                      t("bankTransactions"),
                    ].map((label, i) => (
                      <th key={label} data-numeric={i > 0 || undefined}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.year}-${r.month}`}>
                      <td>
                        {periodLabel(r)}
                        {noteFor(r) && <span className="analytics-muted"> · {noteFor(r)}</span>}
                      </td>
                      <td data-numeric>{money(r.income)}</td>
                      <td data-numeric>{money(r.expense)}</td>
                      <td data-numeric>{signed(r.net)}</td>
                      <td data-numeric>{count(r.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
