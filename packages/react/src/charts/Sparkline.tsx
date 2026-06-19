import type { ReactNode } from "react";
import { linePoints, scaleLinear } from "@cartis/core/chart";
import { areaPath, linePath } from "./path";
import { seriesVar } from "./theme";
import type { Curve } from "./types";

export interface SparklineProps {
  /** The series values (nulls/NaN become gaps). */
  data: (number | null | undefined)[];
  width?: number;
  height?: number;
  /** Stroke color; defaults to `--ct-chart-1`. */
  color?: string;
  /** Fill the area under the line. */
  area?: boolean;
  curve?: Curve;
  strokeWidth?: number;
  /** Draw a dot at the last point. */
  showLast?: boolean;
  className?: string;
}

/**
 * A tiny, axis-less line/area chart sized to fit inline — perfect inside a
 * DataGrid cell (`cell: ({ row }) => <Sparkline data={row.history} />`). Pure
 * SVG, themed via `--ct-*`, no tooltip/legend. Always responsive to its box.
 */
export function Sparkline({
  data,
  width = 88,
  height = 24,
  color,
  area = false,
  curve = "monotone",
  strokeWidth = 1.5,
  showLast = false,
  className,
}: SparklineProps): ReactNode {
  const pad = strokeWidth + 1;
  let min = Infinity;
  let max = -Infinity;
  for (const v of data) {
    if (v == null || !Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const hasData = min !== Infinity;
  const y = scaleLinear([hasData ? min : 0, hasData ? max : 1], [height - pad, pad]);
  const xAt = (i: number) =>
    data.length <= 1 ? width / 2 : pad + (i / (data.length - 1)) * (width - 2 * pad);

  const pts = linePoints(data, xAt, (v) => y(v));
  const stroke = color ?? seriesVar(0);

  const lastDefinedIndex = (() => {
    for (let i = data.length - 1; i >= 0; i--) {
      const v = data[i];
      if (v != null && Number.isFinite(v)) return i;
    }
    return -1;
  })();

  return (
    <svg
      className={"ct-sparkline" + (className ? " " + className : "")}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
    >
      {hasData && area && (
        <path
          d={areaPath(pts, height - pad, curve)}
          fill={stroke}
          fillOpacity={0.18}
          stroke="none"
        />
      )}
      {hasData && (
        <path
          d={linePath(pts, curve)}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {hasData && showLast && lastDefinedIndex >= 0 && (
        <circle
          cx={xAt(lastDefinedIndex)}
          cy={y(data[lastDefinedIndex] as number)}
          r={strokeWidth + 0.5}
          fill={stroke}
        />
      )}
    </svg>
  );
}
