import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useLocale } from "@/i18n";
import { formatAxis, formatPercent, niceScale, signOf } from "./format";
import { SignIndicator, useTr } from "./analytics-ui";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    setWidth(Math.floor(node.getBoundingClientRect().width));
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export type ChartSeries = { id: string; label: string };
export type ChartDatum = {
  key: string;
  /** Full period name: tooltip and accessible name. */
  label: string;
  /** Short axis text; defaults to `label`. */
  axisLabel?: string;
  values: Record<string, number>;
  /** A period inside the range with no data: drawn as a gap, never as zero. */
  missing?: boolean;
  /** Short qualifier such as "Partial year"; flags the axis label with *. */
  note?: string;
};

const PLOT = 190,
  TOP = 10,
  AXIS = 26,
  CHAR = 6.6;

/** Rounded data end (4px), square at the baseline. */
function barPath(x: number, w: number, base: number, end: number) {
  const h = Math.abs(base - end);
  if (h === 0 || w <= 0) return "";
  const r = Math.min(4, w / 2, h);
  const d = end < base ? 1 : -1;
  return `M${x},${base}V${end + d * r}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end + d * r}V${base}Z`;
}

/**
 * Column chart for periods. Grouped (one bar per series, fixed series order) or
 * diverging (one signed value, coloured by sign around a zero baseline). Every
 * period is a native button: hover/focus inspects, tap/Enter selects.
 */
export function BarChart({
  label,
  series,
  data,
  diverging = false,
  format,
  selected = null,
  onSelect,
}: {
  label: string;
  series: ChartSeries[];
  data: ChartDatum[];
  diverging?: boolean;
  format: (value: number, series: ChartSeries) => string;
  selected?: string | null;
  onSelect?: (key: string | null) => void;
}) {
  const { locale } = useLocale();
  const tr = useTr();
  const [frame, width] = useWidth<HTMLDivElement>();
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [inspected, setInspected] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const shown = diverging ? series.slice(0, 1) : series;
  const pinned = onSelect ? selected : inspected;
  const active = hovered ?? focused ?? pinned;

  const values = data.flatMap((d) =>
    d.missing ? [] : shown.map((s) => d.values[s.id] ?? 0),
  );
  const scale = niceScale(Math.min(0, ...values), Math.max(0, ...values));
  const ticks = scale.ticks.map((t) => formatAxis(t, locale, scale.step));
  const left = Math.max(28, Math.max(...ticks.map((t) => t.length)) * CHAR + 10);
  const plotWidth = Math.max(0, width - left - 2);
  const band = data.length ? plotWidth / data.length : 0;
  const y = (v: number) =>
    TOP + ((scale.max - v) / (scale.max - scale.min || 1)) * PLOT;
  const base = y(0);
  const count = shown.length;
  const barWidth = Math.max(
    2,
    Math.min(24, (band * 0.72 - (count - 1) * 2) / count),
  );
  const groupWidth = count * barWidth + (count - 1) * 2;
  const axisText = data.map((d) => (d.axisLabel ?? d.label) + (d.note ? "*" : ""));
  const labelWidth = Math.max(...axisText.map((t) => t.length)) * CHAR + 8;
  const labelEvery = Math.max(1, Math.ceil(labelWidth / Math.max(1, band)));
  const centre = (i: number) => left + i * band + band / 2;

  const describe = (d: ChartDatum) =>
    [
      d.label + (d.note ? ` (${d.note})` : ""),
      d.missing
        ? tr("No data", "Sin datos")
        : shown
            .map((s) => `${diverging ? "" : `${s.label} `}${format(d.values[s.id] ?? 0, s)}`)
            .join(", "),
    ].join(": ");

  const rovingKey =
    (focused && data.some((d) => d.key === focused) && focused) ||
    (pinned && data.some((d) => d.key === pinned) && pinned) ||
    data.at(-1)?.key;
  const move = (event: KeyboardEvent, index: number) => {
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? index + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? data.length - 1
              : null;
    if (event.key === "Escape" && pinned) {
      event.preventDefault();
      if (onSelect) onSelect(null);
      else setInspected(null);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    const target = data[Math.max(0, Math.min(data.length - 1, next))];
    buttons.current.get(target.key)?.focus();
  };

  const activeIndex = data.findIndex((d) => d.key === active);
  const activeDatum = activeIndex >= 0 ? data[activeIndex] : null;
  const tooltipSide =
    activeIndex >= 0 && centre(activeIndex) > width * 0.55 ? "start" : "end";

  return (
    <div
      ref={frame}
      className="analytics-chart"
      data-selection={pinned ? "" : undefined}
      style={{ height: TOP + PLOT + AXIS }}
    >
      {width > 0 && (
        <svg
          width={width}
          height={TOP + PLOT + AXIS}
          aria-hidden="true"
          focusable="false"
        >
          {data.map((d, i) =>
            d.key === pinned || d.key === hovered ? (
              <rect
                key={`band-${d.key}`}
                className="analytics-band"
                data-pinned={d.key === pinned || undefined}
                x={left + i * band + 1}
                y={TOP}
                width={Math.max(0, band - 2)}
                height={PLOT}
                rx={4}
              />
            ) : null,
          )}
          {scale.ticks.map((t, i) => (
            <g key={t}>
              <line
                className={t === 0 ? "analytics-baseline" : "analytics-gridline"}
                x1={left}
                x2={left + plotWidth}
                y1={Math.round(y(t)) + 0.5}
                y2={Math.round(y(t)) + 0.5}
              />
              <text
                className="analytics-axis"
                x={left - 6}
                y={y(t)}
                textAnchor="end"
                dominantBaseline="middle"
              >
                {ticks[i]}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x0 = left + i * band + (band - groupWidth) / 2;
            const dim = pinned && pinned !== d.key ? true : undefined;
            return (
              <g key={d.key} data-dim={dim}>
                {d.missing ? (
                  <line
                    className="analytics-missing"
                    x1={centre(i) - Math.min(8, band / 3)}
                    x2={centre(i) + Math.min(8, band / 3)}
                    y1={base - 3}
                    y2={base - 3}
                  />
                ) : (
                  shown.map((s, j) => {
                    const v = d.values[s.id] ?? 0;
                    let end = y(v);
                    if (v !== 0 && Math.abs(end - base) < 1)
                      end = base + (v > 0 ? -1 : 1);
                    return (
                      <path
                        key={s.id}
                        className="analytics-bar"
                        data-series={diverging ? undefined : s.id}
                        data-sign={diverging ? signOf(v) : undefined}
                        d={barPath(x0 + j * (barWidth + 2), barWidth, base, end)}
                      />
                    );
                  })
                )}
                {i % labelEvery === 0 || d.key === active ? (
                  <text
                    className="analytics-axis"
                    data-missing={d.missing || undefined}
                    data-active={d.key === active || undefined}
                    x={centre(i)}
                    y={TOP + PLOT + 17}
                    textAnchor="middle"
                  >
                    {axisText[i]}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      )}
      <div
        className="analytics-hits"
        role="group"
        aria-label={label}
        style={{ left, width: plotWidth, top: TOP, height: PLOT + AXIS }}
        onPointerLeave={() => setHovered(null)}
      >
        {data.map((d, i) => (
          <button
            key={d.key}
            ref={(node) => {
              if (node) buttons.current.set(d.key, node);
              else buttons.current.delete(d.key);
            }}
            type="button"
            tabIndex={d.key === rovingKey ? 0 : -1}
            aria-label={describe(d)}
            aria-pressed={d.key === pinned}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(d.key)}
            onFocus={() => setFocused(d.key)}
            onBlur={() => setFocused((f) => (f === d.key ? null : f))}
            onKeyDown={(e) => move(e, i)}
            onClick={() => {
              const next = pinned === d.key ? null : d.key;
              if (onSelect) onSelect(next);
              else setInspected(next);
            }}
          />
        ))}
      </div>
      <div
        className="analytics-tooltip"
        aria-hidden="true"
        data-visible={activeDatum ? "" : undefined}
        data-side={tooltipSide}
        style={
          activeDatum
            ? tooltipSide === "end"
              ? { left: left + (activeIndex + 1) * band + 4 }
              : { right: width - (left + activeIndex * band) + 4 }
            : undefined
        }
      >
        {activeDatum && (
          <>
            <span className="analytics-tooltip-title">
              {activeDatum.label}
              {activeDatum.note && <em>{activeDatum.note}</em>}
            </span>
            {activeDatum.missing ? (
              <span className="analytics-tooltip-empty">
                {tr("No data for this period", "Sin datos en este período")}
              </span>
            ) : (
              shown.map((s) => {
                const v = activeDatum.values[s.id] ?? 0;
                return (
                  <span key={s.id} className="analytics-tooltip-row">
                    {diverging ? (
                      <SignIndicator sign={signOf(v)} label="" />
                    ) : (
                      <i className="analytics-key" data-series={s.id} />
                    )}
                    <strong>{format(v, s)}</strong>
                    <span>{s.label}</span>
                  </span>
                );
              })
            )}
          </>
        )}
      </div>
    </div>
  );
}

export type SharePart = {
  key: string;
  label: string;
  value: number;
  series: string;
  display: string;
};
/** One whole split into a few parts (tall segmented bar) with an exact legend. */
export function ShareBar({
  label,
  parts,
  legendExtra,
}: {
  label: string;
  parts: SharePart[];
  legendExtra?: ReactNode;
}) {
  const { locale } = useLocale();
  const [frame, width] = useWidth<HTMLDivElement>();
  const total = parts.reduce((sum, p) => sum + Math.abs(p.value), 0);
  const visible = parts.filter((p) => p.value !== 0);
  const usable = Math.max(0, width - (visible.length - 1) * 2);
  return (
    <div className="analytics-share">
      <div ref={frame} className="analytics-share-bar" role="list" aria-label={label}>
        {visible.map((p) => {
          const share = total ? Math.abs(p.value) / total : 0;
          const text = formatPercent(share, locale);
          return (
            <span
              key={p.key}
              role="listitem"
              className="analytics-share-part"
              data-series={p.series}
              style={{ flexGrow: Math.abs(p.value), flexBasis: 0 }}
              aria-label={`${p.label}: ${p.display} (${text})`}
              title={`${p.label}: ${p.display} (${text})`}
            >
              {usable * share >= text.length * 7.5 + 14 ? text : ""}
            </span>
          );
        })}
      </div>
      <ul className="analytics-legend analytics-share-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <i className="analytics-swatch" data-series={p.series} aria-hidden="true" />
            <span>{p.label}</span>
            <strong>{p.display}</strong>
            <span className="analytics-muted">
              {formatPercent(total ? Math.abs(p.value) / total : 0, locale)}
            </span>
          </li>
        ))}
        {legendExtra}
      </ul>
    </div>
  );
}

/** Ranked horizontal bars on one baseline, largest first, one hue. */
export function RankedBars({
  label,
  series,
  rows,
}: {
  label: string;
  series: string;
  rows: { key: string; label: string; value: number; display: string }[];
}) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ol className="analytics-ranked" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key}>
          <span className="analytics-ranked-label" title={r.label}>
            {r.label}
          </span>
          <span className="analytics-ranked-track" aria-hidden="true">
            <i
              data-series={series}
              style={{ width: `${(Math.abs(r.value) / max) * 100}%` }}
            />
          </span>
          <strong>{r.display}</strong>
        </li>
      ))}
    </ol>
  );
}
