import { useEffect, useId, useRef, useState } from "react";
import type { Bucket } from "./bank-dashboard-data";

export type ChartMetric = "flows" | "net" | "count";
type Series = { key: "income" | "expense" | "net" | "count"; label: string };

/** Rounded data-end, square baseline end (positive bars grow up, negative down). */
function barPath(x: number, y0: number, y1: number, w: number) {
  const h = Math.abs(y1 - y0);
  if (h < 0.5) return "";
  const r = Math.min(4, w / 2, h);
  if (y1 < y0)
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}
function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const lo = Math.floor(min / step) * step,
    hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10));
  return { lo, hi, ticks };
}

export function BankEvolutionChart({
  buckets,
  metric,
  label,
  formatValue,
  formatCount,
  formatAxis,
  bucketLabel,
  seriesLabels,
  text,
}: {
  buckets: Bucket[];
  metric: ChartMetric;
  label: string;
  formatValue: (value: number) => string;
  formatCount: (value: number) => string;
  formatAxis: (value: number) => string;
  bucketLabel: (bucket: Bucket, short?: boolean) => string;
  seriesLabels: { income: string; expense: string; net: string; count: string };
  text: { missing: string; partial: string };
}) {
  const host = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, Math.floor(entry.contentRect.width))),
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setActive(null), [buckets, metric]);
  const series: Series[] =
    metric === "flows"
      ? [
          { key: "income", label: seriesLabels.income },
          { key: "expense", label: seriesLabels.expense },
        ]
      : [{ key: metric, label: seriesLabels[metric] }];
  const values = buckets
    .filter((b) => !b.missing)
    .flatMap((b) => series.map((s) => b[s.key]));
  const { lo, hi, ticks } = niceTicks(
    Math.min(0, ...values),
    Math.max(0, ...values, metric === "count" ? 1 : 0),
  );
  const height = 232,
    pad = { top: 12, right: 8, bottom: 28, left: 56 };
  const plotW = width - pad.left - pad.right,
    plotH = height - pad.top - pad.bottom;
  const y = (v: number) => pad.top + ((hi - v) / (hi - lo || 1)) * plotH;
  const band = plotW / Math.max(1, buckets.length);
  const groupW = Math.min(band * 0.72, metric === "flows" ? 56 : 32);
  const barW = Math.max(2, (groupW - (series.length - 1) * 2) / series.length);
  const labelEvery = Math.max(1, Math.ceil(44 / band));
  const short = band < 64;
  const move = (delta: number) =>
    setActive((current) =>
      buckets.length
        ? Math.max(0, Math.min(buckets.length - 1, (current ?? -1) + delta))
        : null,
    );
  const current = active != null ? buckets[active] : undefined;
  const tooltipLeft = current
    ? Math.min(
        Math.max(pad.left + band * active! + band / 2, 90),
        width - 90,
      )
    : 0;
  return (
    <div className="bank-chart" ref={host}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        aria-describedby={current ? tooltipId : undefined}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") move(1);
          else if (event.key === "ArrowLeft") move(-1);
          else if (event.key === "Home") setActive(0);
          else if (event.key === "End") setActive(buckets.length - 1);
          else if (event.key === "Escape") setActive(null);
          else return;
          event.preventDefault();
        }}
        onFocus={() => setActive((a) => a ?? buckets.length - 1)}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t} className="bank-chart-grid">
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} data-zero={t === 0 || undefined} />
            <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {formatAxis(t)}
            </text>
          </g>
        ))}
        {buckets.map((bucket, i) => {
          const x0 = pad.left + band * i;
          const gx = x0 + (band - groupW) / 2;
          return (
            <g
              key={bucket.key}
              data-active={active === i || undefined}
              data-partial={bucket.partial || undefined}
              onMouseEnter={() => setActive(i)}
            >
              <rect
                className="bank-chart-hit"
                x={x0}
                y={pad.top}
                width={band}
                height={plotH}
              />
              {bucket.missing ? (
                <rect
                  className="bank-chart-missing"
                  x={gx}
                  y={pad.top}
                  width={groupW}
                  height={plotH}
                  rx={4}
                />
              ) : (
                series.map((s, si) => {
                  const value = bucket[s.key];
                  return (
                    <path
                      key={s.key}
                      className="bank-chart-bar"
                      data-series={s.key}
                      data-negative={value < 0 || undefined}
                      d={barPath(gx + si * (barW + 2), y(0), y(value), barW)}
                    />
                  );
                })
              )}
              {i % labelEvery === 0 && (
                <text
                  className="bank-chart-label"
                  x={x0 + band / 2}
                  y={height - 8}
                  textAnchor="middle"
                >
                  {bucketLabel(bucket, short)}
                  {bucket.partial ? "*" : ""}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {current && (
        <div
          className="bank-chart-tooltip"
          id={tooltipId}
          role="status"
          style={{ left: tooltipLeft }}
        >
          <strong>{bucketLabel(current)}</strong>
          {current.missing ? (
            <span>{text.missing}</span>
          ) : (
            <dl>
              {(metric === "count"
                ? (["count"] as const)
                : (["income", "expense", "net", "count"] as const)
              ).map((key) => (
                <div key={key} data-series={key}>
                  <dt>{seriesLabels[key]}</dt>
                  <dd data-negative={(key === "net" && current.net < 0) || undefined}>
                    {key === "count"
                      ? formatCount(current.count)
                      : formatValue(current[key])}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {current.partial && <small>{text.partial}</small>}
        </div>
      )}
    </div>
  );
}
