# Headless usage

`@cartis/core` owns the *logic and state*; it knows nothing about React or the DOM.
`@cartis/react`'s `useTable` binds that store to React via `useSyncExternalStore`.
You render the markup — the hook gives you referentially-stable, memoized models.

## `useTable`

```tsx
import { useTable, type ReactColumnDef } from "@cartis/react";

const table = useTable({ data, columns, pageSize: 25 });
```

`UseTableOptions<T>` extends the core `TableOptions<T>` (minus `columns`, which
carries the React `cell`/`footer`/`cellStyle` extensions) and adds an optional
controlled `state`. The returned `TableInstance<T>` is the full API.

### Reading data

```ts
table.getPageRows();      // current page (filtered + sorted), stable identity
table.getRowModel();      // full filtered + sorted set — the virtualization entry point
table.getFilteredRows();  // filtered, pre-sort
table.getGridRows();      // flat render model: group headers + leaves (or page leaves)
table.getVisibleColumns();// left-pinned → center → right-pinned, in display order
table.getColumns();       // all resolved columns (for a columns/visibility menu)
table.getState();         // the full TableState snapshot
```

Every derived model is memoized (1-slot, `Object.is`) — calling `getRowModel()`
twice without an intervening state change returns the *same array reference*, so
it's safe to feed straight into virtualization or `React.memo`.

### Sorting

```ts
table.setSort("revenue");                 // tri-state: asc → desc → off (single column)
table.toggleSort("revenue", true);        // additive (shift-click) — cycle within the priority list
table.getSortBy();                        // SortState[] — ordered keys, primary first
table.setSortBy([{ id: "sector", dir: "asc" }, { id: "revenue", dir: "desc" }]);
```

### Filtering, paging, selection

```ts
table.setQuery("acme");                   // global search + reset to page 0
table.setColumnFilter("status", ["open"]); // per-column (shape depends on filter kind)
table.clearColumnFilters();

table.setPage(2);
table.setPageSize(50);

table.toggleRow(id);
table.toggleAllOnPage();
table.selectAllFiltered();                // O(1) — survives filter changes
table.getSelectedRowModel();
table.getSelectedCount();
```

### Column state

```ts
table.toggleColumnVisible("notes");
table.setColumnOrder(["name", "revenue", "status"]);
table.moveColumn("revenue", 0);
table.setColumnWidth("name", 240);
table.setColumnPin("name", "left");
```

### Grouping & expansion

```ts
table.setGroupBy(["sector"]);
table.toggleGroupColumn("sector");
table.toggleExpanded(groupKey);
table.getFooterAggregates();              // per-column rollups over filtered rows
```

## A minimal custom table

```tsx
function RawTable<T>({ data, columns }: { data: T[]; columns: ReactColumnDef<T>[] }) {
  const table = useTable({ data, columns, pageSize: 20 });
  const cols = table.getVisibleColumns();

  return (
    <table>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.id} onClick={() => c.sortable && table.setSort(c.id)}>
              {c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.getPageRows().map((row) => (
          <tr key={String(table.getRowId(row))}>
            {cols.map((c) => (
              <td key={c.id}>{String(c.getValue(row) ?? "")}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

This shares **zero CSS** with `DataGrid` — see `apps/showcase/src/App.tsx`
(`RawTable`) for a complete worked example.

## Headless primitives

If you want light structural components (correct table semantics, no styling),
`@cartis/react/headless` exports `Table`, `THead`, `TBody`, `TR`, `TH`, `TD`. They
ship no CSS.

## Controlled state & persistence

Pass a `state` snapshot to control any slice (sort/filters/columns/grouping/
paging); omitted slices stay internally managed. Pair it with `onStateChange`
(a core `TableOptions` callback) for server-side data, or use
`useTablePersistence` to round-trip state through `localStorage`/the URL:

```tsx
import { useTablePersistence } from "@cartis/react";

const { state, onStateChange } = useTablePersistence({ key: "trades-grid" });
const table = useTable({ data, columns, state, onStateChange });
```

## Using the store without React

`createTable(options)` returns the same `TableInstance` with a plain
`subscribe(listener)` contract — drive it from Vue, Svelte, or vanilla JS the
same way the React adapter does.

```ts
import { createTable } from "@cartis/core";

const table = createTable({ data, columns });
const unsub = table.subscribe(() => render(table.getPageRows()));
table.setSort("revenue");
```
