import { useEffect, useMemo, useRef } from "react";
import {
  DataGrid,
  createColumnHelper,
  formatCurrency,
  formatPercent,
  type TableInstance,
  type ReactColumnDef,
} from "@cartis/react";

interface Quote {
  id: number;
  symbol: string;
  bid: number;
  ask: number;
  last: number;
  changePct: number;
  volume: number;
}

const SYMBOLS = [
  "AAPL",
  "MSFT",
  "NVDA",
  "AMZN",
  "GOOGL",
  "META",
  "TSLA",
  "JPM",
  "V",
  "XOM",
  "UNH",
  "LLY",
  "WMT",
  "PG",
  "HD",
  "MA",
  "AVGO",
  "COST",
  "KO",
  "PEP",
];

function seed(): Quote[] {
  return SYMBOLS.map((symbol, i) => {
    const last = 50 + ((i * 37) % 400);
    return { id: i + 1, symbol, bid: last - 0.05, ask: last + 0.05, last, changePct: 0, volume: 0 };
  });
}

const col = createColumnHelper<Quote>();
const COLUMNS: ReactColumnDef<Quote>[] = [
  col.accessor("symbol", { header: "Symbol", sortable: true, width: 90, pin: "left" }),
  col.accessor("last", {
    header: "Last",
    sortable: true,
    align: "right",
    aggregate: "avg",
    cell: ({ value }) => formatCurrency(value), // value: number (inferred)
  }),
  col.accessor("bid", {
    header: "Bid",
    align: "right",
    cell: ({ value }) => formatCurrency(value),
  }),
  col.accessor("ask", {
    header: "Ask",
    align: "right",
    cell: ({ value }) => formatCurrency(value),
  }),
  col.accessor("changePct", {
    header: "Chg %",
    sortable: true,
    align: "right",
    cell: ({ value }) => formatPercent(value, { scaled: true, signed: true }),
    cellStyle: ({ value }) => ({
      color: value >= 0 ? "var(--ct-chart-2)" : "var(--ct-destructive)",
    }),
  }),
  col.accessor("volume", {
    header: "Volume",
    align: "right",
    aggregate: "sum",
    cell: ({ value }) => value.toLocaleString(),
  }),
];

/**
 * High-frequency demo: 20 quotes ticking ~every 80ms via `table.enqueue`
 * (silent, rAF-coalesced). `live` makes each row subscribe to its own id, so
 * only changed rows repaint; `flashOnChange` flashes the moved cells green/red.
 */
export function LiveTab() {
  const data = useMemo(seed, []);
  const tableRef = useRef<TableInstance<Quote> | null>(null);
  const baseLast = useRef<number[]>(SYMBOLS.map((_, i) => 50 + ((i * 37) % 400)));

  useEffect(() => {
    const iv = setInterval(() => {
      const table = tableRef.current;
      if (!table) return;
      // Tick a random subset of symbols each frame.
      const updates: Partial<Quote>[] = [];
      for (let k = 0; k < 8; k++) {
        const i = Math.floor(Math.random() * SYMBOLS.length);
        const base = baseLast.current[i]!;
        const last = Math.max(1, base + (Math.random() - 0.5) * base * 0.01);
        baseLast.current[i] = last;
        updates.push({
          id: i + 1,
          last: Math.round(last * 100) / 100,
          bid: Math.round((last - 0.05) * 100) / 100,
          ask: Math.round((last + 0.05) * 100) / 100,
          changePct: Math.round((last / (50 + ((i * 37) % 400)) - 1) * 100 * 100) / 100,
          volume: (table.getRowById(i + 1)?.volume ?? 0) + Math.floor(Math.random() * 5000),
        });
      }
      table.enqueue({ update: updates }); // silent + coalesced
    }, 80);
    return () => clearInterval(iv);
  }, []);

  return (
    <div>
      <p className="demo-desc">
        20 symbols streaming ~every 80ms via <code>table.enqueue()</code> — silent, rAF-coalesced
        transactions. <code>live</code> re-renders only the changed rows; <code>flashOnChange</code>{" "}
        ticks them green/red. No full-grid re-render, no re-sort.
      </p>
      <DataGrid<Quote>
        data={data}
        columns={COLUMNS}
        getRowId={(r) => r.id}
        pageSize={20}
        live
        flashOnChange
        showFooter
        density="compact"
        onTableReady={(t) => (tableRef.current = t)}
      />
    </div>
  );
}
