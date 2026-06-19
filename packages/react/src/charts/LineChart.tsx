import { useId, type ReactNode } from "react";
import { linePoints } from "@cartis/core/chart";
import { CartesianChart } from "./CartesianChart";
import { areaBandPath, downsamplePoints, linePath } from "./path";
import { fillAreaBand, strokePath, strokeSegment } from "./canvas";
import type { CartesianChartProps, Curve } from "./types";

export interface LineChartProps<T> extends CartesianChartProps<T> {
  /** Interpolation between points. Default "monotone" (smooth, no overshoot). */
  curve?: Curve;
  lineWidth?: number;
  /** Downsample to ~this many points via LTTB (for very dense series). */
  maxPoints?: number;
  /** Color the line differently above vs. below a y value (left axis). */
  threshold?: { value: number; above: string; below: string };
  /** Shaded confidence band between lower/upper accessors (left axis). */
  band?: {
    lower: (row: T, index: number) => number;
    upper: (row: T, index: number) => number;
    color?: string;
    opacity?: number;
  };
  /** Per-point symmetric error bars of ±extent on each series (left axis). */
  errorBars?: { extent: (row: T, index: number) => number; color?: string };
}

/**
 * Multi-series line chart. SVG by default (re-themes via CSS vars); pass
 * `renderer="canvas"` for very dense series. Smooth `monotone` interpolation
 * matches the prototype's Recharts look without the dependency. Each series may
 * target `axis: "left" | "right"` for a secondary y-axis. `maxPoints` enables
 * LTTB downsampling for huge series.
 */
export function LineChart<T>(props: LineChartProps<T>): ReactNode {
  const { curve = "monotone", lineWidth = 2, maxPoints, threshold, band, errorBars } = props;
  const clipId = useId();

  return (
    <CartesianChart
      {...props}
      renderSvg={(layout, colorOf, emphasis) => (
        <>
          {band && (
            <path
              d={areaBandPath(
                linePoints(
                  layout.data.map((r, i) => band.upper(r, i)),
                  (i) => layout.xAt(i),
                  (v) => layout.left.scale(v)
                ),
                linePoints(
                  layout.data.map((r, i) => band.lower(r, i)),
                  (i) => layout.xAt(i),
                  (v) => layout.left.scale(v)
                ),
                curve
              )}
              fill={band.color ?? "var(--ct-chart-1)"}
              fillOpacity={band.opacity ?? 0.12}
              stroke="none"
            />
          )}
          {layout.seriesLayout.map((sl) => {
            if (sl.hidden) return;
            const s = props.series[sl.index]!;
            const yAt = layout.scaleFor(sl.axis);
            const d = linePath(
              downsamplePoints(
                linePoints(
                  sl.bands.map((b) => b.top),
                  (i) => layout.xAt(i),
                  (v) => yAt(v)
                ),
                maxPoints
              ),
              curve
            );
            const common = {
              d,
              fill: "none" as const,
              strokeWidth: lineWidth,
              strokeOpacity: emphasis(sl.index),
              strokeLinejoin: "round" as const,
              strokeLinecap: "round" as const,
              className: "ct-chart__line",
            };
            if (threshold) {
              // Split the stroke at the threshold y via two clip rects.
              const ty = layout.left.scale(threshold.value);
              const above = `${clipId}-a-${sl.index}`;
              const below = `${clipId}-b-${sl.index}`;
              const { x, y, width, height } = layout.plot;
              return (
                <g key={s.label}>
                  <defs>
                    <clipPath id={above}>
                      <rect x={x} y={y} width={width} height={Math.max(0, ty - y)} />
                    </clipPath>
                    <clipPath id={below}>
                      <rect x={x} y={ty} width={width} height={Math.max(0, y + height - ty)} />
                    </clipPath>
                  </defs>
                  <path {...common} stroke={threshold.above} clipPath={`url(#${above})`} />
                  <path {...common} stroke={threshold.below} clipPath={`url(#${below})`} />
                </g>
              );
            }
            return (
              <path
                key={s.label}
                {...common}
                stroke={colorOf(sl.index, s.color)}
                pathLength={props.animate ? 1 : undefined}
                className={"ct-chart__line" + (props.animate ? " ct-chart__line--animate" : "")}
              />
            );
          })}
          {errorBars &&
            layout.seriesLayout.map((sl) =>
              sl.hidden
                ? null
                : layout.data.map((row, i) => {
                    const v = sl.bands[i]?.top;
                    if (v == null) return null;
                    const e = errorBars.extent(row, i);
                    const yAt = layout.scaleFor(sl.axis);
                    const cx = layout.xAt(i);
                    const yHi = yAt(v + e);
                    const yLo = yAt(v - e);
                    const stroke = errorBars.color ?? "var(--ct-muted-foreground)";
                    return (
                      <g key={sl.index + "e" + i} stroke={stroke} strokeWidth={1}>
                        <line x1={cx} x2={cx} y1={yHi} y2={yLo} />
                        <line x1={cx - 3} x2={cx + 3} y1={yHi} y2={yHi} />
                        <line x1={cx - 3} x2={cx + 3} y1={yLo} y2={yLo} />
                      </g>
                    );
                  })
            )}
        </>
      )}
      drawCanvas={(ctx, layout, colorOf, emphasis) => {
        const { x, y, width: pw, height: ph } = layout.plot;
        // Confidence band (behind the lines).
        if (band) {
          const upper = linePoints(
            layout.data.map((r, i) => band.upper(r, i)),
            (i) => layout.xAt(i),
            (v) => layout.left.scale(v)
          );
          const lower = linePoints(
            layout.data.map((r, i) => band.lower(r, i)),
            (i) => layout.xAt(i),
            (v) => layout.left.scale(v)
          );
          fillAreaBand(
            ctx,
            upper,
            lower,
            curve,
            colorOf(0, band.color ?? "var(--ct-chart-1)"),
            band.opacity ?? 0.12
          );
        }
        layout.seriesLayout.forEach((sl) => {
          if (sl.hidden) return;
          const s = props.series[sl.index]!;
          const yAt = layout.scaleFor(sl.axis);
          const pts = downsamplePoints(
            linePoints(
              sl.bands.map((b) => b.top),
              (i) => layout.xAt(i),
              (v) => yAt(v)
            ),
            maxPoints
          );
          if (threshold) {
            // Clip to above/below the threshold y and stroke each half.
            const ty = layout.left.scale(threshold.value);
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, y, pw, Math.max(0, ty - y));
            ctx.clip();
            strokePath(ctx, pts, curve, threshold.above, lineWidth, emphasis(sl.index));
            ctx.restore();
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, ty, pw, Math.max(0, y + ph - ty));
            ctx.clip();
            strokePath(ctx, pts, curve, threshold.below, lineWidth, emphasis(sl.index));
            ctx.restore();
          } else {
            strokePath(ctx, pts, curve, colorOf(sl.index, s.color), lineWidth, emphasis(sl.index));
          }
          if (errorBars) {
            const stroke = colorOf(0, errorBars.color ?? "var(--ct-muted-foreground)");
            layout.data.forEach((row, i) => {
              const v = sl.bands[i]?.top;
              if (v == null) return;
              const e = errorBars.extent(row, i);
              const cx = layout.xAt(i);
              strokeSegment(ctx, cx, yAt(v + e), cx, yAt(v - e), stroke, 1);
              strokeSegment(ctx, cx - 3, yAt(v + e), cx + 3, yAt(v + e), stroke, 1);
              strokeSegment(ctx, cx - 3, yAt(v - e), cx + 3, yAt(v - e), stroke, 1);
            });
          }
        });
      }}
    />
  );
}
