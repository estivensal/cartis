import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import type { ChartLayout, LayoutOptions } from "./layout";
import { computeLayout } from "./layout";
import { useMeasuredWidth } from "./useResize";
import { AnnotationLayer } from "./Annotations";
import {
  devicePixelRatioSafe,
  seriesToken,
  seriesVar,
  useResolvedTokens,
  useThemeVersion,
} from "./theme";
import type { CartesianChartProps, HoverDatum } from "./types";

const FALLBACK_SERIES = ["#6366f1", "#10b981", "#f59e0b", "#06b6d4", "#f43f5e"];
const FALLBACK_GRID = "rgba(128,128,128,0.18)";
const FALLBACK_TEXT = "#888";

/** Resolves a series color to a paintable string for the canvas renderer. */
export type ColorResolver = (index: number, explicit?: string) => string;

/** Opacity multiplier for a series — 1 normally, dimmed when another is spotlit. */
export type Emphasis = (index: number) => number;

/** Opacity applied to muted (non-spotlit) series on legend hover. */
const MUTED_OPACITY = 0.16;

interface CartesianChartImplProps<T> extends CartesianChartProps<T> {
  layoutOptions?: LayoutOptions;
  /** Series-specific SVG body (colors via CSS vars — re-themes for free). */
  renderSvg: (layout: ChartLayout<T>, colorOf: ColorResolver, emphasis: Emphasis) => ReactNode;
  /** Series-specific Canvas drawing (colors pre-resolved off the DOM). */
  drawCanvas: (
    ctx: CanvasRenderingContext2D,
    layout: ChartLayout<T>,
    colorOf: ColorResolver,
    emphasis: Emphasis
  ) => void;
}

export function CartesianChart<T>(props: CartesianChartImplProps<T>): ReactNode {
  const {
    renderer = "svg",
    showGrid = true,
    showXAxis = true,
    showYAxis = true,
    showLegend = true,
    legendPosition = "top",
    tooltip = true,
    renderTooltip,
    onHover,
    className,
    emptyMessage = "No data",
    layoutOptions,
    renderSvg,
    drawCanvas,
  } = props;

  const zoomable = props.zoomable ?? false;
  const onZoom = props.onZoom;
  const plotRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ clientX: number; view: [number, number] } | null>(null);
  // Hovered category index, or null when off the plot. When `hoveredIndex` is
  // controlled (synced crosshair across charts), it overrides local state.
  const [hoveredState, setHovered] = useState<number | null>(null);
  const hovered = props.hoveredIndex !== undefined ? props.hoveredIndex : hoveredState;
  // Hovered legend series index — spotlights that series and mutes the rest.
  const [spotlight, setSpotlight] = useState<number | null>(null);
  // Series toggled off by clicking the legend.
  const [hidden, setHidden] = useState<ReadonlySet<number>>(() => new Set());
  // Visible window [start, end] into the data, or null = full range.
  const [view, setView] = useState<[number, number] | null>(null);
  const toggleHidden = (i: number) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const n = props.data.length;
  // Clamp a possibly-stale view to the current data length.
  const win: [number, number] | null =
    view && n > 0 ? [Math.max(0, view[0]), Math.min(n - 1, view[1])] : null;
  const effectiveData = win ? props.data.slice(win[0], win[1] + 1) : props.data;
  const viewProps = win ? { ...props, data: effectiveData } : props;

  // When no `width` is given, the chart fills (and tracks) its container.
  const responsive = props.width == null;
  const measuredWidth = useMeasuredWidth(plotRef, responsive);
  const width = props.width ?? measuredWidth;
  const ready = width != null && width > 0;
  const layout = ready
    ? computeLayout({ ...viewProps, width }, { ...layoutOptions, hiddenSeries: hidden })
    : null;

  const interactive = (tooltip || zoomable) && !!layout?.hasData;

  // 1 for the spotlit series (or when nothing is spotlit); dimmed otherwise.
  const emphasis: Emphasis = (i) => (spotlight == null || spotlight === i ? 1 : MUTED_OPACITY);

  const setHover = (i: number | null) => {
    setHovered((prev) => {
      if (prev === i) return prev;
      onHover?.(i);
      return i;
    });
  };

  const setViewClamped = (next: [number, number] | null) => {
    setView(next);
    onZoom?.(next);
  };

  // Map a clientX to layout-space pixels using the real drawing surface.
  const clientToLayoutX = (clientX: number): number | null => {
    const host = plotRef.current;
    if (!host || !layout) return null;
    const surface = host.querySelector(".ct-chart__svg, .ct-chart__canvas");
    const rect = (surface ?? host).getBoundingClientRect();
    if (rect.width === 0) return null;
    return (clientX - rect.left) * (layout.width / rect.width);
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!layout) return;
    // Drag-to-pan takes over from hover while the pointer is down.
    if (panRef.current) {
      const x0 = clientToLayoutX(panRef.current.clientX);
      const x1 = clientToLayoutX(e.clientX);
      if (x0 == null || x1 == null) return;
      const size = panRef.current.view[1] - panRef.current.view[0] + 1;
      const perIndex = layout.plot.width / Math.max(1, size);
      const deltaIdx = Math.round((x0 - x1) / perIndex);
      const start = clamp(panRef.current.view[0] + deltaIdx, 0, n - size);
      setViewClamped([start, start + size - 1]);
      return;
    }
    const x = clientToLayoutX(e.clientX);
    if (x == null) return;
    const margin = layout.xBand ? layout.xBand.step() / 2 : 0;
    if (x < layout.plot.x - margin || x > layout.plot.x + layout.plot.width + margin) {
      setHover(null);
      return;
    }
    const idx = layout.nearestIndex(x);
    setHover(idx < 0 ? null : idx);
  };

  const handleWheel = (e: WheelEvent) => {
    if (!zoomable || !layout || n < 2) return;
    e.preventDefault();
    const [s, eIdx] = win ?? [0, n - 1];
    const size = eIdx - s + 1;
    const factor = e.deltaY < 0 ? 0.8 : 1.25; // up = zoom in
    const newSize = clamp(Math.round(size * factor), 2, n);
    if (newSize >= n) {
      setViewClamped(null);
      return;
    }
    const x = clientToLayoutX(e.clientX);
    const local = x == null ? Math.floor(size / 2) : layout.nearestIndex(x);
    const anchor = s + Math.max(0, local); // absolute index under the cursor
    // Keep the anchor under the cursor as the window resizes.
    const frac = size > 1 ? (anchor - s) / (size - 1) : 0.5;
    const newStart = clamp(Math.round(anchor - frac * (newSize - 1)), 0, n - newSize);
    setViewClamped([newStart, newStart + newSize - 1]);
    setHover(null); // indices shift under the new window; re-hover on next move
  };

  const startPan = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!zoomable || !layout) return;
    panRef.current = { clientX: e.clientX, view: win ?? [0, n - 1] };
    setHover(null);
  };
  const endPan = () => {
    panRef.current = null;
  };

  // Wheel must be a NON-passive native listener so preventDefault() works
  // (React's synthetic onWheel is passive and can't stop page scroll).
  const wheelHandlerRef = useRef(handleWheel);
  wheelHandlerRef.current = handleWheel;
  useEffect(() => {
    const el = plotRef.current;
    if (!el || !zoomable) return;
    const onWheelNative = (ev: WheelEvent) => wheelHandlerRef.current(ev);
    el.addEventListener("wheel", onWheelNative, { passive: false });
    return () => el.removeEventListener("wheel", onWheelNative);
  }, [zoomable]);

  // Keyboard: arrow keys move the crosshair; Escape dismisses it.
  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!interactive || !layout) return;
    const count = effectiveData.length;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const cur = hovered ?? (e.key === "ArrowRight" ? -1 : count);
      setHover(clamp(cur + (e.key === "ArrowRight" ? 1 : -1), 0, count - 1));
    } else if (e.key === "Escape") {
      setHover(null);
    }
  };

  // hovered index is relative to the windowed data; resolve against viewProps.
  // Guard against a stale index left over from before a zoom shrank the window.
  const hoverValid = hovered != null && hovered >= 0 && hovered < effectiveData.length;
  const hoverData =
    !hoverValid || !layout ? null : buildHover(viewProps, layout, hovered as number);

  const legend = showLegend ? (
    <div className={"ct-chart__legend ct-chart__legend--" + legendPosition}>
      {props.series.map((s, i) => {
        const off = hidden.has(i);
        const muted = !off && spotlight != null && spotlight !== i;
        return (
          <button
            key={s.label}
            type="button"
            aria-pressed={!off}
            title={off ? "Show series" : "Hide series"}
            className={
              "ct-chart__legend-item" +
              (muted ? " ct-chart__legend-item--muted" : "") +
              (off ? " ct-chart__legend-item--off" : "")
            }
            onClick={() => {
              toggleHidden(i);
              setSpotlight(null); // don't leave a re-shown series stuck muted
            }}
            onPointerEnter={() => setSpotlight(i)}
            onPointerLeave={() => setSpotlight(null)}
            onFocus={() => setSpotlight(i)}
            onBlur={() => setSpotlight(null)}
          >
            <span
              className="ct-chart__legend-swatch"
              style={{ background: seriesVar(i, s.color) }}
            />
            {s.label}
          </button>
        );
      })}
    </div>
  ) : null;

  const gridFlags = { showGrid, showXAxis, showYAxis };

  const body = !layout ? null : !layout.hasData ? (
    <div className="ct-chart__empty" style={{ height: layout.height }}>
      {emptyMessage}
    </div>
  ) : renderer === "canvas" ? (
    <CanvasSurface
      layout={layout}
      drawCanvas={drawCanvas}
      series={props.series}
      emphasis={emphasis}
      spotlight={spotlight}
      {...gridFlags}
    />
  ) : (
    <SvgSurface layout={layout} renderSvg={renderSvg} emphasis={emphasis} {...gridFlags} />
  );

  const onLeave = () => {
    setHover(null);
    endPan();
  };
  const plot = (
    <div
      className={
        "ct-chart__plot" +
        (responsive ? " ct-chart__plot--responsive" : "") +
        (zoomable ? " ct-chart__plot--zoomable" : "")
      }
      ref={plotRef}
      role="img"
      aria-label={props.ariaLabel ?? autoSummary(props)}
      tabIndex={interactive ? 0 : undefined}
      onPointerMove={interactive ? handleMove : undefined}
      onPointerLeave={interactive ? onLeave : undefined}
      onPointerDown={zoomable ? startPan : undefined}
      onPointerUp={zoomable ? endPan : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      onDoubleClick={zoomable ? () => setViewClamped(null) : undefined}
      // Reserve height before the first measurement so the layout doesn't jump.
      style={!ready ? { height: props.height ?? 280 } : undefined}
    >
      {body}
      {layout && props.annotations && props.annotations.length > 0 && (
        <AnnotationLayer layout={layout} annotations={props.annotations} />
      )}
      {layout && props.showDataLabels && (
        <DataLabelLayer layout={layout} format={props.formatValue ?? String} />
      )}
      {interactive && layout && hoverData && (
        <HoverOverlay layout={layout} hover={hoverData} renderTooltip={renderTooltip} />
      )}
    </div>
  );

  // Legend before the plot for top/left, after for bottom/right; the flex
  // direction (set in CSS by the position modifier) does the rest.
  const legendFirst = legendPosition === "top" || legendPosition === "left";

  return (
    <div
      className={"ct-chart ct-chart--legend-" + legendPosition + (className ? " " + className : "")}
    >
      {legendFirst && legend}
      {plot}
      {!legendFirst && legend}
      {layout && (props.a11yTable ?? true) && (
        <SrDataTable layout={layout} caption={props.ariaLabel ?? autoSummary(props)} />
      )}
    </div>
  );
}

interface HoverState<T> {
  index: number;
  label: string;
  row: T;
  cx: number;
  data: HoverDatum[];
}

/** Resolve the hovered category into per-series points + formatted values. */
function buildHover<T>(
  props: CartesianChartImplProps<T>,
  layout: ChartLayout<T>,
  index: number
): HoverState<T> {
  const row = props.data[index] as T;
  const category = layout.xLabelAt(index);
  const data: HoverDatum[] = layout.seriesLayout.map((sl) => {
    const s = props.series[sl.index] as (typeof props.series)[number];
    const band = sl.bands[index];
    const axisModel = sl.axis === "right" && layout.right ? layout.right : layout.left;
    const definedTop = band != null && band.top != null && Number.isFinite(band.top);
    // The series' OWN value (stack top minus its floor); equals the raw value
    // when unstacked. The crosshair dot sits at the (possibly stacked) top.
    const ownValue = definedTop ? (band!.top as number) - band!.base : NaN;
    return {
      label: s.label,
      color: seriesVar(sl.index, s.color),
      value: ownValue,
      formatted: definedTop ? axisModel.format(ownValue) : "—",
      axis: sl.axis,
      y: definedTop ? axisModel.scale(band!.top as number) : NaN,
    };
  });
  return { index, label: category, row, cx: layout.xAt(index), data };
}

/**
 * Crosshair + tooltip, layered as an SVG/DOM overlay ON TOP of the chart body.
 * Renderer-agnostic: identical for SVG and Canvas charts, and never forces a
 * canvas repaint on mousemove. Positioned with percentages so it tracks a
 * responsively-scaled chart.
 */
function HoverOverlay<T>({
  layout,
  hover,
  renderTooltip,
}: {
  layout: ChartLayout<T>;
  hover: HoverState<T>;
  renderTooltip?: CartesianChartProps<T>["renderTooltip"];
}) {
  const { width, height, plot } = layout;
  const dots = hover.data.filter((d) => Number.isFinite(d.y));
  const topY = dots.length ? Math.min(...dots.map((d) => d.y)) : plot.y;

  const leftPct = clampPct((hover.cx / width) * 100);
  const topPct = (topY / height) * 100;
  // Flip the tooltip to the other side of the crosshair near the right edge.
  const flip = leftPct > 60;

  return (
    <>
      <svg
        className="ct-chart__overlay"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        <line
          x1={hover.cx}
          x2={hover.cx}
          y1={plot.y}
          y2={plot.y + plot.height}
          className="ct-chart__crosshair"
        />
        {dots.map((d, i) => (
          <circle
            key={i}
            cx={hover.cx}
            cy={d.y}
            r={3.5}
            className="ct-chart__dot"
            style={{ fill: d.color }}
          />
        ))}
      </svg>
      <div
        className={"ct-chart__tooltip" + (flip ? " ct-chart__tooltip--flip" : "")}
        style={{ left: `${leftPct}%`, top: `${topPct}%` }}
      >
        {renderTooltip ? (
          renderTooltip({
            index: hover.index,
            label: hover.label,
            row: hover.row,
            series: hover.data,
          })
        ) : (
          <>
            <div className="ct-chart__tooltip-title">{hover.label}</div>
            {hover.data.map((d) => (
              <div key={d.label} className="ct-chart__tooltip-row">
                <span className="ct-chart__tooltip-swatch" style={{ background: d.color }} />
                <span className="ct-chart__tooltip-label">{d.label}</span>
                <span className="ct-chart__tooltip-value">{d.formatted}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}

function clampPct(p: number): number {
  return Math.min(100, Math.max(0, p));
}

/** Value labels at each (visible, defined) data point — SVG overlay, any renderer. */
function DataLabelLayer<T>({
  layout,
  format,
}: {
  layout: ChartLayout<T>;
  format: (v: number) => string;
}) {
  const { width, height } = layout;
  return (
    <svg
      className="ct-chart__overlay"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      {layout.seriesLayout.flatMap((sl) => {
        if (sl.hidden) return [];
        const scale = sl.axis === "right" && layout.right ? layout.right.scale : layout.left.scale;
        return sl.bands.map((b, i) =>
          b.top == null ? null : (
            <text
              key={sl.index + ":" + i}
              x={layout.xAt(i)}
              y={scale(b.top) - 5}
              className="ct-chart__data-label"
            >
              {format(b.top - b.base)}
            </text>
          )
        );
      })}
    </svg>
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

/** Auto accessible name when none is supplied. */
function autoSummary<T>(props: CartesianChartProps<T>): string {
  const series = props.series.map((s) => s.label).join(", ");
  return `Chart of ${props.series.length} series (${series}) over ${props.data.length} points`;
}

/**
 * Visually-hidden data table — the screen-reader fallback. Charts are images to
 * assistive tech; this exposes the underlying numbers as a real, navigable table.
 */
function SrDataTable<T>({ layout, caption }: { layout: ChartLayout<T>; caption: string }) {
  return (
    <table className="ct-chart__sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">x</th>
          {layout.seriesLayout.map((sl) => (
            <th key={sl.index} scope="col">
              {`series ${sl.index + 1}`}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {layout.categories.map((_, i) => (
          <tr key={i}>
            <th scope="row">{layout.xLabelAt(i)}</th>
            {layout.seriesLayout.map((sl) => {
              const band = sl.bands[i];
              const v = band && band.top != null ? band.top - band.base : null;
              const axis = sl.axis === "right" && layout.right ? layout.right : layout.left;
              return <td key={sl.index}>{v == null ? "" : axis.format(v)}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── SVG renderer ────────────────────────────────────────────────────────────

interface SurfaceFlags {
  showGrid: boolean;
  showXAxis: boolean;
  showYAxis: boolean;
}

function SvgSurface<T>({
  layout,
  renderSvg,
  emphasis,
  showGrid,
  showXAxis,
  showYAxis,
}: {
  layout: ChartLayout<T>;
  renderSvg: CartesianChartImplProps<T>["renderSvg"];
  emphasis: Emphasis;
} & SurfaceFlags) {
  const { width, height, plot } = layout;
  const colorOf: ColorResolver = (i, explicit) => seriesVar(i, explicit);

  return (
    <svg
      className="ct-chart__svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
    >
      {showGrid &&
        layout.yTicks.map((t) => (
          <line
            key={"g" + t.value}
            x1={plot.x}
            x2={plot.x + plot.width}
            y1={crisp(t.pos)}
            y2={crisp(t.pos)}
            className="ct-chart__grid"
          />
        ))}
      {showYAxis &&
        layout.left.ticks.map((t) => (
          <text
            key={"y" + t.value}
            x={plot.x - 8}
            y={t.pos}
            className="ct-chart__axis-label ct-chart__axis-label--y"
          >
            {t.label}
          </text>
        ))}
      {showYAxis &&
        layout.right?.ticks.map((t) => (
          <text
            key={"yr" + t.value}
            x={plot.x + plot.width + 8}
            y={t.pos}
            className="ct-chart__axis-label ct-chart__axis-label--yr"
          >
            {t.label}
          </text>
        ))}
      {showXAxis &&
        layout.xTicks.map((t) => (
          <text
            key={"x" + t.label + t.value}
            x={t.pos}
            y={plot.y + plot.height + 18}
            className="ct-chart__axis-label ct-chart__axis-label--x"
          >
            {t.label}
          </text>
        ))}
      {layout.left.label && (
        <text
          className="ct-chart__axis-title"
          transform={`translate(${12} ${plot.y + plot.height / 2}) rotate(-90)`}
        >
          {layout.left.label}
        </text>
      )}
      {layout.right?.label && (
        <text
          className="ct-chart__axis-title"
          transform={`translate(${width - 12} ${plot.y + plot.height / 2}) rotate(90)`}
        >
          {layout.right.label}
        </text>
      )}
      {layout.xAxisLabel && (
        <text className="ct-chart__axis-title" x={plot.x + plot.width / 2} y={height - 4}>
          {layout.xAxisLabel}
        </text>
      )}
      {renderSvg(layout, colorOf, emphasis)}
    </svg>
  );
}

// ── Canvas renderer ───────────────────────────────────────────────────────────

function CanvasSurface<T>({
  layout,
  drawCanvas,
  series,
  emphasis,
  spotlight,
  showGrid,
  showXAxis,
  showYAxis,
}: {
  layout: ChartLayout<T>;
  drawCanvas: CartesianChartImplProps<T>["drawCanvas"];
  series: CartesianChartProps<T>["series"];
  emphasis: Emphasis;
  spotlight: number | null;
} & SurfaceFlags) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const themeVersion = useThemeVersion();
  const tokens = [
    ...Array.from({ length: 5 }, (_, i) => `--ct-chart-${i + 1}`),
    "--ct-border",
    "--ct-muted-foreground",
  ];
  const resolved = useResolvedTokens(ref, tokens, themeVersion);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height, plot } = layout;
    const dpr = devicePixelRatioSafe();
    // Size the backing store for the display's pixel density, then work in CSS px.
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const gridColor = resolved["--ct-border"] || FALLBACK_GRID;
    const textColor = resolved["--ct-muted-foreground"] || FALLBACK_TEXT;

    // Grid (aligned to the left axis ticks)
    if (showGrid) {
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      for (const t of layout.left.ticks) {
        const y = crisp(t.pos);
        ctx.beginPath();
        ctx.moveTo(plot.x, y);
        ctx.lineTo(plot.x + plot.width, y);
        ctx.stroke();
      }
    }
    // Axis tick labels
    ctx.fillStyle = textColor;
    ctx.font = "11px system-ui, sans-serif";
    if (showYAxis) {
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const t of layout.left.ticks) ctx.fillText(t.label, plot.x - 8, t.pos);
      if (layout.right) {
        ctx.textAlign = "left";
        for (const t of layout.right.ticks) {
          ctx.fillText(t.label, plot.x + plot.width + 8, t.pos);
        }
      }
    }
    if (showXAxis) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const t of layout.xTicks) ctx.fillText(t.label, t.pos, plot.y + plot.height + 6);
    }
    // Axis titles
    drawAxisTitles(ctx, layout, textColor);

    // Canvas can't paint `var(--token)` — resolve any CSS-var explicit color
    // off the element's computed style (SVG handles vars natively).
    const cs = getComputedStyle(canvas);
    const resolveVar = (c: string): string => {
      if (!c.startsWith("var(")) return c;
      const name = c.slice(4, -1).split(",")[0]!.trim();
      return cs.getPropertyValue(name).trim() || (resolved[name] ?? c);
    };
    const colorOf: ColorResolver = (i, explicit) =>
      explicit
        ? resolveVar(explicit)
        : (resolved[seriesToken(i)] ?? (FALLBACK_SERIES[i % 5] as string));

    drawCanvas(ctx, layout, colorOf, emphasis);
    // Redraw whenever the data, size, theme, palette, or spotlight changes.
  }, [
    layout,
    drawCanvas,
    emphasis,
    spotlight,
    resolved,
    themeVersion,
    series,
    showGrid,
    showXAxis,
    showYAxis,
  ]);

  return <canvas ref={ref} className="ct-chart__canvas" role="img" />;
}

/** Nudge a coordinate to a half-pixel so 1px strokes render crisp, not fuzzy. */
function crisp(v: number): number {
  return Math.round(v) + 0.5;
}

/** Draw the x / left-y / right-y axis titles onto a canvas context. */
function drawAxisTitles<T>(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout<T>,
  color: string
): void {
  const { width, height, plot } = layout;
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (layout.xAxisLabel) {
    ctx.fillText(layout.xAxisLabel, plot.x + plot.width / 2, height - 6);
  }
  if (layout.left.label) {
    ctx.save();
    ctx.translate(12, plot.y + plot.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(layout.left.label, 0, 0);
    ctx.restore();
  }
  if (layout.right?.label) {
    ctx.save();
    ctx.translate(width - 12, plot.y + plot.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(layout.right.label, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
