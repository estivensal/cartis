// @cartis/react/charts — hand-rolled SVG + Canvas charts over @cartis/core/chart math.
// No Recharts, no D3. Styled via the same --ct-* tokens as the DataGrid; SVG
// re-themes for free, Canvas re-resolves colors on theme change.
// Requires `import "@cartis/react/styles.css"` for the default look.

export { LineChart } from "./LineChart";
export type { LineChartProps } from "./LineChart";

export { AreaChart } from "./AreaChart";
export type { AreaChartProps } from "./AreaChart";

export { BarChart } from "./BarChart";
export type { BarChartProps } from "./BarChart";

export { CandlestickChart } from "./CandlestickChart";
export type { CandlestickChartProps } from "./CandlestickChart";

export { ScatterChart } from "./ScatterChart";
export type { ScatterChartProps, ScatterSeries } from "./ScatterChart";

export { Sparkline } from "./Sparkline";
export type { SparklineProps } from "./Sparkline";

export { PieChart } from "./PieChart";
export type { PieChartProps } from "./PieChart";

export { HeatmapChart } from "./HeatmapChart";
export type { HeatmapChartProps } from "./HeatmapChart";

export { ComboChart } from "./ComboChart";
export type { ComboChartProps, Mark, MarkType } from "./ComboChart";

export { Brush } from "./Brush";
export type { BrushProps } from "./Brush";

export { useChartLayout } from "./useChartLayout";
export type { UseChartLayoutResult } from "./useChartLayout";

export { exportChartSVG, exportChartPNG } from "./exportImage";

// Headless layout model + scale type for fully custom marks.
export { computeLayout } from "./layout";
export type {
  ChartLayout,
  AxisModel,
  AxisTick,
  SeriesLayout,
  ScaleFn,
  LayoutOptions,
} from "./layout";

export type {
  ChartRenderer,
  Curve,
  AxisScale,
  XType,
  YAxisSide,
  LegendPosition,
  ChartSeries,
  CartesianChartProps,
  TooltipContext,
  HoverDatum,
  Annotation,
  Padding,
} from "./types";
