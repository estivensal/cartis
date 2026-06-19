# Theming

Styling is **opt-in** and driven entirely by `--ct-*` CSS custom properties.
The headless layer (`useTable`, `@cartis/react/headless`) ships no CSS at all.

```tsx
import "@cartis/react/styles.css"; // required for the styled DataGrid + charts default look
```

## Light & dark out of the box

Light tokens live on `:root`; dark on `[data-theme="dark"]` (with a
`prefers-color-scheme: dark` fallback). Switch by toggling `data-theme` on any
ancestor:

```tsx
<div data-theme={dark ? "dark" : "light"}>
  <DataGrid … />
</div>
```

## The token set

All 27 tokens (override any of them to retheme):

**Surfaces & text** — `--ct-background`, `--ct-foreground`, `--ct-card`,
`--ct-card-foreground`, `--ct-popover`, `--ct-popover-foreground`,
`--ct-muted`, `--ct-muted-foreground`.

**Interactive** — `--ct-primary`, `--ct-primary-foreground`, `--ct-secondary`,
`--ct-secondary-foreground`, `--ct-accent`, `--ct-accent-foreground`,
`--ct-destructive`, `--ct-destructive-foreground`.

**Structure** — `--ct-border`, `--ct-input`, `--ct-ring`, `--ct-radius`.

**Typography** — `--ct-font-sans`, `--ct-font-mono`.

**Charts** — `--ct-chart-1` … `--ct-chart-5` (the default series color cycle).

## A custom theme

Override tokens on any scope — globally on `:root`, or locally on a wrapper:

```css
.brand-grid {
  --ct-primary: #6d28d9;
  --ct-ring: #6d28d9;
  --ct-radius: 10px;
  --ct-chart-1: #6d28d9;
  --ct-chart-2: #db2777;
  --ct-font-sans: "Inter", system-ui, sans-serif;
}
```

```tsx
<div className="brand-grid">
  <DataGrid … />
</div>
```

## Charts & theming

SVG charts reference the `var(--ct-chart-*)` tokens directly, so they re-theme
for free when tokens change. Canvas can't read `var()` — the renderer resolves
the tokens via `getComputedStyle` at draw time and redraws on theme change, so
both renderers stay in sync. Exported images (`exportChartPNG`/`SVG`) inline the
resolved tokens so they render standalone with the theme intact.

Per-series colors override the cycle:

```tsx
series={[{ label: "Revenue", value: (r) => r.rev, color: "var(--ct-chart-3)" }]}
```

## Conditional cell formatting

For data-driven cell colors (heatmaps, P&L), combine `cellStyle` with the chart
color scales re-exported from `@cartis/react`:

```tsx
import { divergingScale } from "@cartis/react";

// divergingScale(neg, mid, pos, domain, center = 0)
const color = divergingScale("#dc2626", "#fafafa", "#16a34a", [-100, 100]);

const col: ReactColumnDef<Row> = {
  accessorKey: "pnl",
  header: "P&L",
  cellStyle: ({ value }) => ({ background: color(value as number) }),
};
```
