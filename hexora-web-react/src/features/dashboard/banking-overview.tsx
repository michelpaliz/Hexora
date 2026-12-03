import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Scale,
  TextSearch,
} from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { Help } from "@/components/ui/tooltip";
import {
  volume,
  type Bucket,
  type Granularity,
  type Totals,
} from "./bank-dashboard-data";
import { BankEvolutionChart, type ChartMetric } from "./bank-evolution-chart";
import "./banking-overview.css";

/** Presentation only: period, queries and assistant context belong to HomeBanking. */
export function BankingOverview({
  totals,
  totalsReady,
  buckets,
  yearRows,
  chartStatus,
  granularity,
  granularities,
  onGranularity,
  onRetry,
  onInspectYear,
}: {
  totals: Totals;
  totalsReady: boolean;
  buckets: Bucket[];
  yearRows: Bucket[];
  chartStatus: "ready" | "loading" | "error";
  granularity: Granularity;
  granularities: { value: Granularity; disabled?: boolean }[];
  onGranularity: (value: Granularity) => void;
  onRetry: () => void;
  onInspectYear?: (year: number) => void;
}) {
  const { locale } = useLocale();
  const tr = (en: string, es: string) => (locale.startsWith("es") ? es : en);
  const [metric, setMetric] = useState<ChartMetric>("flows");
  const money = (value: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(
      value,
    );
  const axisMoney = (value: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  const count = (value: number) => new Intl.NumberFormat(locale).format(value);
  const percent = (value: number) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(value);
  const labels = {
    income: tr("Income", "Ingresos"),
    expense: tr("Expenses", "Gastos"),
    net: tr("Net movement", "Movimiento neto"),
    count: tr("Transactions", "Movimientos"),
  };
  const quarter = tr("Q", "T");
  const bucketLabel = (b: Bucket, short = false) =>
    b.month
      ? new Intl.DateTimeFormat(locale, {
          month: "short",
          ...(short ? {} : { year: "numeric" }),
          timeZone: "UTC",
        }).format(new Date(Date.UTC(b.year, b.month - 1, 1)))
      : b.quarter
        ? short
          ? `${quarter}${b.quarter} '${String(b.year).slice(2)}`
          : `${quarter}${b.quarter} ${b.year}`
        : String(b.year);
  const turnover = volume(totals);
  const incomeShare = turnover > 0 ? totals.income / turnover : 0;
  const value = (text: string) => (totalsReady ? text : "—");
  const metrics = [
    { key: "income", Icon: ArrowDownLeft, text: money(totals.income) },
    { key: "expense", Icon: ArrowUpRight, text: money(totals.expense) },
    { key: "net", Icon: Scale, text: money(totals.net) },
    { key: "count", Icon: ArrowLeftRight, text: count(totals.count) },
  ] as const;
  const granularityLabel: Record<Granularity, string> = {
    year: tr("Annual", "Anual"),
    quarter: tr("Quarterly", "Trimestral"),
    month: tr("Monthly", "Mensual"),
  };
  const metricLabel: Record<ChartMetric, string> = {
    flows: tr("Income & expenses", "Ingresos y gastos"),
    net: labels.net,
    count: labels.count,
  };
  return (
    <div className="bank-overview" aria-busy={!totalsReady || undefined}>
      <div className="bank-overview-metrics">
        {metrics.map(({ key, Icon, text }) => (
          <div
            className="bank-overview-metric"
            data-tone={key === "net" && totals.net < 0 ? "negative" : key}
            key={key}
          >
            <span>
              <Icon size={15} aria-hidden="true" />
              {labels[key]}
            </span>
            <strong>{value(text)}</strong>
          </div>
        ))}
      </div>
      <div className="bank-overview-grid">
        <section
          className="bank-overview-trends"
          aria-label={tr("Financial evolution", "Evolución financiera")}
        >
          <header>
            <h3>{tr("Financial evolution", "Evolución financiera")}</h3>
            <div className="bank-overview-controls">
              <div
                className="bank-segmented"
                role="group"
                aria-label={tr("Grouping", "Agrupación")}
              >
                {granularities.map((g) => (
                  <button
                    type="button"
                    key={g.value}
                    aria-pressed={granularity === g.value}
                    disabled={g.disabled}
                    title={
                      g.disabled
                        ? tr(
                            "Choose a year or range to see this detail",
                            "Elige un año o rango para ver este detalle",
                          )
                        : undefined
                    }
                    onClick={() => onGranularity(g.value)}
                  >
                    {granularityLabel[g.value]}
                  </button>
                ))}
              </div>
              <select
                aria-label={tr("Chart measure", "Medida del gráfico")}
                value={metric}
                onChange={(e) => setMetric(e.target.value as ChartMetric)}
              >
                {(["flows", "net", "count"] as const).map((m) => (
                  <option key={m} value={m}>
                    {metricLabel[m]}
                  </option>
                ))}
              </select>
            </div>
          </header>
          {metric === "flows" ? (
            <div className="bank-overview-legend">
              <span data-series="income">{labels.income}</span>
              <span data-series="expense">{labels.expense}</span>
            </div>
          ) : metric === "net" ? (
            <p className="bank-overview-note">
              {tr(
                "Income minus expenses of imported movements; not accounting profit.",
                "Ingresos menos gastos de los movimientos importados; no es beneficio contable.",
              )}
            </p>
          ) : null}
          {chartStatus === "loading" ? (
            <State>
              {tr("Loading period detail…", "Cargando el detalle del periodo…")}
            </State>
          ) : chartStatus === "error" ? (
            <State error>
              {tr(
                "The period detail could not be loaded. Partial totals are not shown.",
                "No se pudo cargar el detalle del periodo. No se muestran totales parciales.",
              )}
              <Button onClick={onRetry}>{tr("Retry", "Reintentar")}</Button>
            </State>
          ) : !buckets.length ? (
            <p className="bank-overview-note">
              {tr(
                "No imported movements in this period.",
                "No hay movimientos importados en este periodo.",
              )}
            </p>
          ) : (
            <>
              <BankEvolutionChart
                buckets={buckets}
                metric={metric}
                label={`${tr("Financial evolution", "Evolución financiera")}: ${metricLabel[metric]}, ${granularityLabel[granularity]}`}
                formatValue={money}
                formatCount={count}
                formatAxis={metric === "count" ? count : axisMoney}
                bucketLabel={bucketLabel}
                seriesLabels={labels}
                text={{
                  missing: tr(
                    "No imported movements — not counted as zero",
                    "Sin movimientos importados — no se cuenta como cero",
                  ),
                  partial: tr(
                    "Incomplete period (in progress or partly selected)",
                    "Periodo incompleto (en curso o seleccionado en parte)",
                  ),
                }}
              />
              {buckets.some((b) => b.partial || b.missing) && (
                <p className="bank-overview-note">
                  {tr(
                    "* Incomplete period. Dashed columns have no imported movements.",
                    "* Periodo incompleto. Las columnas discontinuas no tienen movimientos importados.",
                  )}
                </p>
              )}
              <details className="bank-overview-data">
                <summary>{tr("Chart data", "Datos del gráfico")}</summary>
                <PeriodTable
                  rows={buckets}
                  label={(b) => bucketLabel(b)}
                  money={money}
                  count={count}
                  labels={labels}
                  tr={tr}
                />
              </details>
            </>
          )}
        </section>
        <div className="bank-overview-details">
          <section
            className="bank-overview-split"
            aria-label={tr(
              "Income / expense split",
              "Distribución de ingresos y gastos",
            )}
          >
            <h3>
              {tr("Income / expense split", "Distribución de ingresos y gastos")}
            </h3>
            <p className="bank-overview-note">
              {tr(
                "Share of total movement volume (income + expenses)",
                "Proporción del volumen total de movimientos (ingresos + gastos)",
              )}
            </p>
            <div className="bank-overview-distribution" aria-hidden="true">
              <span style={{ width: `${incomeShare * 100}%` }} />
              <span
                style={{
                  width: `${turnover > 0 ? (1 - incomeShare) * 100 : 0}%`,
                }}
              />
            </div>
            <dl>
              {(
                [
                  ["income", totals.income, incomeShare],
                  [
                    "expense",
                    totals.expense,
                    turnover > 0 ? 1 - incomeShare : 0,
                  ],
                ] as const
              ).map(([kind, amount, ratio]) => (
                <div key={kind} data-series={kind}>
                  <dt>{labels[kind]}</dt>
                  <dd className="bank-overview-percent">
                    {value(percent(ratio))}
                  </dd>
                  <dd>{value(money(amount))}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section
            className="bank-overview-volume"
            aria-label={tr("Annual summary", "Resumen anual")}
          >
            <h3>{tr("Annual summary", "Resumen anual")}</h3>
            <p className="bank-overview-note">
              {tr(
                "Volume = income + expenses; not the account balance.",
                "Volumen = ingresos + gastos; no es el saldo de la cuenta.",
              )}
            </p>
            {yearRows.length > 0 && (
              <PeriodTable
                rows={yearRows}
                label={(b) => String(b.year)}
                money={money}
                count={count}
                labels={labels}
                tr={tr}
                annual
                onInspectYear={onInspectYear}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function PeriodTable({
  rows,
  label,
  money,
  count,
  labels,
  tr,
  annual = false,
  onInspectYear,
}: {
  rows: Bucket[];
  label: (b: Bucket) => string;
  money: (v: number) => string;
  count: (v: number) => string;
  labels: Record<"income" | "expense" | "net" | "count", string>;
  tr: (en: string, es: string) => string;
  annual?: boolean;
  onInspectYear?: (year: number) => void;
}) {
  const inspect = annual && onInspectYear;
  return (
    <div className="bank-overview-table">
      <table>
        <caption className="sr-only">
          {annual
            ? tr("Imported movement by year", "Movimiento importado por año")
            : tr("Chart data", "Datos del gráfico")}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {annual ? tr("Year", "Año") : tr("Period", "Periodo")}
            </th>
            <th scope="col">{labels.income}</th>
            <th scope="col">{labels.expense}</th>
            <th scope="col">{tr("Net", "Neto")}</th>
            <th scope="col" data-optional="count">
              {labels.count}
            </th>
            <th scope="col" data-optional="volume">
              {tr("Volume", "Volumen")}
            </th>
            {inspect && (
              <th scope="col">
                <span className="sr-only">{tr("Actions", "Acciones")}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">
                {label(row)}
                {row.partial && (
                  <abbr title={tr("Incomplete period", "Periodo incompleto")}>
                    *
                  </abbr>
                )}
              </th>
              {row.missing ? (
                <td colSpan={5} className="bank-overview-missing">
                  {tr("No imported movements", "Sin movimientos importados")}
                </td>
              ) : (
                <>
                  <td>{money(row.income)}</td>
                  <td>{money(row.expense)}</td>
                  <td data-negative={row.net < 0 || undefined}>
                    {row.net > 0 ? "+" : ""}
                    {money(row.net)}
                  </td>
                  <td data-optional="count">{count(row.count)}</td>
                  <td data-optional="volume">{money(volume(row))}</td>
                </>
              )}
              {inspect && (
                <td className="bank-overview-action">
                  <Help
                    label={tr(
                      `View ${row.year} transactions in Bank`,
                      `Ver movimientos de ${row.year} en Banco`,
                    )}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={tr(
                        `View ${row.year} transactions`,
                        `Ver movimientos de ${row.year}`,
                      )}
                      onClick={() => onInspectYear(row.year)}
                    >
                      <TextSearch size={16} aria-hidden="true" />
                    </Button>
                  </Help>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
