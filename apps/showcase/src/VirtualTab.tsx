import { useMemo, useRef } from "react";
import { useTable, type ReactColumnDef } from "@cartis/react";
import { useVirtualRows } from "@cartis/react/virtual";
import { toCSV, formatCurrency } from "@cartis/core";

interface Trade {
  id: number;
  ticker: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  desk: string;
}

const TICKERS = ["MSYS", "VANG", "AXHC", "APLX", "SLRE", "NXCP", "CTDR", "QNTB"];
const DESKS = ["EQ-NY", "EQ-LDN", "FI-NY", "DERIV", "PB"];

// 50k synthetic trades — well beyond what you'd ever paginate through, the
// case row virtualization exists for. Generated deterministically (no Math.random).
function buildTrades(n: number): Trade[] {
  const rows: Trade[] = [];
  for (let i = 0; i < n; i++) {
    rows.push({
      id: i + 1,
      ticker: TICKERS[i % TICKERS.length] as string,
      side: i % 2 === 0 ? "BUY" : "SELL",
      qty: ((i * 37) % 900) + 100,
      price: 20 + ((i * 13) % 4000) / 10,
      desk: DESKS[i % DESKS.length] as string,
    });
  }
  return rows;
}

const COLUMNS: ReactColumnDef<Trade>[] = [
  { accessorKey: "id", header: "#", sortable: true, align: "right" },
  { accessorKey: "ticker", header: "Ticker", sortable: true },
  { accessorKey: "side", header: "Side", sortable: true },
  { accessorKey: "qty", header: "Qty", sortable: true, align: "right" },
  {
    accessorKey: "price",
    header: "Price",
    sortable: true,
    align: "right",
    cell: ({ value }) => formatCurrency(value as number),
  },
  { accessorKey: "desk", header: "Desk", sortable: true },
];

const ROW_HEIGHT = 32;

export function VirtualTab() {
  const data = useMemo(() => buildTrades(50_000), []);
  const table = useTable<Trade>({ data, columns: COLUMNS, pageSize: 0 });
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const rows = table.getRowModel(); // full sorted+filtered array (no paging)
  const v = useVirtualRows({
    count: rows.length,
    rowHeight: ROW_HEIGHT,
    scrollRef,
  });
  const cols = table.getColumns();
  const sort = table.getState().sort;

  const exportCsv = () => {
    const csv = toCSV(table.getRowModel(), table.getColumns());
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "trades.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="charts__controls">
        <input
          className="vt__search"
          placeholder="filter 50k rows…"
          value={table.getState().query}
          onChange={(e) => table.setQuery(e.target.value)}
        />
        <button className="charts__toggle" onClick={exportCsv}>
          ↓ export CSV
        </button>
        <span className="charts__hint">
          {rows.length.toLocaleString()} rows · rendering {v.items.length} · shift-click a
          header for multi-sort
        </span>
      </div>

      <div className="vt">
        <div className="vt__head" role="row">
          {cols.map((col) => (
            <button
              key={col.id}
              className={"vt__th" + (col.align === "right" ? " vt__th--num" : "")}
              onClick={(e) => table.toggleSort(col.id, e.shiftKey)}
            >
              {col.header}
              {sortBadge(table.getSortBy(), col.id)}
            </button>
          ))}
        </div>

        <div className="vt__viewport" ref={scrollRef}>
          <div className="vt__spacer" style={{ height: v.totalSize }}>
            {v.items.map(({ index, start }) => {
              const row = rows[index];
              if (!row) return null;
              return (
                <div
                  key={table.getRowId(row)}
                  className="vt__row"
                  style={{ transform: `translateY(${start}px)`, height: ROW_HEIGHT }}
                >
                  {cols.map((col) => (
                    <span
                      key={col.id}
                      className={"vt__td" + (col.align === "right" ? " vt__td--num" : "")}
                    >
                      {String(col.getValue(row) ?? "")}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="demo-desc" style={{ marginTop: "0.75rem" }}>
        Single source: <code>useTable</code> sorts/filters the full 50k-row model;{" "}
        <code>useVirtualRows</code> windows it to the viewport. <code>sort</code> shown
        reflects the primary key: {sort ? `${sort.id} ${sort.dir}` : "none"}.
      </p>
    </div>
  );
}

function sortBadge(sortBy: { id: string; dir: string }[], colId: string) {
  const idx = sortBy.findIndex((s) => s.id === colId);
  if (idx === -1) return null;
  const arrow = sortBy[idx]!.dir === "asc" ? "↑" : "↓";
  // Show priority number when more than one key is active.
  return ` ${arrow}${sortBy.length > 1 ? idx + 1 : ""}`;
}
