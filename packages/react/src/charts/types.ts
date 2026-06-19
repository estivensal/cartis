import type { ReactNode } from "react";

export type ChartRenderer = "svg" | "canvas";
export type Curve = "linear" | "monotone";
export type AxisScale = "linear" | "log";
export type YAxisSide = "left" | "right";
export type LegendPosition = "top" | "bottom" | "left" | "right";
/** How the x-axis is scaled: discrete categories, continuous numbers, or time. */
export type XType = "band" | "linear" | "time";

/** Inner plot padding (room for axes/labels) around the data area. */
export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** One plotted series: a label, a y-accessor, and optional color / axis. */
export interface ChartSeries<T> {
  /** Legend label and stable React key. */
  label: string;
  /** Y value for a row. Return null/undefined/NaN to break the line (a gap). */
  value: (row: T, index: number) => number | null | undefined;
  /** Explicit color; defaults to cycling `--ct-chart-1..5`. */
  color?: string;
  /** Which y-axis this series is measured against. Default "left". */
  axis?: YAxisSide;
}

/** Context handed to a custom tooltip renderer. */
export interface TooltipContext<T> {
  /** Row index under the cursor. */
  index: number;
  /** The x-axis label for that index. */
  label: string;
  /** The underlying data row. */
  row: T;
  /** Per-series resolved value + formatting at this index. */
  series: HoverDatum[];
}

/** Props shared by every cartesian chart (line / area / bar). */
export interface CartesianChartProps<T> {
  data: T[];
  /**
   * X position per row. Return a string for a categorical (band) axis, or a
   * number / Date for a continuous axis. The kind is inferred from the first
   * value unless `xType` is set explicitly. Bars are always categorical.
   */
  x: (row: T, index: number) => string | number | Date;
  /** Force the x-axis kind instead of inferring it from the data. */
  xType?: XType;
  series: ChartSeries<T>[];
  /** CSS pixel width of the chart box. Default 640. */
  width?: number;
  /** CSS pixel height of the chart box. Default 280. */
  height?: number;
  /** "svg" (default) re-themes for free; "canvas" suits very dense series. */
  renderer?: ChartRenderer;
  /** Approximate y-axis tick count (linear scale). Default 5. */
  yTicks?: number;
  /** Left y-axis scale. Default "linear". */
  yScale?: AxisScale;
  /** Right y-axis scale (only relevant when a series has `axis: "right"`). */
  yScaleRight?: AxisScale;
  /** Format left-axis ticks + tooltip values. Default `String`. */
  formatValue?: (value: number) => string;
  /** Format right-axis ticks + tooltip values for `axis: "right"` series. */
  formatValueRight?: (value: number) => string;
  /** Format x-axis category labels (e.g. shorten dates). Default identity. */
  formatX?: (label: string, index: number) => string;
  /** Axis titles. */
  xAxisLabel?: string;
  yAxisLabel?: string;
  yAxisLabelRight?: string;
  showXAxis?: boolean;
  showYAxis?: boolean;
  showGrid?: boolean;
  showLegend?: boolean;
  /** Where the legend sits relative to the plot. Default "top". */
  legendPosition?: LegendPosition;
  /** Show a crosshair + per-series value tooltip on hover. Default true. */
  tooltip?: boolean;
  /** Replace the default tooltip markup with your own. */
  renderTooltip?: (ctx: TooltipContext<T>) => ReactNode;
  /** Notified with the hovered category index (or null on leave). */
  onHover?: (index: number | null) => void;
  /** Controlled hover index — drive a synced crosshair across multiple charts. */
  hoveredIndex?: number | null;
  /** Reference lines, shaded bands, and point callouts drawn over the plot. */
  annotations?: Annotation[];
  /** Enable wheel-zoom + drag-pan on the x-axis (double-click resets). */
  zoomable?: boolean;
  /** Notified when the visible window changes: [startIndex, endIndex] or null (full). */
  onZoom?: (view: [number, number] | null) => void;
  /** Show value labels at each data point/bar (formatted via `formatValue`). */
  showDataLabels?: boolean;
  /** Animate series in on mount (respects prefers-reduced-motion). */
  animate?: boolean;
  /** Accessible name for the chart (falls back to an auto summary). */
  ariaLabel?: string;
  /** Render a visually-hidden data table for screen readers. Default true. */
  a11yTable?: boolean;
  padding?: Partial<Padding>;
  className?: string;
  /** Replaces the chart body when there is no finite data. */
  emptyMessage?: ReactNode;
}

/**
 * A reference mark drawn over the plot: threshold lines, target prices, shaded
 * ranges, or point callouts. Y values map through the chosen axis; x positions
 * are by row index (works for band and continuous axes alike).
 */
export type Annotation =
  | {
      kind: "yLine";
      value: number;
      axis?: YAxisSide;
      label?: string;
      color?: string;
      dashed?: boolean;
    }
  | { kind: "yBand"; from: number; to: number; axis?: YAxisSide; label?: string; color?: string }
  | { kind: "xLine"; index: number; label?: string; color?: string; dashed?: boolean }
  | {
      kind: "point";
      index: number;
      value: number;
      axis?: YAxisSide;
      label?: string;
      color?: string;
    };

/** One row of the hover tooltip: a series' label, color, and value at the point. */
export interface HoverDatum {
  label: string;
  color: string;
  value: number;
  formatted: string;
  /** Which axis the series is measured against. */
  axis: YAxisSide;
  /** Pixel y of this series' point (for the crosshair dot). */
  y: number;
}
