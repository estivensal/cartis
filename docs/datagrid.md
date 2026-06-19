# DataGrid recipes

`DataGrid` is the pre-assembled, styled grid built on `useTable`. Every feature
is opt-in via a prop — the defaults give you a plain sortable table. Import
`"@cartis/react/styles.css"` (or `@cartis/react/datagrid` for the tree-shaken subpath).

```tsx
import { DataGrid, type ReactColumnDef } from "@cartis/react";
import "@cartis/react/styles.css";
```

## Columns

`ReactColumnDef<T>` = the core `ColumnDef<T>` (a discriminated union) plus React
render hooks. Three column shapes:

```ts
{ accessorKey: "revenue", header: "Revenue" }          // keyed — value typed as T["revenue"]
{ id: "full", accessorFn: (r) => `${r.a} ${r.b}`, header: "Name" } // computed
{ id: "actions", header: "", cell: ({ row }) => <RowMenu row={row} /> }  // display-only
```

Common fields (all optional): `sortable`, `align`, `sortType`, `nulls`,
`width`/`minWidth`/`maxWidth`, `pin`, `filter`, `aggregate`, `editable`,
`hidden`, `enableSearch`, `meta`.

React render hooks:

```ts
{
  accessorKey: "pnl",
  header: "P&L",
  align: "right",
  cell: ({ value, row }) => <span>{fmt(value)}</span>,        // body cell
  headerCell: () => <abbr title="Profit & Loss">P&L</abbr>,    // custom header
  footer: ({ value }) => <strong>{fmt(value)}</strong>,        // aggregate cell
  cellStyle: ({ value }) => ({ color: value < 0 ? "red" : "" }),// conditional format
  cellClassName: ({ value }) => (value < 0 ? "neg" : undefined),
  editType: "select",                                          // when editable
  editOptions: [{ label: "Open", value: "open" }],
}
```

## Sorting

On by default per-column via `sortable: true`. Click cycles asc → desc → off;
shift-click adds a column to the multi-sort priority list.

## Selection

```tsx
<DataGrid data={rows} columns={cols} selectable />
```

Adds a leading checkbox column and a selection bar (with select-all-filtered).
Read selection off the instance via `onTableReady` if you need it externally.

## Global search & per-column filters

```tsx
<DataGrid data={rows} columns={cols} searchable filterable filtersOpen />
```

- `searchable` — toolbar search box over all searchable columns.
- `filterable` — a "Filters" toggle + a filter row. A column is filterable when
  its def has `filter`. Built-in kinds: `text | number | select | date |
  boolean`, or a custom `(value, filterValue, row) => boolean` predicate.

```ts
{ accessorKey: "status", header: "Status", filter: "select" }   // faceted dropdown
{ accessorKey: "revenue", header: "Revenue", filter: "number" } // [min, max] range
```

## Grouping, aggregation & footer

```tsx
<DataGrid
  data={rows}
  columns={[
    { accessorKey: "sector", header: "Sector" },
    { accessorKey: "revenue", header: "Revenue", aggregate: "sum", align: "right" },
    { accessorKey: "margin", header: "Margin", aggregate: "avg", align: "right" },
  ]}
  groupable          // "Group" menu + group pills
  groupBy={["sector"]} // initial grouping
  showFooter         // grand-total row
/>
```

`aggregate` accepts `sum | avg | min | max | count | uniqueCount | first`, or a
custom `(values, rows) => unknown` reducer. Group rows and the footer both use it.

## Pinning, resize, reorder, visibility, density

```tsx
<DataGrid
  data={rows}
  columns={cols}     // set `pin: "left" | "right"` on a column to freeze it
  resizable          // drag edges; double-click auto-fits
  reorderable        // drag headers
  columnMenu         // show/hide columns
  densityMenu        // compact / normal / comfortable
  density="compact"
/>
```

## Inline editing

```tsx
<DataGrid
  data={rows}
  columns={[{ accessorKey: "qty", header: "Qty", editable: true, editType: "number" }]}
  onCellEdit={({ row, column, value }) => save(row, column.id, value)}
/>
```

## Export & clipboard

```tsx
<DataGrid data={rows} columns={cols} exportable copyable />
```

`exportable` adds an Export menu (CSV / JSON over the current view + selection).
`copyable` copies selected (or all) rows as TSV on Ctrl/Cmd+C. For programmatic
export, use the core serializers:

```ts
import { toCSV, toJSON } from "@cartis/core";
toCSV(table.getRowModel(), table.getColumns());
```

## Keyboard navigation & range select

```tsx
<DataGrid data={rows} columns={cols} keyboardNav rangeSelect shortcuts />
```

- `keyboardNav` — arrow / Home / End / PageUp-Down cell movement + ARIA grid roles.
- `rangeSelect` — rectangular cell-range selection (drag, shift+arrows) + copy.
- `shortcuts` — a "?" help button + modal (pass `Shortcut[]` to customize).

## Master-detail (a chart inside a row)

```tsx
<DataGrid
  data={rows}
  columns={cols}
  renderRowDetail={(row) => (
    <LineChart data={row.history} x={(p) => p.t} series={[{ label: "px", value: (p) => p.px }]} />
  )}
/>
```

Adds an expander column; the panel renders under the row.

## Tree data

```tsx
<DataGrid data={roots} columns={cols} getSubRows={(row) => row.children} />
```

Renders indented, expandable rows.

## Context menu & row reorder

```tsx
<DataGrid
  data={rows}
  columns={cols}
  rowContextMenu={(row) => [
    { label: "Open", onSelect: () => open(row) },
    { label: "Delete", onSelect: () => del(row), danger: true },
  ]}
  onRowReorder={(movedId, toIndex) => reorder(movedId, toIndex)}
/>
```

## Live (high-frequency) mode

```tsx
<DataGrid
  data={rows}
  columns={cols}
  live              // each row subscribes to its own id — only changed rows re-render
  flashOnChange     // flash cells green/red on value change
  onTableReady={(table) => stream.on("tick", (t) => table.enqueue({ update: [t] }, { silent: true }))}
/>
```

See [High-frequency updates](high-frequency-updates.md) for the full streaming model.

## Pagination

```tsx
<DataGrid data={rows} columns={cols} pageSize={25} pageSizeOptions={[25, 50, 100]} />
```

## Full prop reference

`data`, `columns`, `pageSize`, `getRowId`, `selectable`, `searchable`,
`filterable`, `filtersOpen`, `resizable`, `reorderable`, `density`,
`densityMenu`, `showFooter`, `columnMenu`, `groupable`, `groupBy`, `exportable`,
`shortcuts`, `copyable`, `live`, `flashOnChange`, `keyboardNav`, `rangeSelect`,
`pageSizeOptions`, `onCellEdit`, `onRowClick`, `renderRowDetail`, `getSubRows`,
`rowContextMenu`, `onRowReorder`, `onTableReady`, `searchPlaceholder`,
`emptyMessage`, `className`.
