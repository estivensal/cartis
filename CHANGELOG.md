# Changelog

All notable changes to `@cartis/core` and `@cartis/react`. Format loosely follows
[Keep a Changelog](https://keepachangelog.com/); the library is pre-1.0, so minor
versions may include breaking changes until 1.0.

## 0.1.1

Maintenance release — no public API or runtime behavior changes.

- Tooling: ESLint (flat config) + Prettier, split CI checks (`lint`/`typecheck`/`test`/`build`),
  GitHub Pages deploy for the showcase, `prepublishOnly` test gate.
- Internal: codebase-wide formatting pass and a few behavior-neutral refactors.

## 0.1.0

First pre-release. Everything below ships in this version.

### `@cartis/core` (engine — zero deps, no React/DOM)

- **Table:** `createTable` store (state + memoized filter→sort→paginate selectors),
  discriminated `ColumnDef` union, stable comparator policy (nulls-last, id tiebreak),
  multi-sort, 3-regime selection (incl. O(1) select-all-filtered), formatters.
- **Per-column filtering** (`text/number/select/date/boolean/custom`) + faceting.
- **Aggregation** (`sum/avg/min/max/count/uniqueCount/first` + custom) and **grouping**
  (`buildGroupModel`) with footer totals.
- **Tree data** (`buildTreeModel`), **column state** (order/visibility/widths/pinning),
  **server/manual mode** (`onStateChange`, `rowCount`).
- **High-frequency updates:** `applyTransaction`, `enqueue` (rAF-coalesced), per-row
  `subscribeRow`/`getRowById`, silent mode.
- **State persistence:** `serializeTableState`/`applyTableState`/`encode`/`decode`.
- **`@cartis/core/chart`:** `scaleLinear/scaleLog/scaleTime/scaleBand`, `niceTicks`/`logTicks`/
  `timeTicks`, geometry (`linePoints`/`areaPoints`/`barRects`/`bandRects`/`monotoneSegments`),
  `stackSeries`, `lttb` downsampling, color scales (`sequential`/`diverging`).

### `@cartis/react` (bindings + styled components)

- **`useTable`** (`useSyncExternalStore`), `useRowData`, headless primitives, `createColumnHelper`,
  controlled `state` + `onStateChange`, `useTablePersistence`.
- **`DataGrid`:** unified toolbar (search/Group/Filters/Columns/Density/Export/shortcuts),
  per-column filter row, pinning, resize (+ auto-fit), reorder, visibility, grouping +
  aggregates + footer, inline editing, conditional formatting, clipboard, master-detail
  (chart-in-row), tree data, keyboard nav + range select, context menu, row reorder, live
  (HFT) mode + cell flash. All chrome opt-in.
- **Charts** (`@cartis/react/charts`, SVG + Canvas): Line/Area/Bar/Candlestick/Scatter/Pie/
  Heatmap/Combo, Sparkline, Brush; continuous/time x, zoom/pan, dual axis, log scale,
  stacking, annotations, legend toggle, data labels, thresholds, confidence bands, error
  bars, synced crosshair, animations, a11y, image export, headless `useChartLayout`.
- **Virtualization:** `useVirtualRows`, `useColumnVirtualizer`.

### Tooling

- React-layer tests (vitest + Testing Library); 135 tests total.
- CI (typecheck/test/build/size) and a `size-limit` bundle budget.
