import type { ReactNode } from "react";
import { CartesianChart } from "./CartesianChart";
import type { CartesianChartProps } from "./types";

export interface CandlestickChartProps<T> extends Omit<
  CartesianChartProps<T>,
  "series" | "renderTooltip"
> {
  open: (row: T, index: number) => number;
  high: (row: T, index: number) => number;
  low: (row: T, index: number) => number;
  close: (row: T, index: number) => number;
  /** Body width as a fraction of the band. Default 0.6. */
  candleWidth?: number;
  /** Up/down colors. SVG accepts `var(--ct-*)`; Canvas needs a concrete color. */
  upColor?: string;
  downColor?: string;
}

const UP_VAR = "var(--ct-chart-2)";
const DOWN_VAR = "var(--ct-chart-5)";

/**
 * OHLC candlestick chart — the financial signature view. One candle per row on a
 * categorical (band) x-axis: a high–low wick with an open→close body, colored up
 * or down. Renders on SVG or Canvas like the other charts and reuses the shared
 * layout (axes, hover, zoom, annotations).
 */
export function CandlestickChart<T>(props: CandlestickChartProps<T>): ReactNode {
  const { open, high, low, close, candleWidth = 0.6, upColor, downColor } = props;
  const fmt = props.formatValue ?? String;

  return (
    <CartesianChart<T>
      {...props}
      // Two hidden series give the y-domain its low→high extent.
      series={[
        { label: "High", value: high },
        { label: "Low", value: low },
      ]}
      showLegend={props.showLegend ?? false}
      layoutOptions={{ xType: "band" }}
      renderTooltip={({ index, label, row }) => (
        <div>
          <div className="ct-chart__tooltip-title">{label}</div>
          {(["open", "high", "low", "close"] as const).map((k) => {
            const fn = { open, high, low, close }[k];
            return (
              <div key={k} className="ct-chart__tooltip-row">
                <span className="ct-chart__tooltip-label">{k}</span>
                <span className="ct-chart__tooltip-value">{fmt(fn(row, index))}</span>
              </div>
            );
          })}
        </div>
      )}
      renderSvg={(layout) => {
        const band = layout.xBand!;
        const yAt = layout.left.scale;
        const w = band.bandwidth() * candleWidth;
        return layout.data.map((row, i) => {
          const o = open(row, i),
            h = high(row, i),
            l = low(row, i),
            c = close(row, i);
          if (![o, h, l, c].every(Number.isFinite)) return null;
          const cx = band.centerAt(i);
          const up = c >= o;
          const color = up ? (upColor ?? UP_VAR) : (downColor ?? DOWN_VAR);
          const yO = yAt(o),
            yC = yAt(c);
          return (
            <g key={i} stroke={color} fill={color}>
              <line x1={cx} x2={cx} y1={yAt(h)} y2={yAt(l)} strokeWidth={1} />
              <rect
                x={cx - w / 2}
                y={Math.min(yO, yC)}
                width={w}
                height={Math.max(1, Math.abs(yO - yC))}
                rx={0.5}
              />
            </g>
          );
        });
      }}
      drawCanvas={(ctx, layout, colorOf) => {
        const band = layout.xBand!;
        const yAt = layout.left.scale;
        const w = band.bandwidth() * candleWidth;
        // Route through colorOf so custom var(--…) up/down colors resolve on canvas.
        const up = colorOf(1, upColor);
        const down = colorOf(4, downColor);
        for (let i = 0; i < layout.data.length; i++) {
          const row = layout.data[i] as T;
          const o = open(row, i),
            h = high(row, i),
            l = low(row, i),
            c = close(row, i);
          if (![o, h, l, c].every(Number.isFinite)) continue;
          const cx = band.centerAt(i);
          const color = c >= o ? up : down;
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, yAt(h));
          ctx.lineTo(cx, yAt(l));
          ctx.stroke();
          const yO = yAt(o),
            yC = yAt(c);
          ctx.fillRect(cx - w / 2, Math.min(yO, yC), w, Math.max(1, Math.abs(yO - yC)));
        }
      }}
    />
  );
}
