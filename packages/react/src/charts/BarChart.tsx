import type { ReactNode } from "react";
import { barRects, bandRects, type Rect } from "@cartis/core/chart";
import { CartesianChart } from "./CartesianChart";
import type { ChartLayout, SeriesLayout } from "./layout";
import { fillRects } from "./canvas";
import type { CartesianChartProps } from "./types";

export interface BarChartProps<T> extends CartesianChartProps<T> {
  /** Fraction of each slot the bar fills (gap = 1 - this). Default 0.85. */
  barPadding?: number;
  /** Stack series within each category instead of grouping side-by-side. */
  stacked?: boolean;
}

/**
 * Bar chart. Grouped by default (series sit side-by-side per category);
 * `stacked` stacks them within each category band. Grouped series may target a
 * secondary y-axis via `axis: "right"`. Negative values draw below the baseline.
 */
export function BarChart<T>(props: BarChartProps<T>): ReactNode {
  const { barPadding = 0.85, stacked = false } = props;
  const n = Math.max(1, props.series.length);

  return (
    <CartesianChart
      {...props}
      // Bars are inherently categorical — always use a band x-axis.
      layoutOptions={{ includeZero: true, stacked, xType: "band" }}
      renderSvg={(layout, colorOf, emphasis) =>
        layout.seriesLayout.map((sl, slotIndex) => {
          if (sl.hidden) return null;
          const s = props.series[sl.index]!;
          const rects = rectsFor(layout, sl, slotIndex, n, barPadding, stacked);
          return (
            <g
              key={s.label}
              fill={colorOf(sl.index, s.color)}
              fillOpacity={emphasis(sl.index)}
              className="ct-chart__bars"
            >
              {rects.map((rect, ri) => (
                <rect
                  key={ri}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  rx={1}
                />
              ))}
            </g>
          );
        })
      }
      drawCanvas={(ctx, layout, colorOf, emphasis) => {
        layout.seriesLayout.forEach((sl, slotIndex) => {
          if (sl.hidden) return;
          const s = props.series[sl.index]!;
          const rects = rectsFor(layout, sl, slotIndex, n, barPadding, stacked);
          fillRects(ctx, rects, colorOf(sl.index, s.color), emphasis(sl.index));
        });
      }}
    />
  );
}

/** Rects for one series: stacked (full band) or grouped (slotted side-by-side). */
function rectsFor<T>(
  layout: ChartLayout<T>,
  sl: SeriesLayout,
  slotIndex: number,
  n: number,
  barPadding: number,
  stacked: boolean,
): Rect[] {
  const yAt = layout.scaleFor(sl.axis);
  // BarChart forces xType "band", so xBand is always present here.
  const band = layout.xBand!;
  if (stacked) {
    const barW = band.bandwidth() * barPadding;
    const inset = (band.bandwidth() - barW) / 2;
    return bandRects(sl.bands, (i) => band.startAt(i) + inset, barW, yAt);
  }
  const slot = band.bandwidth() / n;
  const barW = slot * barPadding;
  const inset = (slot - barW) / 2;
  return barRects(
    sl.bands.map((b) => b.top),
    (i) => band.startAt(i) + slotIndex * slot + inset,
    barW,
    yAt,
    layout.baselineY,
  );
}
