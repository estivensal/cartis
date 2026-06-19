# High-frequency updates

Financial UIs push thousands of updates per second — price ticks, order-book
deltas, P&L recalcs. Re-running filter→sort→paginate and re-rendering the whole
grid on every tick doesn't scale. The engine separates two update channels:

- **Global updates** re-derive the row model (filter/sort/paginate) and notify
  every subscriber. Use for structural changes (a row added/removed, a sort).
- **Silent updates** mutate row values in place and notify _only_ that row's
  per-row subscribers — no re-derivation, no global re-render. This is the
  high-frequency path: a tick repaints just the changed row's cells.

## Transactions

```ts
import type { RowTransaction } from "@cartis/core";

const tx: RowTransaction<Quote> = {
  update: [{ id: "AAPL", last: 184.21 }], // Partial<T>[] matched by id
  add: [newRow], // T[]
  remove: ["DELISTED"], // RowId[]
};

table.applyTransaction(tx); // global by default (re-sorts, re-renders)
table.applyTransaction(tx, { silent: true }); // per-row only — the HFT path
```

`applyTransaction` defaults to a **global** update; pass `{ silent: true }` to
take the high-frequency path.

## Coalescing with `enqueue`

A burst of ticks within one frame should paint once. `enqueue` queues
transactions and flushes them coalesced **once per animation frame**:

```ts
socket.on("tick", (t) => table.enqueue({ update: [{ id: t.symbol, last: t.price }] }));
// `enqueue` is silent by default. Call table.flush() to apply immediately.
```

Hundreds of `enqueue` calls between frames collapse into a single `flush`, so the
DOM updates at most at display refresh rate regardless of feed velocity.

## Per-row subscriptions

Each row subscribes to its own id, so only the rows that actually changed
re-render:

```ts
table.subscribeRow("AAPL", () => repaintRow("AAPL"));
const row = table.getRowById("AAPL"); // O(1) lookup
```

In React, `useRowData` wraps this in `useSyncExternalStore`:

```tsx
import { useRowData } from "@cartis/react";

function PriceCell({ table, id }: { table: TableInstance<Quote>; id: RowId }) {
  const row = useRowData(table, id); // re-renders only when THIS row changes
  return <span>{row?.last}</span>;
}
```

## Live mode in `DataGrid`

`DataGrid` wires all of this up with two props:

```tsx
<DataGrid
  data={rows}
  columns={cols}
  live // each row subscribes to its own id (silent updates re-render one row)
  flashOnChange // flash cells green/red when a value changes
  onTableReady={(table) => {
    feed.on("tick", (t) =>
      table.enqueue({ update: [{ id: t.symbol, last: t.price, chg: t.chg }] })
    );
    return () => feed.off("tick");
  }}
/>
```

`onTableReady` hands you the underlying `TableInstance` so you can stream
`enqueue` updates from a WebSocket / EventSource. `live` makes each row its own
subscriber; `flashOnChange` adds the directional cell flash.

## Choosing a channel

| Change                                  | Channel           | API                                                     |
| --------------------------------------- | ----------------- | ------------------------------------------------------- |
| Price/value tick (no reorder)           | silent, coalesced | `enqueue` (or `applyTransaction(tx, { silent: true })`) |
| Row added / removed                     | global            | `applyTransaction({ add }/{ remove })`                  |
| Should the grid re-sort on this update? | global            | `applyTransaction(tx)` (silent: false)                  |

> A silent update does **not** re-sort. If a streamed value feeds the active
> sort and you want rows to reorder live, apply it globally (or periodically
> apply a global no-op to re-sort).
