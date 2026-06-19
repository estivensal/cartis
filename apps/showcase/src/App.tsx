import { useState, useEffect } from "react";
import { useTable, type ReactColumnDef } from "@cartis/react";
import { COMPANIES, type Company } from "./data";
import { ChartsTab } from "./ChartsTab";
import { VirtualTab } from "./VirtualTab";
import { GridTab } from "./GridTab";
import { LiveTab } from "./LiveTab";

type Tab = "grid" | "charts" | "headless" | "virtual" | "live";
type Theme = "light" | "dark";

const TABS: { id: Tab; label: string }[] = [
  { id: "grid", label: "DataGrid" },
  { id: "live", label: "Live (HFT)" },
  { id: "charts", label: "Charts" },
  { id: "headless", label: "Headless API" },
  { id: "virtual", label: "Virtual + Export" },
];

export function App() {
  const [tab, setTab] = useState<Tab>("grid");
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="app__shell">
      <header className="app__header">
        <div className="app__header-inner">
          <div>
            <div className="app__brand">
              <span className="app__logo" />
              <span className="app__name">@cartis/grid</span>
              <span className="app__badge">v1.0.0</span>
            </div>
            <p className="app__tagline">
              Headless-first tables, grids, and charts for React. Framework-agnostic
              core, typed column defs, zero runtime dependencies.
            </p>
          </div>
          <div className="app__header-right">
            <div className="app__tags">
              {["TypeScript", "React 18", "0 deps"].map((t) => (
                <span key={t} className="app__tag">
                  {t}
                </span>
              ))}
            </div>
            <button
              className="app__theme-toggle"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            >
              {theme === "dark" ? "☾ Dark" : "☀ Light"}
            </button>
          </div>
        </div>
      </header>

      <nav className="app__nav">
        <div className="app__nav-inner">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={"app__tab-btn" + (tab === t.id ? " app__tab-btn--active" : "")}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="app__main">
        {tab === "grid" && <GridTab />}
        {tab === "live" && <LiveTab />}
        {tab === "charts" && <ChartsTab />}
        {tab === "headless" && <HeadlessTab />}
        {tab === "virtual" && <VirtualTab />}
      </main>
    </div>
  );
}

// ── Headless tab: the SAME useTable hook driving entirely custom markup ──────

const HEADLESS_COLS: ReactColumnDef<Company>[] = [
  { accessorKey: "name", header: "name", sortable: true },
  { accessorKey: "sector", header: "sector", sortable: true },
  { accessorKey: "revenue", header: "rev ($M)", sortable: true, align: "right" },
  { accessorKey: "growth", header: "yoy", sortable: true, align: "right" },
  { accessorKey: "status", header: "status" },
];

const HOOK_SNIPPET = `import { useTable } from "@cartis/react";

const table = useTable({
  data: companies,
  columns: [
    { accessorKey: "name",    header: "Company", sortable: true },
    { accessorKey: "revenue", header: "Revenue", sortable: true,
      align: "right", cell: ({ value }) => fmt(value) },
    { accessorKey: "status",  header: "Status",
      cell: ({ value }) => <StatusBadge status={value} /> },
  ],
  pageSize: 6,
});

// table.getPageRows()   current page (filtered + sorted)
// table.getState().sort { id, dir } | null
// table.setSort(id)     tri-state asc → desc → off
// table.setQuery(q)     filter + reset to page 0
// table.toggleRow(id)   selection (Set semantics in core)
// table.getPageCount()  total pages`;

function HeadlessTab() {
  return (
    <div className="demo-grid">
      <div>
        <div className="demo-label">useTable hook</div>
        <p className="demo-desc">
          Headless by design. The framework-agnostic core handles sorting,
          filtering, pagination, and selection — you own every pixel of markup.
        </p>
        <div className="codeblock">
          <div className="codeblock__bar">useTable.ts</div>
          <pre>{HOOK_SNIPPET}</pre>
        </div>
      </div>
      <div>
        <div className="demo-label">live demo</div>
        <p className="demo-desc">
          Same hook, same data — fully custom markup. No shared CSS with the
          DataGrid tab.
        </p>
        <RawTable />
      </div>
    </div>
  );
}

function RawTable() {
  const table = useTable<Company>({ data: COMPANIES, columns: HEADLESS_COLS, pageSize: 6 });
  const sort = table.getState().sort;
  const page = table.getState().page;
  const cols = table.getColumns();

  return (
    <div className="raw-window">
      <div className="raw-window__bar">
        <span className="raw-dot" style={{ background: "#f43f5e" }} />
        <span className="raw-dot" style={{ background: "#f59e0b" }} />
        <span className="raw-dot" style={{ background: "#10b981" }} />
        <span className="raw-window__title">custom-table.tsx · your markup</span>
      </div>
      <div className="raw-search">
        <input
          value={table.getState().query}
          onChange={(e) => table.setQuery(e.target.value)}
          placeholder="search…"
          aria-label="search"
        />
      </div>
      <table className="raw-table">
        <thead>
          <tr>
            {cols.map((col) => {
              const isNum = col.align === "right";
              const active = sort?.id === col.id;
              return (
                <th
                  key={col.id}
                  className={isNum ? "num" : undefined}
                  onClick={col.sortable ? () => table.setSort(col.id) : undefined}
                >
                  {col.header}
                  {active && (sort!.dir === "asc" ? " ↑" : " ↓")}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {table.getPageRows().map((row) => (
            <tr key={row.id}>
              <td>{row.name}</td>
              <td>{row.sector}</td>
              <td className="num">{row.revenue}</td>
              <td
                className="num"
                style={{ color: row.growth >= 0 ? "#10b981" : "var(--ct-destructive)" }}
              >
                {row.growth > 0 ? "+" : ""}
                {row.growth}%
              </td>
              <td>● {row.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="raw-foot">
        <button onClick={() => table.setPage(page - 1)} disabled={page === 0}>
          ← prev
        </button>
        <span>
          {page + 1} / {table.getPageCount()}
        </span>
        <button
          onClick={() => table.setPage(page + 1)}
          disabled={page === table.getPageCount() - 1}
        >
          next →
        </button>
        <span className="spacer">{table.getTotalRows()} rows</span>
      </div>
    </div>
  );
}
