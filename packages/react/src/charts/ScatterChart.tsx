import type { ReactNode } from "react";
import { CartesianChart } from "./CartesianChart";
import type { CartesianChartProps, ChartSeries } from "./types";

export interface ScatterSeries<T> extends ChartSeries<T> {
  /** Optional per-point magnitude → bubble radius (else fixed `pointRadius`). */
  size?: (row: T, index: number) => number;
}

export interface ScatterChartProps<T> extends Omit<CartesianChartProps<T>, "series"> {
  series: ScatterSeries<T>[];
  /** Radius for points without a `size` accessor. Default 4. */
  pointRadius?: number;
  /** Max radius for the largest bubble when `size` is given. Default 18. */
  maxRadius?: number;
  /** Fill opacity of points. Default 0.7. */
  fillOpacity?: number;
}

/**
 * Scatter / bubble chart over a continuous (numeric or time) x-axis. Each series
 * is a cloud of points; an optional `size` accessor turns it into a bubble chart
 * (area-proportional radii). Inherits axes, hover, zoom, and annotations.
 */
export function ScatterChart<T>(props: ScatterChartProps<T>): ReactNode {
  const { pointRadius = 4, maxRadius = 18, fillOpacity = 0.7 } = props;

  // Area-proportional radius scaling, shared across all sized series.
  const sized = props.series.some((s) => s.size);
  let sizeMin = Infinity;
  let sizeMax = -Infinity;
  if (sized) {
    for (const s of props.series) {
      if (!s.size) continue;
      props.data.forEach((row, i) => {
        const v = s.size!(row, i);
        if (Number.isFinite(v)) {
          if (v < sizeMin) sizeMin = v;
          if (v > sizeMax) sizeMax = v;
        }
      });
    }
  }
  const radiusFor = (s: ScatterSeries<T>, row: T, i: number): number => {
    if (!s.size) return pointRadius;
    const v = s.size(row, i);
    if (!Number.isFinite(v) || sizeMax <= sizeMin) return pointRadius;
    const t = (v - sizeMin) / (sizeMax - sizeMin); // 0..1
    return 3 + Math.sqrt(t) * (maxRadius - 3); // sqrt → area-proportional
  };

  const baseSeries: ChartSeries<T>[] = props.series.map((s) => ({
    label: s.label,
    value: s.value,
    color: s.color,
    axis: s.axis,
  }));

  return (
    <CartesianChart<T>
      {...props}
      series={baseSeries}
      renderSvg={(layout, colorOf, emphasis) =>
        layout.seriesLayout.map((sl) => {
          if (sl.hidden) return;
          const s = props.series[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          const color = colorOf(sl.index, s.color);
          const op = emphasis(sl.index);
          return (
            <g key={s.label} fill={color} fillOpacity={fillOpacity * op}>
              {layout.data.map((row, i) => {
                const v = sl.bands[i]?.top;
                if (v == null) return null;
                return (
                  <circle key={i} cx={layout.xAt(i)} cy={yAt(v)} r={radiusFor(s, row, i)} />
                );
              })}
            </g>
          );
        })
      }
      drawCanvas={(ctx, layout, colorOf, emphasis) => {
        layout.seriesLayout.forEach((sl) => {
          if (sl.hidden) return;
          const s = props.series[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          ctx.save();
          ctx.globalAlpha = fillOpacity * emphasis(sl.index);
          ctx.fillStyle = colorOf(sl.index, s.color);
          layout.data.forEach((row, i) => {
            const v = sl.bands[i]?.top;
            if (v == null) return;
            ctx.beginPath();
            ctx.arc(layout.xAt(i), yAt(v), radiusFor(s, row, i), 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        });
      }}
    />
  );
}
