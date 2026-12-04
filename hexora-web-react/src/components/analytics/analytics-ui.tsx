import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Info, Minus } from "lucide-react";
import { useLocale } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Sign } from "./format";
import "./analytics.css";

export function useTr() {
  const { locale } = useLocale();
  return (en: string, es: string) => (locale.startsWith("es") ? es : en);
}

/** Icon + word for the sign of a value; colour only reinforces it. */
export function SignIndicator({
  sign,
  label,
  className,
}: {
  sign: Sign;
  label?: string;
  className?: string;
}) {
  const tr = useTr();
  const Icon =
    sign === "positive" ? ArrowUpRight : sign === "negative" ? ArrowDownRight : Minus;
  return (
    <span className={cn("analytics-sign", className)} data-sign={sign}>
      <Icon size={14} aria-hidden="true" />
      {label ??
        (sign === "positive"
          ? tr("Positive", "Positivo")
          : sign === "negative"
            ? tr("Negative", "Negativo")
            : tr("No change", "Sin variación"))}
    </span>
  );
}

export function KpiGrid({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <dl className={cn("analytics-kpis", className)} aria-label={label}>
      {children}
    </dl>
  );
}

/** One headline value. `primary` marks the single metric the view leads with. */
export function KpiCard({
  label,
  value,
  detail,
  series,
  primary = false,
}: {
  label: string;
  value: string;
  detail?: ReactNode;
  /** Draws the series swatch that ties this figure to the charts. */
  series?: string;
  primary?: boolean;
}) {
  return (
    <div className="analytics-kpi" data-primary={primary || undefined}>
      <dt>
        {series && (
          <i className="analytics-swatch" data-series={series} aria-hidden="true" />
        )}
        {label}
      </dt>
      <dd>
        <span className="analytics-kpi-value">{value}</span>
        {detail && <span className="analytics-kpi-detail">{detail}</span>}
      </dd>
    </div>
  );
}

export function ChartCard({
  title,
  description,
  legend,
  aside,
  wide = false,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  legend?: ReactNode;
  aside?: ReactNode;
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure
      className={cn("analytics-card bank-graph", className)}
      data-wide={wide || undefined}
      aria-label={title}
    >
      <figcaption>
        <div className="analytics-card-heading">
          <h3>{title}</h3>
          {aside}
        </div>
        {description && <p>{description}</p>}
        {legend}
      </figcaption>
      {children}
    </figure>
  );
}

export type LegendItem = {
  label: string;
  series: string;
  value?: string;
  shape?: "rect" | "line";
  icon?: ReactNode;
};
export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="analytics-legend">
      {items.map((item) => (
        <li key={item.label}>
          {item.icon ?? (
            <i
              className="analytics-swatch"
              data-series={item.series}
              data-shape={item.shape}
              aria-hidden="true"
            />
          )}
          <span>{item.label}</span>
          {item.value && <strong>{item.value}</strong>}
        </li>
      ))}
    </ul>
  );
}

export function AnalyticsNotice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warning";
}) {
  return (
    <p className="analytics-notice" data-tone={tone}>
      <Info size={16} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Placeholder with the final layout's geometry, so loading never jumps. */
export function AnalyticsSkeleton({
  kpis = 4,
  charts = 2,
}: {
  kpis?: number;
  charts?: number;
}) {
  const { t } = useLocale();
  return (
    <div className="analytics-skeleton" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <div className="analytics-kpis" aria-hidden="true">
        {Array.from({ length: kpis }, (_, i) => (
          <div key={i} className="analytics-kpi">
            <i className="analytics-skeleton-line" data-size="label" />
            <i className="analytics-skeleton-line" data-size="value" />
          </div>
        ))}
      </div>
      <div className="analytics-grid" aria-hidden="true">
        {Array.from({ length: charts }, (_, i) => (
          <div key={i} className="analytics-card">
            <i className="analytics-skeleton-line" data-size="label" />
            <i className="analytics-skeleton-block" />
          </div>
        ))}
      </div>
    </div>
  );
}
