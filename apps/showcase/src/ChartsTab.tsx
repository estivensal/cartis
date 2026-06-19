import { useEffect, useRef, useState } from "react";
import {
  LineChart,
  AreaChart,
  BarChart,
  CandlestickChart,
  ScatterChart,
  ComboChart,
  PieChart,
  HeatmapChart,
  Brush,
  Sparkline,
  type ChartRenderer,
} from "@cartis/react/charts";
import { formatCurrency, formatPercent } from "@cartis/core";
import { COMPANIES, type Company } from "./data";

const BY_REVENUE = [...COMPANIES].sort((a, b) => b.revenue - a.revenue);

// ── Continuous TIME series (daily price) for time-axis / zoom / candlestick ──
const DAY = 86_400_000;
const T0 = Date.UTC(2024, 0, 1);
interface Bar {
  t: Date;
  o: number;
  h: number;
  l: number;
  c: number;
}
const OHLC: Bar[] = (() => {
  const out: Bar[] = [];
  let prev = 100;
  for (let i = 0; i < 60; i++) {
    // Deterministic pseudo-random walk (no Math.random).
    const drift = Math.sin(i / 5) * 4 + Math.cos(i / 11) * 3;
    const o = prev;
    const c = Math.max(10, o + drift);
    const h = Math.max(o, c) + Math.abs(Math.sin(i)) * 2;
    const l = Math.min(o, c) - Math.abs(Math.cos(i)) * 2;
    out.push({ t: new Date(T0 + i * DAY), o, h, l, c });
    prev = c;
  }
  return out;
})();
const fmtUsd = (v: number) => formatCurrency(v);

// A synthetic 24-month revenue trajectory per top company (deterministic).
const MONTHS = Array.from(
  { length: 24 },
  (_, i) => `2024-${String((i % 12) + 1).padStart(2, "0")}`
);
function trajectory(base: number, growthPct: number): number[] {
  const monthly = growthPct / 100 / 12;
  return MONTHS.map((_, i) => Math.max(50, Math.round(base * (1 + monthly) ** (i - 23))));
}
const TOP3 = BY_REVENUE.slice(0, 3);
const TREND = MONTHS.map((month, i) => {
  const row: Record<string, number | string> = { month };
  for (const c of TOP3) row[c.ticker] = trajectory(c.revenue, c.growth)[i] as number;
  return row;
});
type TrendRow = (typeof TREND)[number];

const trendSeries = TOP3.map((c) => ({
  label: c.ticker,
  value: (r: TrendRow) => r[c.ticker] as number,
}));
const usdCompact = (v: number) => formatCurrency(v * 1_000_000, { compact: true });
const shortMonth = (m: string) => m.slice(2); // "2024-03" → "24-03"

const BY_REV5 = BY_REVENUE.slice(0, 5);
const HEAT = COMPANIES.slice(0, 12).flatMap((c) => [
  { x: "Rev", y: c.ticker, v: c.revenue },
  { x: "Margin", y: c.ticker, v: c.margin * 50 },
  { x: "YoY", y: c.ticker, v: (c.growth + 15) * 30 },
]);

export function ChartsTab() {
  const [renderer, setRenderer] = useState<ChartRenderer>("svg");
  // Brush-controlled window into the trend series.
  const [win, setWin] = useState<[number, number]>([0, TREND.length - 1]);
  // Synced crosshair across the two dashboard charts.
  const [hover, setHover] = useState<number | null>(null);
  // Streaming: a rolling window of points appended on an interval.
  const [stream, setStream] = useState<{ t: number; v: number }[]>(() =>
    Array.from({ length: 40 }, (_, i) => ({ t: i, v: 100 }))
  );
  const last = useRef(100);
  useEffect(() => {
    const iv = setInterval(() => {
      last.current = Math.max(20, last.current + (Math.random() - 0.5) * 8);
      setStream((prev) => [
        ...prev.slice(-39),
        { t: (prev[prev.length - 1]?.t ?? 0) + 1, v: Math.round(last.current * 10) / 10 },
      ]);
    }, 400);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="charts">
      <div className="charts__controls">
        <span className="charts__label">renderer</span>
        {(["svg", "canvas"] as const).map((r) => (
          <button
            key={r}
            className={"charts__toggle" + (renderer === r ? " charts__toggle--on" : "")}
            onClick={() => setRenderer(r)}
          >
            {r}
          </button>
        ))}
        <span className="charts__hint">
          click legend items to toggle series · same <code>@cartis/core/chart</code> math, both
          renderers
        </span>
      </div>

      <div className="panel">
        <div className="panel__title">
          Combo · grouped bars + line on a right axis (one component)
        </div>
        <ComboChart<Company>
          data={BY_REVENUE.slice(0, 8)}
          x={(c) => c.ticker}
          renderer={renderer}
          height={280}
          formatValue={(v) => `$${v}M`}
          formatValueRight={(v) => `${v}%`}
          yAxisLabel="Revenue ($M)"
          yAxisLabelRight="Margin (%)"
          marks={[
            { type: "bar", label: "Revenue", value: (c) => c.revenue },
            {
              type: "line",
              label: "Margin",
              value: (c) => c.margin,
              axis: "right",
              color: "var(--ct-chart-3)",
            },
          ]}
        />
      </div>

      <div className="charts__row">
        <div className="panel">
          <div className="panel__title">Pie / donut · revenue share (top 5)</div>
          <PieChart<Company>
            data={BY_REV5}
            value={(c) => c.revenue}
            label={(c) => c.ticker}
            donut={0.55}
            width={300}
            height={220}
            formatValue={(v) => formatCurrency(v * 1_000_000, { compact: true })}
          />
        </div>
        <div className="panel">
          <div className="panel__title">Heatmap · normalized metrics (color scale)</div>
          <HeatmapChart
            data={HEAT}
            x={(d) => d.x}
            y={(d) => d.y}
            value={(d) => d.v}
            width={320}
            height={300}
            formatValue={(v) => v.toFixed(0)}
          />
        </div>
      </div>

      <div className="panel">
        <div className="panel__title">
          Brush overview · drag the window to zoom the line above it
        </div>
        <LineChart<TrendRow>
          data={TREND.slice(win[0], win[1] + 1)}
          x={(r) => r.month as string}
          series={trendSeries}
          height={220}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
        />
        <Brush<TrendRow>
          data={TREND}
          value={(r) => Number(r[TOP3[0]!.ticker])}
          range={win}
          onChange={setWin}
          width={760}
          height={56}
        />
      </div>

      <div className="panel">
        <div className="panel__title">
          Synced crosshair · hover either chart (controlled hoveredIndex)
        </div>
        <LineChart<TrendRow>
          data={TREND}
          x={(r) => r.month as string}
          series={[trendSeries[0]!]}
          height={150}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
          hoveredIndex={hover}
          onHover={setHover}
        />
        <LineChart<TrendRow>
          data={TREND}
          x={(r) => r.month as string}
          series={[trendSeries[1]!]}
          height={150}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
          hoveredIndex={hover}
          onHover={setHover}
        />
      </div>

      <div className="panel">
        <div className="panel__title">
          Streaming · rolling 40-point window, appended every 400ms
        </div>
        <AreaChart
          data={stream}
          x={(d) => String(d.t)}
          series={[{ label: "Signal", value: (d) => d.v }]}
          height={200}
          renderer={renderer}
          showXAxis={false}
          tooltip={false}
        />
      </div>

      <div className="panel">
        <div className="panel__title">
          Time axis · zoom (wheel / drag, double-click reset) · annotations · responsive
        </div>
        <LineChart<Bar>
          data={OHLC}
          x={(b) => b.t}
          series={[{ label: "Close", value: (b) => b.c }]}
          height={300}
          renderer={renderer}
          zoomable
          animate
          formatValue={fmtUsd}
          annotations={[
            { kind: "yLine", value: 110, label: "target", dashed: true },
            { kind: "yBand", from: 95, to: 105, label: "fair value" },
          ]}
        />
      </div>

      <div className="panel">
        <div className="panel__title">Candlestick / OHLC · {OHLC.length} sessions (zoomable)</div>
        <CandlestickChart<Bar>
          data={OHLC}
          x={(b) => b.t}
          open={(b) => b.o}
          high={(b) => b.h}
          low={(b) => b.l}
          close={(b) => b.c}
          height={300}
          renderer={renderer}
          zoomable
          formatValue={fmtUsd}
        />
      </div>

      <div className="panel">
        <div className="panel__title">Scatter / bubble · revenue × margin, sized by headcount</div>
        <ScatterChart<Company>
          data={COMPANIES}
          x={(c) => c.revenue}
          xType="linear"
          series={[{ label: "Companies", value: (c) => c.margin, size: (c) => c.employees }]}
          height={300}
          renderer={renderer}
          xAxisLabel="Revenue ($M)"
          yAxisLabel="Margin (%)"
          formatX={(v) => `$${Math.round(Number(v))}`}
          formatValue={(v) => `${v}%`}
        />
      </div>

      <div className="panel">
        <div className="panel__title">Sparklines · inline, axis-less (great in table cells)</div>
        <div className="sparks">
          {TOP3.map((c) => (
            <div key={c.ticker} className="sparks__row">
              <span className="sparks__label">{c.ticker}</span>
              <Sparkline
                data={trajectory(c.revenue, c.growth)}
                area
                showLast
                width={140}
                height={28}
              />
              <span className="sparks__val">{usdCompact(c.revenue)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel__title">Line · axis titles + formatted x/y + monotone curve</div>
        <LineChart<TrendRow>
          data={TREND}
          x={(r) => r.month as string}
          series={trendSeries}
          width={760}
          height={300}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
          xAxisLabel="Month"
          yAxisLabel="Revenue"
        />
      </div>

      <div className="panel">
        <div className="panel__title">Area · stacked + legend on the right</div>
        <AreaChart<TrendRow>
          data={TREND}
          x={(r) => r.month as string}
          series={trendSeries}
          stacked
          legendPosition="right"
          width={760}
          height={280}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
        />
      </div>

      <div className="panel">
        <div className="panel__title">
          Bar · dual y-axis (revenue left, margin right) + custom tooltip
        </div>
        <BarChart<Company>
          data={BY_REVENUE.slice(0, 8)}
          x={(c) => c.ticker}
          series={[
            { label: "Revenue", value: (c) => c.revenue, axis: "left" },
            { label: "Margin", value: (c) => c.margin, axis: "right", color: "var(--ct-chart-3)" },
          ]}
          width={760}
          height={280}
          renderer={renderer}
          formatValue={(v) => `$${v}M`}
          formatValueRight={(v) => `${v}%`}
          yAxisLabel="Revenue ($M)"
          yAxisLabelRight="Margin (%)"
          renderTooltip={({ label, series }) => (
            <div>
              <div className="ct-chart__tooltip-title">{label}</div>
              {series.map((s) => (
                <div key={s.label} className="ct-chart__tooltip-row">
                  <span className="ct-chart__tooltip-swatch" style={{ background: s.color }} />
                  <span className="ct-chart__tooltip-label">{s.label}</span>
                  <span className="ct-chart__tooltip-value">{s.formatted}</span>
                </div>
              ))}
            </div>
          )}
        />
      </div>

      <div className="panel">
        <div className="panel__title">Bar · stacked revenue by month</div>
        <BarChart<TrendRow>
          data={TREND.filter((_, i) => i % 3 === 0)}
          x={(r) => r.month as string}
          series={trendSeries}
          stacked
          width={760}
          height={260}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
        />
      </div>

      <div className="panel">
        <div className="panel__title">Line · logarithmic y-axis</div>
        <LineChart<TrendRow>
          data={TREND}
          x={(r) => r.month as string}
          series={trendSeries}
          yScale="log"
          width={760}
          height={260}
          renderer={renderer}
          formatValue={usdCompact}
          formatX={shortMonth}
        />
      </div>

      <div className="panel">
        <div className="panel__title">Bar · YoY growth, diverging (negatives below zero)</div>
        <BarChart<Company>
          data={BY_REVENUE.slice(0, 12)}
          x={(c) => c.ticker}
          series={[{ label: "YoY growth", value: (c) => c.growth }]}
          width={760}
          height={220}
          renderer={renderer}
          showLegend={false}
          formatValue={(v) => formatPercent(v, { scaled: true, signed: true })}
        />
      </div>
    </div>
  );
}
