import { Fragment, type ReactNode } from "react";
import { linePoints, type Point } from "@cartis/core/chart";
import { CartesianChart } from "./CartesianChart";
import type { ScaleFn, SeriesLayout } from "./layout";
import { areaBandPath, areaPath, linePath } from "./path";
import { fillArea, fillAreaBand, strokePath } from "./canvas";
import type { CartesianChartProps, Curve } from "./types";

export interface AreaChartProps<T> extends CartesianChartProps<T> {
  curve?: Curve;
  lineWidth?: number;
  /** Opacity of the area fill under each line. Default 0.15. */
  fillOpacity?: number;
  /** Stack series bottom-to-top instead of overlaying them. Default false. */
  stacked?: boolean;
}

/** Top-edge points for a series (the plotted value / stack top). */
function topPoints(sl: SeriesLayout, xAt: (i: number) => number, yAt: ScaleFn): Point[] {
  return linePoints(
    sl.bands.map((b) => b.top),
    (i) => xAt(i),
    (v) => yAt(v)
  );
}

/** Base-edge points for a stacked series (the floor it sits on). */
function basePoints(sl: SeriesLayout, xAt: (i: number) => number, yAt: ScaleFn): Point[] {
  return sl.bands.map((b, i) => ({
    x: xAt(i),
    y: yAt(b.base),
    defined: b.top != null,
  }));
}

/**
 * Multi-series area chart. Overlaid by default; `stacked` accumulates series
 * bottom-to-top (each fills the band between the running total below it and its
 * own top, sharing an exact curved boundary with its neighbor).
 */
export function AreaChart<T>(props: AreaChartProps<T>): ReactNode {
  const { curve = "monotone", lineWidth = 2, fillOpacity = 0.15, stacked = false } = props;

  return (
    <CartesianChart
      {...props}
      layoutOptions={{ includeZero: true, stacked }}
      renderSvg={(layout, colorOf, emphasis) =>
        layout.seriesLayout.map((sl) => {
          if (sl.hidden) return;
          const s = props.series[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          const top = topPoints(sl, (i) => layout.xAt(i), yAt);
          const color = colorOf(sl.index, s.color);
          const op = emphasis(sl.index);
          const fill = stacked
            ? areaBandPath(
                top,
                basePoints(sl, (i) => layout.xAt(i), yAt),
                curve
              )
            : areaPath(top, layout.baselineY, curve);
          return (
            <Fragment key={s.label}>
              <path
                d={fill}
                fill={color}
                fillOpacity={(stacked ? fillOpacity * 2.2 : fillOpacity) * op}
                stroke="none"
                className="ct-chart__area"
              />
              <path
                d={linePath(top, curve)}
                fill="none"
                stroke={color}
                strokeWidth={lineWidth}
                strokeOpacity={op}
                strokeLinejoin="round"
                strokeLinecap="round"
                pathLength={props.animate ? 1 : undefined}
                className={"ct-chart__line" + (props.animate ? " ct-chart__line--animate" : "")}
              />
            </Fragment>
          );
        })
      }
      drawCanvas={(ctx, layout, colorOf, emphasis) => {
        layout.seriesLayout.forEach((sl) => {
          if (sl.hidden) return;
          const s = props.series[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          const top = topPoints(sl, (i) => layout.xAt(i), yAt);
          const color = colorOf(sl.index, s.color);
          const op = emphasis(sl.index);
          if (stacked) {
            fillAreaBand(
              ctx,
              top,
              basePoints(sl, (i) => layout.xAt(i), yAt),
              curve,
              color,
              fillOpacity * 2.2 * op
            );
          } else {
            fillArea(ctx, top, layout.baselineY, curve, color, fillOpacity * op);
          }
          strokePath(ctx, top, curve, color, lineWidth, op);
        });
      }}
    />
  );
}
