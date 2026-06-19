# API reference

Exhaustive export list per package and subpath, as of `v0.1.0`. Types are marked
_(type)_; everything else is a runtime value (function/component/hook).

---

## `@cartis/core`

The framework-agnostic engine. Zero dependencies, no React, no DOM.

### Store

- `createTable(options)` → `TableInstance<T>` — the table store.
- `TableInstance<T>` _(type)_ — full instance API: state (`getState`/`setState`/
  `subscribe`/`setOptions`/`getRowId`), HFT (`getRowById`/`applyTransaction`/
  `enqueue`/`flush`/`subscribeRow`), derived models (`getRowModel`/`getPageRows`/
  `getGridRows`/`getVisibleColumns`/`getColumns`/`getFooterAggregates`/
  `getFacetValues`/`getPageCount`/`getTotalRows`), and actions for sort, filter,
  paging, selection, column state, and grouping. See [headless](headless.md).
- `Listener`, `RowTransaction<T>`, `TransactionOptions` _(types)_.

### Columns

- `resolveColumn`, `resolveColumns`, `findColumn` — normalize column defs.
- `ColumnDef<T>` _(type)_ — discriminated union: `AccessorKeyColumn` |
  `AccessorFnColumn` | `DisplayColumn`. Common fields: `header`, `sortable`,
  `align`, `sortType`, `nulls`, `enableSearch`, `width`/`minWidth`/`maxWidth`,
  `pin`, `filter`, `aggregate`, `editable`, `hidden`, `meta`.
- `ResolvedColumn<T>` _(type)_ — a column after normalization (stable `id` +
  `getValue`).

### Selectors (pure functions over rows)

- `buildSearchIndex`, `filterRows`, `sortRows`, `paginate`, `pageCount`.

### Filtering, aggregation, grouping, tree

- `matchesColumnFilter`, `applyColumnFilters`, `distinctValues`.
- `aggregate`, `aggregateRow`.
- `buildGroupModel` → grouped render model; types `GridRow`, `LeafRow`,
  `GroupRow`, `GroupOptions`.
- `buildTreeModel`; type `TreeRow`.

### Comparator policy

- `isNil`, `makeComparator`, `makeFieldComparator`, `tiebreak`,
  `resolveSortType`.

### Selection

- `emptySelection`, `isSelected`, `toggleRow`, `setRowSelected`, `togglePage`,
  `allOnPageSelected`, `clearSelection`, `selectAllFiltered`, `selectAllRows`,
  `selectedCount`, `selectedRows`.

### State persistence

- `serializeTableState`, `applyTableState`, `encodeTableState`,
  `decodeTableState`; type `TableStateSnapshot`.

### Formatting

- `formatNumber`, `formatCurrency`, `formatPercent`, `formatCompact`; option
  types `NumberFormatOptions`, `CurrencyFormatOptions`, `PercentFormatOptions`.

### Export

- `toCSV`, `toJSON`; types `ExportColumn`, `CSVOptions`, `JSONExportOptions`.

### Memo

- `memo` — the 1-slot `Object.is` memoizer the derivation chain uses.

### Core types

`RowId`, `RowLike`, `SortDir`, `SortState`, `SortType`, `Align`, `NullsOrder`,
`SelectionState`, `TableState`, `TableOptions`, `InitialTableState`,
`ColumnFilter`, `ColumnFilterKind`, `FilterPredicate`, `AggFn`, `Aggregator`,
`Pin`, `ColumnPinning`.

---

## `@cartis/core/chart`

Framework-agnostic chart math. Zero deps, no DOM.

- **Scales:** `scaleLinear`, `scaleLog`, `scaleTime`, `scaleBand`; types
  `LinearScale`, `LogScale`, `BandScale`, `BandOptions`.
- **Ticks:** `niceNum`, `niceTicks`, `logTicks`, `tickDecimals`, `formatTick`;
  type `NiceTicks`. Time: `timeTicks`; type `TimeTicks`.
- **Geometry:** `linePoints`, `areaPoints`, `barRects`, `bandRects`,
  `monotoneSegments`; types `Point`, `Rect`, `BezierSegment`.
- **Stacking:** `stackSeries`, `stackedExtent`; type `StackBand`.
- **Downsampling:** `lttb`; type `XY`.
- **Color:** `lerpColor`, `sampleStops`, `sequentialScale`, `divergingScale`.

---

## `@cartis/react`

React bindings. Re-exports common core values (`createTable`, the formatters,
`sequentialScale`/`divergingScale`) so one import covers most needs.

### Table hook

- `useTable(options)` → `TableInstance<T>`; `useRowData(table, id)` → row | undefined.
- `createColumnHelper<T>()`; type `ColumnHelper<T>`.
- `useTablePersistence(options)`; type `PersistenceOptions`.
- Types: `CellContext`, `ReactColumnDef`, `UseTableOptions`, `EditType`.

### Headless primitives

- `Table`, `THead`, `TBody`, `TR`, `TH`, `TD`; types `TRProps`, `THProps`, `TDProps`.

### DataGrid

- `DataGrid`; types `DataGridProps`, `Density`, `CellEditContext`, `ExportFormat`.
  See [DataGrid recipes](datagrid.md).

### Virtualization

- `useVirtualRows`, `useColumnVirtualizer`.

### Re-exported from core

`createTable`, `formatNumber`, `formatCurrency`, `formatPercent`,
`formatCompact`, `sequentialScale`, `divergingScale`, and the core types
(`RowId`, `ColumnDef`, `TableInstance`, `TableState`, `GridRow`, …).

---

## `@cartis/react/headless`

`Table`, `THead`, `TBody`, `TR`, `TH`, `TD` and their prop types. No CSS.

## `@cartis/react/datagrid`

`DataGrid` plus the building blocks: `Menu`, `ShortcutsModal`, `useColumnResize`,
`useColumnReorder`, `useGridNavigation`, `ColumnFilterInput`, `EditableCell`,
`copyRowsToClipboard`, `FlashValue`; types `MenuProps`, `Shortcut`,
`ColumnReorder`, `GridNavigation`, `GridNavOptions`, `ColumnFilterInputProps`,
`CopyOptions`.

## `@cartis/react/charts`

- Components: `LineChart`, `AreaChart`, `BarChart`, `CandlestickChart`,
  `ScatterChart`, `Sparkline`, `PieChart`, `HeatmapChart`, `ComboChart`, `Brush`.
- Headless layout: `useChartLayout`, `computeLayout`; types `ChartLayout`,
  `AxisModel`, `AxisTick`, `SeriesLayout`, `ScaleFn`, `LayoutOptions`,
  `UseChartLayoutResult`.
- Image export: `exportChartSVG`, `exportChartPNG`.
- Shared types: `ChartRenderer`, `Curve`, `AxisScale`, `XType`, `YAxisSide`,
  `LegendPosition`, `ChartSeries`, `CartesianChartProps`, `TooltipContext`,
  `HoverDatum`, `Annotation`, `Padding`, plus each component's `*Props`.

## `@cartis/react/virtual`

`useVirtualRows`, `useColumnVirtualizer`; types `UseVirtualRowsOptions`,
`VirtualItem`, `VirtualRows`, `UseColumnVirtualizerOptions`, `VirtualColumn`,
`VirtualColumns`.

## `@cartis/react/styles.css`

The design-token stylesheet (light + dark). Opt-in. See [theming](theming.md).
