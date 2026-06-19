import {
  scaleBand,
  scaleLinear,
  scaleLog,
  niceTicks,
  logTicks,
  timeTicks,
  stackSeries,
  stackedExtent,
  type BandScale,
} from "@cartis/core/chart";
import type {
  AxisScale,
  CartesianChartProps,
  ChartSeries,
  Padding,
  XType,
  YAxisSide,
} from "./types";

const BASE_PADDING: Padding = { top: 12, right: 16, bottom: 28, left: 44 };
const AXIS_TITLE_SPACE = 20;
const RIGHT_AXIS_SPACE = 40;

/** A value→pixel mapping (linear or log scales are both callable like this). */
export type ScaleFn = (value: number) => number;

export interface AxisTick {
  value: number;
  /** Pixel position along the relevant axis. */
  pos: number;
  label: string;
}

export interface AxisModel {
  side: YAxisSide;
  scale: ScaleFn;
  ticks: AxisTick[];
  /** Pixel y of the value baseline (0 if in range, else the nearer edge). */
  baselineY: number;
  label?: string;
  format: (value: number) => string;
}

/** Per-series resolved data, including stack bands and which axis it uses. */
export interface SeriesLayout {
  index: number;
  axis: YAxisSide;
  /** Toggled off via the legend — excluded from the domain and not drawn. */
  hidden: boolean;
  /** `top` is the plotted value (or stack top); `base` is 0, or the stack floor. */
  bands: { base: number; top: number | null }[];
}

/**
 * The fully-resolved drawing model for a cartesian chart. Computed once from
 * props and consumed identically by the SVG and Canvas renderers — neither
 * recomputes scales, so the two are guaranteed pixel-consistent.
 */
export interface ChartLayout<T> {
  /** The (possibly zoom-windowed) data this layout was built from. Custom marks
   *  and the candlestick/scatter renderers iterate THIS, not the original props. */
  data: T[];
  width: number;
  height: number;
  padding: Padding;
  plot: { x: number; y: number; width: number; height: number };
  categories: string[];
  xKind: XType;
  /** Pixel x of each row's point (band center, or continuous x position). */
  xPositions: number[];
  /** Pixel x for row `index` (band center or continuous position). */
  xAt: (index: number) => number;
  /** Human label for row `index` on the x-axis (category or formatted value). */
  xLabelAt: (index: number) => string;
  /** Nearest row index to a pixel x — band- or continuous-aware hit-testing. */
  nearestIndex: (pixelX: number) => number;
  /** Band scale — present only when `xKind === "band"` (bars need it). */
  xBand?: BandScale;
  xTicks: AxisTick[];
  left: AxisModel;
  right?: AxisModel;
  /** X-axis title, if any (left/right axis titles live on their AxisModel). */
  xAxisLabel?: string;
  seriesLayout: SeriesLayout[];
  stacked: boolean;
  /** Resolve the scale for a series' axis. */
  scaleFor: (axis: YAxisSide) => ScaleFn;
  // Back-compat conveniences (left axis):
  yScale: ScaleFn;
  yTicks: AxisTick[];
  baselineY: number;
  hasData: boolean;
}

export interface LayoutOptions {
  /** Force the value 0 into the y-domain (bars/areas grow from a zero baseline). */
  includeZero?: boolean;
  /** Stack all series bottom-to-top on the left axis (stacked bars/areas). */
  stacked?: boolean;
  /** Force the x-axis kind (bars force "band"). */
  xType?: XType;
  /** Series indices toggled off via the legend — excluded from domain + render. */
  hiddenSeries?: ReadonlySet<number>;
}

function resolvePadding<T>(props: CartesianChartProps<T>, hasRight: boolean): Padding {
  // Auto-expand to make room for axis titles / a right axis, then let the user
  // override any side explicitly.
  const auto: Padding = { ...BASE_PADDING };
  if (props.yAxisLabel) auto.left += AXIS_TITLE_SPACE;
  if (props.xAxisLabel) auto.bottom += AXIS_TITLE_SPACE;
  if (hasRight) auto.right += RIGHT_AXIS_SPACE;
  if (props.yAxisLabelRight) auto.right += AXIS_TITLE_SPACE;
  return { ...auto, ...props.padding };
}

function seriesAxis<T>(s: ChartSeries<T>, stacked: boolean): YAxisSide {
  return stacked ? "left" : (s.axis ?? "left");
}

/** Build a scale + ticks + baseline for one axis from its data domain. */
function buildAxis(
  side: YAxisSide,
  mode: AxisScale,
  domain: [number, number],
  pixelRange: [number, number],
  tickCount: number,
  format: (v: number) => string,
  label: string | undefined
): AxisModel {
  let scale: ScaleFn;
  let ticks: AxisTick[];
  if (mode === "log") {
    const { ticks: tv, niceMin, niceMax } = logTicks(domain[0], domain[1]);
    const s = scaleLog([niceMin, niceMax], pixelRange);
    scale = s;
    ticks = tv.map((value) => ({ value, pos: s(value), label: format(value) }));
  } else {
    const { ticks: tv, niceMin, niceMax } = niceTicks(domain[0], domain[1], tickCount);
    const s = scaleLinear([niceMin, niceMax], pixelRange);
    scale = s;
    ticks = tv.map((value) => ({ value, pos: s(value), label: format(value) }));
  }
  const [pa, pb] = pixelRange;
  const lo = Math.min(pa, pb);
  const hi = Math.max(pa, pb);
  const baselineY = mode === "log" ? hi : Math.min(Math.max(scale(0), lo), hi);
  return { side, scale, ticks, baselineY, label, format };
}

export function computeLayout<T>(
  props: CartesianChartProps<T>,
  options: LayoutOptions = {}
): ChartLayout<T> {
  const width = props.width ?? 640;
  const height = props.height ?? 280;
  const yTickCount = props.yTicks ?? 5;
  const stacked = options.stacked ?? false;
  const fmtL = props.formatValue ?? String;
  const fmtR = props.formatValueRight ?? props.formatValue ?? String;
  const fmtX = props.formatX;

  const hasRight = !stacked && props.series.some((s) => s.axis === "right");

  const padding = resolvePadding(props, hasRight);
  const plot = {
    x: padding.left,
    y: padding.top,
    width: Math.max(0, width - padding.left - padding.right),
    height: Math.max(0, height - padding.top - padding.bottom),
  };
  const pixelRange: [number, number] = [plot.y + plot.height, plot.y];

  const xRaw = props.data.map((row, i) => props.x(row, i));

  // Raw values per series (row-aligned). Hidden series contribute null so a
  // stacked layout closes the gap (segments above a hidden series drop down to
  // sit on the visible one below) rather than leaving an empty slot.
  const rawValues = props.series.map((s, si) =>
    options.hiddenSeries?.has(si)
      ? props.data.map(() => null)
      : props.data.map((row, i) => s.value(row, i))
  );

  // Resolve each series' axis + bands. Stacking applies to the left axis only.
  const stacks = stacked ? stackSeries(rawValues) : null;
  const seriesLayout: SeriesLayout[] = props.series.map((s, si) => {
    const axis = seriesAxis(s, stacked);
    const bands =
      stacks != null
        ? (stacks[si] as { base: number; top: number; value: number }[]).map((b) => ({
            base: b.base,
            top: b.value === 0 ? null : b.top,
          }))
        : (rawValues[si] as (number | null | undefined)[]).map((v) => ({
            base: 0,
            top: v == null || !Number.isFinite(v) ? null : (v as number),
          }));
    return { index: si, axis, hidden: options.hiddenSeries?.has(si) ?? false, bands };
  });

  // ── Domains ──
  const leftDomain = domainFor("left", seriesLayout, stacks, options, props.yScale);
  const hasData =
    leftDomain.hasData ||
    (hasRight && domainFor("right", seriesLayout, null, options, props.yScaleRight).hasData);

  const left = buildAxis(
    "left",
    props.yScale ?? "linear",
    leftDomain.domain,
    pixelRange,
    yTickCount,
    fmtL,
    props.yAxisLabel
  );
  let right: AxisModel | undefined;
  if (hasRight) {
    const rd = domainFor("right", seriesLayout, null, options, props.yScaleRight);
    right = buildAxis(
      "right",
      props.yScaleRight ?? "linear",
      rd.domain,
      pixelRange,
      yTickCount,
      fmtR,
      props.yAxisLabelRight
    );
  }

  const xAxis = buildXAxis(xRaw, [plot.x, plot.x + plot.width], options.xType ?? props.xType, fmtX);

  const scaleFor = (axis: YAxisSide): ScaleFn =>
    axis === "right" && right ? right.scale : left.scale;

  return {
    data: props.data,
    width,
    height,
    padding,
    plot,
    categories: xAxis.categories,
    xKind: xAxis.kind,
    xPositions: xAxis.positions,
    xAt: xAxis.at,
    xLabelAt: xAxis.labelAt,
    nearestIndex: xAxis.nearestIndex,
    xBand: xAxis.band,
    xTicks: xAxis.ticks,
    left,
    right,
    xAxisLabel: props.xAxisLabel,
    seriesLayout,
    stacked,
    scaleFor,
    yScale: left.scale,
    yTicks: left.ticks,
    baselineY: left.baselineY,
    hasData,
  };
}

interface XAxis {
  kind: XType;
  categories: string[];
  positions: number[];
  at: (i: number) => number;
  labelAt: (i: number) => string;
  nearestIndex: (pixelX: number) => number;
  band?: BandScale;
  ticks: AxisTick[];
}

/** Infer the x-axis kind from the first non-null value when not forced. */
function inferXType(xRaw: readonly (string | number | Date)[]): XType {
  for (const v of xRaw) {
    if (v == null) continue;
    if (v instanceof Date) return "time";
    if (typeof v === "number") return "linear";
    return "band";
  }
  return "band";
}

/** Resolve the x-axis: a categorical band, or a continuous linear/time scale. */
function buildXAxis(
  xRaw: readonly (string | number | Date)[],
  range: [number, number],
  forced: XType | undefined,
  fmtX: ((label: string, index: number) => string) | undefined
): XAxis {
  const kind = forced ?? inferXType(xRaw);
  const categories = xRaw.map((v) => (v instanceof Date ? v.toISOString() : String(v)));

  if (kind === "band") {
    const band = scaleBand(categories, range);
    const positions = categories.map((_, i) => band.centerAt(i));
    const stride = Math.max(1, Math.ceil(categories.length / 8));
    const labelAt = (i: number) =>
      fmtX ? fmtX(categories[i] as string, i) : (categories[i] as string);
    const ticks: AxisTick[] = categories
      .map((_, i) => ({ value: i, pos: band.centerAt(i), label: labelAt(i) }))
      .filter((_, i) => i % stride === 0);
    return {
      kind,
      categories,
      positions,
      at: (i) => band.centerAt(i),
      labelAt,
      nearestIndex: (px) => band.nearestIndex(px),
      band,
      ticks,
    };
  }

  // Continuous: linear over numbers, or time over timestamps.
  const nums = xRaw.map((v) => (v instanceof Date ? v.getTime() : Number(v)));
  let min = Infinity;
  let max = -Infinity;
  for (const n of nums) {
    if (!Number.isFinite(n)) continue;
    if (n < min) min = n;
    if (n > max) max = n;
  }
  if (!Number.isFinite(min)) {
    min = 0;
    max = 1;
  }
  const xScale = scaleLinear([min, max], range);
  const positions = nums.map((n) => xScale(n));

  let ticks: AxisTick[];
  if (kind === "time") {
    const tt = timeTicks(min, max, 6);
    ticks = tt.ticks.map((ms) => ({
      value: ms,
      pos: xScale(ms),
      label: fmtX ? fmtX(tt.format(ms), -1) : tt.format(ms),
    }));
  } else {
    const { ticks: tv } = niceTicks(min, max, 6);
    // Keep only ticks inside the actual data domain so the axis isn't padded out.
    ticks = tv
      .filter((v) => v >= min && v <= max)
      .map((v) => ({ value: v, pos: xScale(v), label: fmtX ? fmtX(String(v), -1) : String(v) }));
  }

  const timeFmt = kind === "time" ? timeTicks(min, max, 6).format : null;
  const labelAt = (i: number) => {
    const raw = xRaw[i];
    if (timeFmt && raw != null) {
      return timeFmt(raw instanceof Date ? raw.getTime() : Number(raw));
    }
    return fmtX ? fmtX(categories[i] as string, i) : (categories[i] as string);
  };

  const nearestIndex = (px: number) => {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < positions.length; i++) {
      const d = Math.abs((positions[i] as number) - px);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  };

  return {
    kind,
    categories,
    positions,
    at: (i) => positions[i] as number,
    labelAt,
    nearestIndex,
    ticks,
  };
}

/** Compute the [min, max] data domain for one axis. */
function domainFor(
  axis: YAxisSide,
  seriesLayout: readonly SeriesLayout[],
  stacks: ReturnType<typeof stackSeries> | null,
  options: LayoutOptions,
  scaleMode: AxisScale | undefined
): { domain: [number, number]; hasData: boolean } {
  const log = scaleMode === "log";

  if (stacks != null && axis === "left") {
    const [min, max] = stackedExtent(stacks);
    const hasData = max !== 0 || min !== 0;
    return { domain: [log ? positiveFloor(stacks) : min, max || 1], hasData };
  }

  let min = Infinity;
  let max = -Infinity;
  let minPositive = Infinity;
  for (const sl of seriesLayout) {
    if (sl.axis !== axis || sl.hidden) continue;
    for (const b of sl.bands) {
      if (b.top == null) continue;
      if (b.top < min) min = b.top;
      if (b.top > max) max = b.top;
      if (b.top > 0 && b.top < minPositive) minPositive = b.top;
    }
  }
  const hasData = min !== Infinity;
  if (!hasData) return { domain: [0, 1], hasData };

  if (log) {
    // Log can't include 0; floor at the smallest positive value.
    return { domain: [minPositive === Infinity ? 1 : minPositive, max], hasData };
  }
  if (options.includeZero) {
    min = Math.min(min, 0);
    max = Math.max(max, 0);
  }
  return { domain: [min, max], hasData };
}

function positiveFloor(stacks: ReturnType<typeof stackSeries>): number {
  let m = Infinity;
  for (const s of stacks) for (const b of s) if (b.top > 0 && b.top < m) m = b.top;
  return m === Infinity ? 1 : m;
}
