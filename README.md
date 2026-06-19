# @cartis/grid

Headless-first, framework-agnostic tables and charts for data-dense applications
(financial dashboards, analytics, anything that models or graphs data).

> **Status:** Phases 1–7 complete (`v0.1.0`). Table engine, React bindings,
> styled DataGrid, hand-rolled SVG **and** Canvas charts, virtualization,
> HFT streaming, and the full release-readiness pass (CI, bundle budget,
> SSR-safety, docs) — all real and working. See [Roadmap](#roadmap) and the
> [guides in `docs/`](docs/).

---

## Why

Most data-grid libraries force a choice: take their markup and styles wholesale,
or rebuild everything yourself. This one is **headless-first** — the library owns
the _logic and state_ (sorting, filtering, pagination, selection, scale math) and
nothing else. You compose your own UI, or drop in the pre-assembled `DataGrid`.

Design goals:

- **Near-zero runtime dependencies.** The core is hand-rolled vanilla TypeScript;
  the React package's only dependency is the core. No Recharts, no icon library,
  no Tailwind, no UI kit.
- **Framework-agnostic core.** The engine (`@cartis/core`) knows nothing about React
  or the DOM. React bindings live in a thin adapter; Vue/Svelte/vanilla adapters
  can be added later without touching the logic. (This is the TanStack model:
  one core, many tiny bindings.)
- **Production correctness for financial data.** Deterministic stable sort,
  explicit null/NaN ordering, O(1) "select all filtered" that survives filter
  changes, virtualization-ready row models.

---

## Architecture

```
@cartis/react        React adapter — useTable hook, headless primitives, styled
   │              DataGrid, SVG/Canvas charts, row virtualization, styles.css.
   │              Subpaths: /headless  /datagrid  /charts  /virtual  /styles.css
   ▼
@cartis/core         Pure TS engine — table store + selectors, comparator policy,
                  selection model, formatters, CSV/JSON export, and chart math.
                  Zero dependencies, no React, no DOM.
                  Subpaths: .  /chart
```

Two published packages (not four): the framework-agnostic split collapses the
old layered idea into a **core engine** + a **React adapter** with tree-shakeable
subpath entries. This mirrors `@tanstack/table-core` + `@tanstack/react-table`.

### Monorepo layout

```
packages/core      @cartis/core   — the engine (zero deps)
packages/react     @cartis/react  — React bindings + headless primitives + DataGrid
apps/showcase      demo app that consumes the packages (dogfood)
```

---

## Quick start

```bash
pnpm install
pnpm dev          # showcase against package SOURCE (instant cross-package HMR)
pnpm test         # core unit tests (vitest)
pnpm typecheck    # strict type-check across the workspace
pnpm build        # build @cartis/core then @cartis/react (ESM + CJS + .d.ts)
```

### Using the styled DataGrid

```tsx
import { DataGrid, type ReactColumnDef } from "@cartis/react";
import "@cartis/react/styles.css";

const columns: ReactColumnDef<Company>[] = [
  { accessorKey: "name", header: "Company", sortable: true },
  {
    accessorKey: "revenue",
    header: "Revenue",
    sortable: true,
    align: "right",
    cell: ({ value }) => `$${value}M`,
  },
  { accessorKey: "status", header: "Status", cell: ({ value }) => <StatusBadge status={value} /> },
];

<DataGrid data={companies} columns={columns} pageSize={10} selectable />;
```

### Using the headless hook (own every pixel)

```tsx
import { useTable } from "@cartis/react";

const table = useTable({ data: companies, columns, pageSize: 10 });

table.getPageRows(); // current page (filtered + sorted), referentially stable
table.getRowModel(); // full filtered + sorted set (the virtualization entry point)
table.getState().sort; // primary key: { id, dir } | null
table.setSort("revenue"); // tri-state: asc → desc → off (replaces any multi-sort)
table.setQuery("q"); // filter + reset to page 0
table.toggleRow(id); // selection

// Multi-sort: cycle a column within the priority list (e.g. on shift-click).
table.toggleSort("revenue", /* additive */ true);
table.getSortBy(); // SortState[] — full ordered key list (primary first)
```

You render the markup — see `apps/showcase/src/App.tsx` (`RawTable`) for a fully
custom table sharing zero CSS with `DataGrid`, driven by the same hook.

### Charts (hand-rolled SVG + Canvas, no Recharts)

```tsx
import { LineChart, AreaChart, BarChart } from "@cartis/react/charts";
import "@cartis/react/styles.css";

<LineChart
  data={trend}
  x={(r) => r.month}
  series={[{ label: "AAPL", value: (r) => r.aapl }]}
  renderer="svg" // or "canvas" for very dense series
  curve="monotone" // Fritsch–Carlson — smooth, no overshoot
/>;
```

Both renderers consume the **same** framework-agnostic math from `@cartis/core/chart`
(`scaleLinear`/`scaleLog`/`scaleBand`, Heckbert `niceTicks`, and abstract
geometry builders). SVG references `var(--ct-chart-*)` so it re-themes for free;
Canvas resolves the tokens via `getComputedStyle` and redraws on theme change.

### Row virtualization (50k+ rows)

```tsx
import { useVirtualRows } from "@cartis/react/virtual";

const rows = table.getRowModel(); // full sorted+filtered array
const v = useVirtualRows({ count: rows.length, rowHeight: 32, scrollRef });
// render only v.items; size an inner spacer to v.totalSize
```

Fixed-height windowing over the stable row model — no re-derivation, headless
(no markup/CSS). See `apps/showcase` → **Virtual + Export** tab.

### Export

```ts
import { toCSV, toJSON } from "@cartis/core";

toCSV(table.getRowModel(), table.getColumns()); // RFC 4180; display columns skipped
toJSON(table.getRowModel(), table.getColumns(), { indent: 2 });
```

Pure string serializers over the current row model + columns — pass the table's
filtered/sorted output to export exactly what the user sees.

### Column definitions

Plain data objects, framework-neutral, strongly typed via a discriminated union:

```ts
type ColumnDef<T> =
  | { accessorKey: keyof T; header: string; sortable?: boolean; align?; sortType?; nulls?; meta? }
  | { id: string; accessorFn: (row: T) => unknown; header: string; ... }  // computed
  | { id: string; header: string; ... };                                  // display-only
```

The React `cell` renderer (`ReactColumnDef<T>`) is added in the adapter — core
never sees JSX, which is what keeps it framework-agnostic. `meta` is an escape
hatch for renderer hints, export formats, etc.

---

## Theming

Styling is opt-in (`import "@cartis/react/styles.css"`) and driven entirely by
`--ct-*` CSS custom properties. **Light and Dark ship out of the box:** Light on
`:root`, Dark via `[data-theme="dark"]` (with a `prefers-color-scheme` fallback).
Switch by toggling `data-theme` on any ancestor, or override individual tokens
for a custom theme. The headless primitives ship **no** CSS at all.

---

## Roadmap

| Phase | Scope                                                                                                                                                                                                                                                                                                                                                                  | Status  |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1     | Monorepo, core engine, React bindings, styled DataGrid, tests                                                                                                                                                                                                                                                                                                          | ✅ done |
| 2     | Hand-rolled chart math (`@cartis/core/chart`) + SVG **and** Canvas renderers (`@cartis/react/charts`)                                                                                                                                                                                                                                                                  | ✅ done |
| 3     | Row virtualization (`@cartis/react/virtual`), CSV/JSON export (`@cartis/core`), multi-sort                                                                                                                                                                                                                                                                             | ✅ done |
| 4     | Continuous/time x-axis, zoom/pan, annotations, dual-axis, candlestick, scatter/bubble, sparklines, LTTB downsampling, color scales, headless `useChartLayout`, animations, a11y, image export                                                                                                                                                                          | ✅ done |
| 5     | DataGrid: per-column filters (+facets), column pin/resize/reorder/visibility, grouping + aggregation + footer totals, inline editing, server/manual mode, conditional formatting + clipboard                                                                                                                                                                           | ✅ done |
| 6     | HFT streaming (transactional/coalesced/per-row), `createColumnHelper`, controlled state + persistence, React tests; master-detail (chart-in-row), tree data, keyboard/range select, column virtualization, row reorder, context menu, auto-fit; combo/pie/heatmap charts, brush, legend-toggle, data labels, thresholds, error bars/bands, streaming, synced crosshair | ✅ done |
| 7     | Release-readiness: CI, `size-limit` bundle budget, SSR-safety audit, canvas/SVG parity, expanded React tests, packaging metadata, `docs/` guides + API reference                                                                                                                                                                                                       | ✅ done |

> Published under the `@cartis` scope — `@cartis/core` + `@cartis/react`.

---

## Documentation

| Guide                                                    | What it covers                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Getting started](docs/getting-started.md)               | Install, first DataGrid, first chart                                      |
| [Headless usage](docs/headless.md)                       | `useTable`, the core store, building custom UI                            |
| [DataGrid recipes](docs/datagrid.md)                     | Filters, grouping, pinning, editing, master-detail, tree, selection       |
| [Charts](docs/charts.md)                                 | Every chart type + shared options (zoom, stacking, legend, labels, bands) |
| [High-frequency updates](docs/high-frequency-updates.md) | Transactions, rAF coalescing, per-row subscriptions, live grid            |
| [Theming](docs/theming.md)                               | `--ct-*` tokens, light/dark, custom themes, canvas re-theming             |
| [SSR / RSC](docs/ssr.md)                                 | `"use client"` boundaries, why import is server-safe                      |
| [API reference](docs/api-reference.md)                   | Exhaustive export list per package + subpath                              |

---

## Requirements

Node 18+, pnpm. React 18+ is a peer dependency of `@cartis/react`.
