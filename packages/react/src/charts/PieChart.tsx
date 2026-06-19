import { useState, type ReactNode } from "react";
import { seriesVar } from "./theme";

export interface PieChartProps<T> {
  data: T[];
  /** Slice magnitude. */
  value: (row: T, index: number) => number;
  /** Slice label. */
  label: (row: T, index: number) => string;
  width?: number;
  height?: number;
  /** Donut hole as a fraction of the radius (0 = full pie). Default 0. */
  donut?: number;
  /** Explicit slice colors; defaults to cycling `--ct-chart-1..5`. */
  colors?: string[];
  /** Pad between slices, in radians. Default 0. */
  padAngle?: number;
  showLegend?: boolean;
  formatValue?: (value: number) => string;
  className?: string;
}

const TAU = Math.PI * 2;

function arcPath(cx: number, cy: number, r: number, r0: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const x0 = cx + r * Math.cos(a0),
    y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1),
    y1 = cy + r * Math.sin(a1);
  if (r0 <= 0) {
    return `M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} Z`;
  }
  const ix0 = cx + r0 * Math.cos(a1),
    iy0 = cy + r0 * Math.sin(a1);
  const ix1 = cx + r0 * Math.cos(a0),
    iy1 = cy + r0 * Math.sin(a0);
  return `M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} L${ix0},${iy0} A${r0},${r0} 0 ${large} 0 ${ix1},${iy1} Z`;
}

/**
 * Pie / donut chart. SVG, themed via `--ct-chart-*`; hover highlights a slice
 * and shows its value + share. Set `donut` (0–1) for a ring.
 */
export function PieChart<T>(props: PieChartProps<T>): ReactNode {
  const {
    data,
    value,
    label,
    width = 320,
    height = 240,
    donut = 0,
    colors,
    padAngle = 0,
    showLegend = true,
  } = props;
  const fmt = props.formatValue ?? String;
  const [hover, setHover] = useState<number | null>(null);

  const values = data.map((row, i) => Math.max(0, value(row, i)));
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) / 2 - 8;
  const r0 = donut > 0 ? r * donut : 0;

  let angle = -Math.PI / 2; // start at 12 o'clock
  const slices = data.map((row, i) => {
    const frac = values[i]! / total;
    const a0 = angle + padAngle / 2;
    const a1 = angle + frac * TAU - padAngle / 2;
    angle += frac * TAU;
    return {
      i,
      label: label(row, i),
      value: values[i]!,
      frac,
      d: arcPath(cx, cy, r, r0, a0, Math.max(a0, a1)),
      color: colors?.[i % colors.length] ?? seriesVar(i),
    };
  });

  return (
    <div
      className={"ct-chart ct-chart--legend-right" + (props.className ? " " + props.className : "")}
    >
      <div className="ct-chart__plot" style={{ position: "relative" }}>
        <svg
          className="ct-chart__svg"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
        >
          {slices.map((s) => (
            <path
              key={s.i}
              d={s.d}
              fill={s.color}
              fillOpacity={hover == null || hover === s.i ? 1 : 0.35}
              stroke="var(--ct-background)"
              strokeWidth={1}
              onPointerEnter={() => setHover(s.i)}
              onPointerLeave={() => setHover(null)}
            />
          ))}
          {hover != null && (
            <text
              x={cx}
              y={cy}
              className="ct-pie__center"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {fmt(slices[hover]!.value)}
            </text>
          )}
        </svg>
      </div>
      {showLegend && (
        <div className="ct-chart__legend ct-chart__legend--right">
          {slices.map((s) => (
            <span
              key={s.i}
              className={
                "ct-chart__legend-item" +
                (hover != null && hover !== s.i ? " ct-chart__legend-item--muted" : "")
              }
              onPointerEnter={() => setHover(s.i)}
              onPointerLeave={() => setHover(null)}
            >
              <span className="ct-chart__legend-swatch" style={{ background: s.color }} />
              {s.label} · {(s.frac * 100).toFixed(0)}%
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
