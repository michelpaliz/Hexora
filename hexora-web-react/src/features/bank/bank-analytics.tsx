import { api } from "@/services/api";
import { useMemo } from "react";
import { parseBankImports } from "./contracts";
import { BankAdvanced } from "./bank-advanced";
import { bankRoutes, type BankDestination } from "./navigation";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { Toolbar, State } from "@/components/surfaces";
import { DataTable } from "@/components/data-table";
import {
  fetchBankAnalytics,
  totalPeriods,
  fetchAnalyticsEntries,
  entryStatistics,
} from "./analytics-data";
import "./analytics.css";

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
  const cache=useQueryClient();
  const tr = (en: string, es: string) => (locale.startsWith("es") ? es : en);
  const filters = useWorkspace((s) => s.bankFilters);
  const update = useWorkspace((s) => s.setBankFilters);
  const batch = filters.analyticsBatch ?? "all",
    year = filters.analyticsYear ?? "",
    month = filters.analyticsMonth ?? "",
    report = reportOverride ?? filters.analyticsReport ?? "overview",
    top = filters.analyticsTop ?? "20";
  const validYear = !year || (/^\d{4}$/.test(year) && Number(year) >= 1900);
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
  const query = useQuery({
    enabled: validYear && !advanced,
    queryKey: ["business", scope, "bankAnalytics", batch, year, month],
    staleTime: 30_000,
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
    queryFn: ({ signal }) =>
      fetchAnalyticsEntries(groupId, batch, year, month, signal),
    retry: false,
  });
  const stats = useMemo(() => entryStatistics(entries.data ?? []), [entries.data]);
  const data = query.data;
  const batches = advanced ? batchesQuery.data?.batches : data?.batches;
  const rows =
    (year ? data?.summary.months : data?.summary.years)?.filter(
      (r) =>
        (!year || r.year === Number(year)) &&
        (!month || r.month === Number(month)),
    ) ?? [];
  const totals = totalPeriods(rows);
  const money = (n: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  const periodLabel = (r: { year: number; month?: number }) =>
    r.month
      ? new Intl.DateTimeFormat(locale, {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(Date.UTC(r.year, r.month - 1, 1)))
      : String(r.year);
  const income = t("bankIncome"),
    expense = t("bankExpenses"),
    net = tr("Net", "Neto");
  const reports = Object.entries(bankRoutes).flatMap(([destination, route]) =>
    "report" in route
      ? [[route.report, t(destination as BankDestination)]]
      : [],
  );
  const title = reports.find(([id]) => id === report)?.[1] ?? reports[0][1];
  const renderBars = (
    items: {
      label: string;
      values: { label: string; value: number; kind: string }[];
    }[],
    counts = false,
  ) => {
    const max = Math.max(
      1,
      ...items.flatMap((r) => r.values.map((v) => Math.abs(v.value))),
    );
    return (
      <div className="bank-graph" role="group" aria-label={title}>
        {items.map((r, i) => (
          <div className="bank-graph-row" key={`${r.label}-${i}`}>
            <strong>{r.label}</strong>
            <div>
              {r.values.map((v) => (
                <div className="bank-graph-value" key={v.kind}>
                  <span>
                    {v.label}:{" "}
                    <b>
                      {counts ? v.value.toLocaleString(locale) : money(v.value)}
                    </b>
                  </span>
                  <div className="bank-graph-track" aria-hidden="true">
                    <i
                      data-series={v.kind}
                      style={{ width: `${(Math.abs(v.value) / max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  };
  return (
    <section
      className="bank-analytics"
      aria-label={tr("Bank graphs", "Gráficos bancarios")}
    >
      <Toolbar>
        <label>
          {tr("Report", "Informe")}
          <select
            aria-label={tr("Report", "Informe")}
            value={report}
            onChange={(e) => {
              const destination = Object.entries(bankRoutes).find(
                ([, route]) =>
                  "report" in route && route.report === e.target.value,
              )?.[0];
              if (destination) {
                update({ analyticsReport: e.target.value });
                void navigate("/" + destination);
              } else update({ analyticsReport: e.target.value });
            }}
          >
            {reports.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Statement", "Extracto")}
          <select
            aria-label={tr("Statement", "Extracto")}
            value={batch}
            onChange={(e) => update({ analyticsBatch: e.target.value })}
          >
            <option value="all">{t("all")}</option>
            {batch !== "all" && !batches?.some((b) => b._id === batch) && (
              <option value={batch}>{batch}</option>
            )}
            {batches?.map((b) => (
              <option key={b._id} value={b._id}>
                {b.originalName || b.filename || b._id}
              </option>
            ))}
          </select>
        </label>
        <label hidden={report === "status"}>
          {tr("Year", "Año")}
          <input
            type="number"
            min="1900"
            max="9999"
            placeholder={t("all")}
            value={year}
            onChange={(e) =>
              update({ analyticsYear: e.target.value, analyticsMonth: "" })
            }
          />
        </label>
        <label hidden={advanced}>
          {tr("Month", "Mes")}
          <select
            aria-label={tr("Month", "Mes")}
            disabled={!year}
            value={month}
            onChange={(e) => update({ analyticsMonth: e.target.value })}
          >
            <option value="">{t("all")}</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {new Intl.DateTimeFormat(locale, {
                  month: "long",
                  timeZone: "UTC",
                }).format(new Date(Date.UTC(2026, i, 1)))}
              </option>
            ))}
          </select>
        </label>
        {report === "merchants" && (
          <label>
            {tr("Top results", "Resultados principales")}
            <select
              aria-label={tr("Top results", "Resultados principales")}
              value={top}
              onChange={(e) => update({ analyticsTop: e.target.value })}
            >
              {[5, 10, 20, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        <Button
          variant="secondary"
          disabled={query.isFetching}
          onClick={() => {
            if (advanced) { void batchesQuery.refetch(); void cache.invalidateQueries({queryKey:["business",scope, report === "status" ? "bankStatus" : "bankComparison"]}); }
            else void query.refetch();
            if (derived) void entries.refetch();
          }}
        >
          {t("refresh")}
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            update({
              analyticsBatch: "all",
              analyticsYear: "",
              analyticsMonth: "",
              analyticsTop: "20",
            })
          }
        >
          {t("clear")}
        </Button>
      </Toolbar>
      <h2>{title}</h2>
      <p className="bank-help">
        {tr(
          "Imported statements · calendar periods. Amounts use the statement's units; currency is unspecified.",
          "Extractos importados · períodos naturales. Los importes usan las unidades del extracto; la moneda no está especificada.",
        )}
      </p>
      {["status", "comparison"].includes(report) ? (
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
      ) : query.isPending || (derived && entries.isPending) ? (
        <State>{t("loading")}</State>
      ) : query.isError || (derived && entries.isError) ? (
        <State error>
          {t("error")}
          <Button
            onClick={() => {
              if (advanced) { void batchesQuery.refetch(); void cache.invalidateQueries({queryKey:["business",scope, report === "status" ? "bankStatus" : "bankComparison"]}); }
              else void query.refetch();
              if (derived) void entries.refetch();
            }}
          >
            {t("retry")}
          </Button>
        </State>
      ) : !rows.length ? (
        <State>{t("bankEmpty")}</State>
      ) : (
        <>
          <dl className="bank-graph-metrics">
            {[
              [income, money(totals.income)],
              [expense, money(totals.expense)],
              [net, money(totals.net)],
              [t("bankTransactions"), totals.count.toLocaleString(locale)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {(report === "overview" ||
            report === "trends" ||
            report === "averages") &&
            renderBars(
              rows.map((r) => ({
                label: periodLabel(r),
                values: [
                  { label: income, value: r.income, kind: "income" },
                  { label: expense, value: r.expense, kind: "expense" },
                  { label: net, value: r.net, kind: "net" },
                ].map((v) => ({
                  ...v,
                  value:
                    report === "averages" ? v.value / (r.count || 1) : v.value,
                })),
              })),
            )}
          {report === "averages" && (
            <p>
              {tr(
                "Each amount is divided by all transactions in that period, including zero-value movements.",
                "Cada importe se divide entre todos los movimientos del período, incluidos los de valor cero.",
              )}
            </p>
          )}
          {(report === "overview" || report === "split") && (
            <div className="bank-graph-split">
              <h3>
                {tr(
                  "Income / expense split",
                  "Distribución de ingresos y gastos",
                )}
              </h3>
              {renderBars([
                {
                  label: tr("Total movement", "Movimiento total"),
                  values: [
                    { label: income, value: totals.income, kind: "income" },
                    { label: expense, value: totals.expense, kind: "expense" },
                  ],
                },
              ])}
            </div>
          )}
          {report === "volume" &&
            !month &&
            renderBars(
              rows.map((r) => ({
                label: periodLabel(r),
                values: [
                  { label: t("bankTransactions"), value: r.count, kind: "net" },
                ],
              })),
              true,
            )}
          {report === "merchants" && (
            <>
              <p className="bank-help">
                {tr(
                  "Combined ranking uses up to 100 merchants per statement, so merchants outside those lists are excluded.",
                  "La clasificación combina hasta 100 comercios por extracto; no incluye los que quedan fuera de esas listas.",
                )}
              </p>
              {(["income", "expense"] as const).map((kind) => (
                <section key={kind}>
                  <h3>{kind === "income" ? income : expense}</h3>
                  {data!.summary.topMerchants[kind].length ? (
                    renderBars(
                      data!.summary.topMerchants[kind]
                        .slice(0, Number(top))
                        .map((m) => ({
                          label: m.merchant || tr("Unknown", "Desconocido"),
                          values: [
                            {
                              label: kind === "income" ? income : expense,
                              value: m.total,
                              kind,
                            },
                          ],
                        })),
                    )
                  ) : (
                    <State>{t("bankEmpty")}</State>
                  )}
                </section>
              ))}
            </>
          )}
          {report === "ticket" &&
            renderBars([
              {
                label: tr("Average ticket", "Importe medio"),
                values: [
                  { label: income, value: stats.averageIncome, kind: "income" },
                  {
                    label: expense,
                    value: stats.averageExpense,
                    kind: "expense",
                  },
                ],
              },
              {
                label: tr("Largest ticket", "Mayor importe"),
                values: [
                  { label: income, value: stats.largestIncome, kind: "income" },
                  {
                    label: expense,
                    value: stats.largestExpense,
                    kind: "expense",
                  },
                ],
              },
            ])}
          {report === "linked" && (
            <>
              <p>
                {tr(
                  "Movements linked to a contact or document.",
                  "Movimientos vinculados a un contacto o documento.",
                )}
              </p>
              {renderBars(
                [
                  {
                    label: t("bankTransactions"),
                    values: [
                      {
                        label: tr("Linked", "Vinculados"),
                        value: stats.linked,
                        kind: "income",
                      },
                      {
                        label: tr("Unlinked", "Sin vincular"),
                        value: stats.unlinked,
                        kind: "expense",
                      },
                    ],
                  },
                ],
                true,
              )}
            </>
          )}
          {(report === "activity" || (report === "volume" && !!month)) && (
            <>
              <p>
                {tr(
                  "Daily activity · UTC dates · latest 84 days with activity shown.",
                  "Actividad diaria · fechas UTC · se muestran los últimos 84 días con actividad.",
                )}
              </p>
              {stats.days.length ? (
                renderBars(
                  stats.days.slice(-84).map((d) => ({
                    label: d.date,
                    values: [
                      {
                        label: t("bankTransactions"),
                        value: d.count,
                        kind: "net",
                      },
                    ],
                  })),
                  true,
                )
              ) : (
                <State>{t("bankEmpty")}</State>
              )}
            </>
          )}
          <details className="bank-graph-data">
            <summary>{tr("View period data", "Ver datos por período")}</summary>
            <div className="table-scroll">
              <DataTable>
                <thead>
                  <tr>
                    {[
                      tr("Period", "Período"),
                      income,
                      expense,
                      net,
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
                      <td>{periodLabel(r)}</td>
                      <td data-numeric>{money(r.income)}</td>
                      <td data-numeric>{money(r.expense)}</td>
                      <td data-numeric>{money(r.net)}</td>
                      <td data-numeric>{r.count}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
