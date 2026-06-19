# Charts

Hand-rolled SVG **and** Canvas charts over the framework-agnostic math in
`@cartis/core/chart` — no Recharts, no D3. Both renderers consume the same scales
and geometry; SVG references `--ct-chart-*` tokens (re-themes for free), Canvas
resolves them via `getComputedStyle` and redraws on theme change.

```tsx
import { LineChart, AreaChart, BarChart } from "@cartis/react/charts";
import "@cartis/react/styles.css";
```

## The data model

Every cartesian chart takes `data: T[]`, an `x` accessor, and a `series` array:

```tsx
<LineChart
  data={trend}
  x={(row, i) => row.month} // string → band axis · number/Date → continuous
  series={[
    { label: "Revenue", value: (r) => r.revenue },
    { label: "Margin", value: (r) => r.margin, axis: "right", color: "var(--ct-chart-3)" },
  ]}
/>
```

A series `value` returning `null`/`undefined`/`NaN` breaks the line (a gap). The
x-axis kind is inferred from the first value; force it with `xType="time"` etc.

## Chart types

| Component          | Use for                          | Notable props                                                                                                                  |
| ------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `LineChart`        | Trends over time/category        | `curve`, `lineWidth`, `maxPoints` (LTTB downsample), `threshold` (color above/below a value), `band` (confidence), `errorBars` |
| `AreaChart`        | Volumes, stacked composition     | `stacked`, `curve`, `opacity`                                                                                                  |
| `BarChart`         | Categorical comparison           | `stacked`, `horizontal`, `barGap`                                                                                              |
| `CandlestickChart` | OHLC price                       | `upColor`/`downColor`                                                                                                          |
| `ScatterChart`     | Correlation / bubbles            | `ScatterSeries` with size accessor                                                                                             |
| `PieChart`         | Part-to-whole                    | `donut`, `value`, `label`                                                                                                      |
| `HeatmapChart`     | Matrix density                   | color scale, cell tooltip                                                                                                      |
| `ComboChart`       | Mixed marks on shared axes       | `Mark[]` (`MarkType`: line/area/bar)                                                                                           |
| `Sparkline`        | Inline micro-trend (table cells) | minimal, no axes                                                                                                               |
| `Brush`            | Range selector under a chart     | `onChange` window                                                                                                              |

## Shared cartesian options

All of `LineChart`/`AreaChart`/`BarChart`/`ComboChart` accept the
`CartesianChartProps<T>` set:

**Sizing & rendering**
`width` (640), `height` (280), `renderer` (`"svg"` | `"canvas"`), `padding`,
`className`, `emptyMessage`.

**Axes & scales**
`yTicks`, `yScale`/`yScaleRight` (`"linear"` | `"log"`), `formatValue`,
`formatValueRight`, `formatX`, `xAxisLabel`, `yAxisLabel`, `yAxisLabelRight`,
`showXAxis`, `showYAxis`, `showGrid`.

**Legend**
`showLegend`, `legendPosition` (`top`/`bottom`/`left`/`right`). Clicking a legend
item toggles that series; the rest dim (spotlight) on hover.

**Tooltip & hover**
`tooltip` (default true — crosshair + per-series values), `renderTooltip` (custom
markup), `onHover(index | null)`, `hoveredIndex` (controlled — drive a synced
crosshair across multiple charts).

**Annotations** — reference marks over the plot:

```tsx
annotations={[
  { kind: "yLine", value: 100, label: "Target", dashed: true },
  { kind: "yBand", from: 90, to: 110, label: "Tolerance" },
  { kind: "xLine", index: 12, label: "Earnings" },
  { kind: "point", index: 4, value: 250, label: "Spike" },
]}
```

**Zoom/pan** — `zoomable` (wheel-zoom + drag-pan on x, double-click resets),
`onZoom([start, end] | null)`.

**Labels & motion** — `showDataLabels`, `animate` (respects
`prefers-reduced-motion`).

**Accessibility** — `ariaLabel`, `a11yTable` (a visually-hidden data table for
screen readers, on by default).

## Synced crosshair across charts

```tsx
const [hovered, setHovered] = useState<number | null>(null);

<LineChart data={d} x={x} series={s1} hoveredIndex={hovered} onHover={setHovered} />
<BarChart  data={d} x={x} series={s2} hoveredIndex={hovered} onHover={setHovered} />
```

## Performance: downsampling & canvas

For dense series, set `renderer="canvas"` and/or cap points with `maxPoints` /
`threshold` (LTTB — Largest-Triangle-Three-Buckets keeps the visual shape):

```tsx
<LineChart data={tickStream} x={(r) => r.t} series={s} renderer="canvas" maxPoints={2000} />
```

## Headless layout (fully custom marks)

`useChartLayout` / `computeLayout` give you the resolved scales, axes, and series
geometry without rendering anything — build your own SVG/Canvas/WebGL on top:

```tsx
import { useChartLayout } from "@cartis/react/charts";

const layout = useChartLayout({ data, x, series, width, height });
// layout.x(i), layout.scales, layout.axes, layout.series[i].points, …
```

Or pull the math directly from `@cartis/core/chart`: `scaleLinear`, `scaleLog`,
`scaleTime`, `scaleBand`, `niceTicks`, `timeTicks`, `linePoints`, `areaPoints`,
`barRects`, `stackSeries`, `lttb`, `sequentialScale`, `divergingScale`.

## Image export

```tsx
import { exportChartSVG, exportChartPNG } from "@cartis/react/charts";

exportChartSVG(containerEl, "revenue.svg");
await exportChartPNG(containerEl, "revenue.png", { scale: 2 }); // SVG rasterized at 2×; canvas captured directly
```

Pass the chart's container element (or the `<svg>`/`<canvas>` itself). Tokens
are inlined onto the export so it renders standalone, with the theme intact.
