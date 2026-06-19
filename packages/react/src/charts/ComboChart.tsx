import { Fragment, type ReactNode } from "react";
import { barRects, linePoints } from "@cartis/core/chart";
import { CartesianChart } from "./CartesianChart";
import { areaPath, linePath } from "./path";
import { fillArea, fillRects, strokePath } from "./canvas";
import type { CartesianChartProps, ChartSeries, Curve } from "./types";

export type MarkType = "line" | "area" | "bar";

/** One layer of a combo chart. */
export interface Mark<T> extends ChartSeries<T> {
  type: MarkType;
  curve?: Curve;
  lineWidth?: number;
  fillOpacity?: number;
}

export interface ComboChartProps<T> extends Omit<CartesianChartProps<T>, "series"> {
  marks: Mark<T>[];
  barPadding?: number;
}

/**
 * Combo chart: mix bar / line / area layers on one shared cartesian frame (with
 * dual axes, tooltip, zoom, annotations, etc.). Built on the same layout the
 * single-type charts use — the composable counterpart to `useChartLayout`.
 *
 * ```tsx
 * <ComboChart data={d} x={(r)=>r.month} marks={[
 *   { type:"bar",  label:"Revenue", value:(r)=>r.rev },
 *   { type:"line", label:"Margin",  value:(r)=>r.margin, axis:"right" },
 * ]}/>
 * ```
 */
export function ComboChart<T>(props: ComboChartProps<T>): ReactNode {
  const { marks, barPadding = 0.85 } = props;
  const series: ChartSeries<T>[] = marks.map((m) => ({
    label: m.label,
    value: m.value,
    color: m.color,
    axis: m.axis,
  }));
  const barMarks = marks.filter((m) => m.type === "bar");
  const hasBar = barMarks.length > 0;
  const nBars = Math.max(1, barMarks.length);

  return (
    <CartesianChart<T>
      {...props}
      series={series}
      // Bars need a band x; otherwise allow continuous.
      layoutOptions={{ includeZero: true, ...(hasBar ? { xType: "band" } : {}) }}
      renderSvg={(layout, colorOf, emphasis) =>
        layout.seriesLayout.map((sl) => {
          if (sl.hidden) return null;
          const mark = marks[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          const color = colorOf(sl.index, mark.color);
          const op = emphasis(sl.index);
          const pts = linePoints(
            sl.bands.map((b) => b.top),
            (i) => layout.xAt(i),
            (v) => yAt(v)
          );
          if (mark.type === "bar" && layout.xBand) {
            const slotI = barMarks.indexOf(mark);
            const slot = layout.xBand.bandwidth() / nBars;
            const barW = slot * barPadding;
            const inset = (slot - barW) / 2;
            const rects = barRects(
              sl.bands.map((b) => b.top),
              (i) => layout.xBand!.startAt(i) + slotI * slot + inset,
              barW,
              (v) => yAt(v),
              layout.baselineY
            );
            return (
              <g key={mark.label} fill={color} fillOpacity={op} className="ct-chart__bars">
                {rects.map((r, ri) => (
                  <rect key={ri} x={r.x} y={r.y} width={r.width} height={r.height} rx={1} />
                ))}
              </g>
            );
          }
          return (
            <Fragment key={mark.label}>
              {mark.type === "area" && (
                <path
                  d={areaPath(pts, layout.baselineY, mark.curve ?? "monotone")}
                  fill={color}
                  fillOpacity={(mark.fillOpacity ?? 0.15) * op}
                  stroke="none"
                />
              )}
              <path
                d={linePath(pts, mark.curve ?? "monotone")}
                fill="none"
                stroke={color}
                strokeWidth={mark.lineWidth ?? 2}
                strokeOpacity={op}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="ct-chart__line"
              />
            </Fragment>
          );
        })
      }
      drawCanvas={(ctx, layout, colorOf, emphasis) => {
        layout.seriesLayout.forEach((sl) => {
          if (sl.hidden) return;
          const mark = marks[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          const color = colorOf(sl.index, mark.color);
          const op = emphasis(sl.index);
          const pts = linePoints(
            sl.bands.map((b) => b.top),
            (i) => layout.xAt(i),
            (v) => yAt(v)
          );
          if (mark.type === "bar" && layout.xBand) {
            const slotI = barMarks.indexOf(mark);
            const slot = layout.xBand.bandwidth() / nBars;
            const barW = slot * barPadding;
            const inset = (slot - barW) / 2;
            const rects = barRects(
              sl.bands.map((b) => b.top),
              (i) => layout.xBand!.startAt(i) + slotI * slot + inset,
              barW,
              (v) => yAt(v),
              layout.baselineY
            );
            fillRects(ctx, rects, color, op);
            return;
          }
          if (mark.type === "area")
            fillArea(
              ctx,
              pts,
              layout.baselineY,
              mark.curve ?? "monotone",
              color,
              (mark.fillOpacity ?? 0.15) * op
            );
          strokePath(ctx, pts, mark.curve ?? "monotone", color, mark.lineWidth ?? 2, op);
        });
      }}
    />
  );
}
