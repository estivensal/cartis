import { describe, it, expect } from "vitest";
import { createTable } from "./store";
import type { ColumnDef } from "../types";

interface Row {
  id: number;
  name: string;
  sector: string;
  revenue: number;
  growth: number | null;
}

const DATA: Row[] = [
  { id: 1, name: "Meridian", sector: "Tech", revenue: 4821, growth: 23.4 },
  { id: 2, name: "Vantage", sector: "Finance", revenue: 2340, growth: 15.1 },
  { id: 3, name: "Axiom", sector: "Health", revenue: 1890, growth: -3.2 },
  { id: 4, name: "Apex", sector: "Tech", revenue: 3450, growth: null },
  { id: 5, name: "Solara", sector: "Energy", revenue: 5120, growth: 41.2 },
];

const COLS: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", sortable: true },
  { accessorKey: "sector", header: "Sector", sortable: true },
  { accessorKey: "revenue", header: "Revenue", sortable: true },
  { accessorKey: "growth", header: "Growth", sortable: true },
];

function make(pageSize = 10) {
  return createTable<Row>({ data: DATA, columns: COLS, pageSize });
}

describe("filtering", () => {
  it("matches case-insensitively across searchable columns", () => {
    const t = make();
    t.setQuery("tech");
    expect(
      t
        .getFilteredRows()
        .map((r) => r.id)
        .sort()
    ).toEqual([1, 4]);
  });

  it("resets to page 0 on query change", () => {
    const t = make(2);
    t.setPage(2);
    expect(t.getState().page).toBe(2);
    t.setQuery("a");
    expect(t.getState().page).toBe(0);
  });

  it("does not match the literal string 'null' for null values", () => {
    const t = make();
    t.setQuery("null");
    expect(t.getFilteredRows()).toHaveLength(0);
  });

  it("returns the same array reference when only page changes (stable memo)", () => {
    const t = make(2);
    const a = t.getRowModel();
    t.setPage(1);
    const b = t.getRowModel();
    expect(a).toBe(b);
  });
});

describe("sorting", () => {
  it("sorts numbers ascending and descending", () => {
    const t = make();
    t.setSortState({ id: "revenue", dir: "asc" });
    expect(t.getRowModel().map((r) => r.revenue)).toEqual([1890, 2340, 3450, 4821, 5120]);
    t.setSortState({ id: "revenue", dir: "desc" });
    expect(t.getRowModel().map((r) => r.revenue)).toEqual([5120, 4821, 3450, 2340, 1890]);
  });

  it("toggles tri-state asc → desc → off", () => {
    const t = make();
    t.setSort("name");
    expect(t.getState().sort).toEqual({ id: "name", dir: "asc" });
    t.setSort("name");
    expect(t.getState().sort).toEqual({ id: "name", dir: "desc" });
    t.setSort("name");
    expect(t.getState().sort).toBeNull();
  });

  it("places nulls last regardless of direction", () => {
    const t = make();
    t.setSortState({ id: "growth", dir: "asc" });
    expect(
      t
        .getRowModel()
        .map((r) => r.growth)
        .at(-1)
    ).toBeNull();
    t.setSortState({ id: "growth", dir: "desc" });
    expect(
      t
        .getRowModel()
        .map((r) => r.growth)
        .at(-1)
    ).toBeNull();
  });

  it("is deterministic for equal keys via id tiebreak", () => {
    const dup: Row[] = [
      { id: 3, name: "C", sector: "X", revenue: 100, growth: 1 },
      { id: 1, name: "A", sector: "X", revenue: 100, growth: 1 },
      { id: 2, name: "B", sector: "X", revenue: 100, growth: 1 },
    ];
    const t = createTable<Row>({ data: dup, columns: COLS });
    t.setSortState({ id: "revenue", dir: "asc" });
    expect(t.getRowModel().map((r) => r.id)).toEqual([1, 2, 3]);
  });

  it("supports a custom comparator function", () => {
    const cols: ColumnDef<Row>[] = [
      {
        accessorKey: "name",
        header: "Name",
        sortable: true,
        sortType: (a, b) => a.revenue - b.revenue,
      },
    ];
    const t = createTable<Row>({ data: DATA, columns: cols });
    t.setSortState({ id: "name", dir: "asc" });
    expect(t.getRowModel().map((r) => r.revenue)).toEqual([1890, 2340, 3450, 4821, 5120]);
  });
});

describe("multi-sort", () => {
  // Two sectors share "Tech"; the secondary key must break the primary tie.
  const T: Row[] = [
    { id: 1, name: "Meridian", sector: "Tech", revenue: 4821, growth: 1 },
    { id: 2, name: "Citadel", sector: "Tech", revenue: 890, growth: 2 },
    { id: 3, name: "Flux", sector: "Tech", revenue: 2890, growth: 3 },
    { id: 4, name: "Vantage", sector: "Finance", revenue: 2340, growth: 4 },
    { id: 5, name: "Nexus", sector: "Finance", revenue: 1230, growth: 5 },
  ];

  it("sorts by primary then breaks ties with the secondary key", () => {
    const t = createTable<Row>({ data: T, columns: COLS });
    t.setSortBy([
      { id: "sector", dir: "asc" },
      { id: "revenue", dir: "desc" },
    ]);
    expect(t.getRowModel().map((r) => r.id)).toEqual([4, 5, 1, 3, 2]);
    // Finance (2340, 1230) before Tech (4821, 2890, 890), each desc by revenue.
  });

  it("mirrors sortBy[0] into state.sort for single-sort consumers", () => {
    const t = createTable<Row>({ data: T, columns: COLS });
    t.setSortBy([
      { id: "sector", dir: "asc" },
      { id: "revenue", dir: "desc" },
    ]);
    expect(t.getState().sort).toEqual({ id: "sector", dir: "asc" });
    expect(t.getSortBy()).toHaveLength(2);
  });

  it("toggleSort(additive) cycles a column in place: add → desc → remove", () => {
    const t = createTable<Row>({ data: T, columns: COLS });
    t.setSort("sector"); // primary asc
    t.toggleSort("revenue", true); // append secondary asc
    expect(t.getSortBy()).toEqual([
      { id: "sector", dir: "asc" },
      { id: "revenue", dir: "asc" },
    ]);
    t.toggleSort("revenue", true); // asc → desc, keeps position
    expect(t.getSortBy()[1]).toEqual({ id: "revenue", dir: "desc" });
    t.toggleSort("revenue", true); // desc → removed
    expect(t.getSortBy()).toEqual([{ id: "sector", dir: "asc" }]);
  });

  it("non-additive toggle/ setSort replaces the whole stack", () => {
    const t = createTable<Row>({ data: T, columns: COLS });
    t.setSortBy([
      { id: "sector", dir: "asc" },
      { id: "revenue", dir: "desc" },
    ]);
    t.setSort("growth");
    expect(t.getSortBy()).toEqual([{ id: "growth", dir: "asc" }]);
  });

  it("custom comparator participates as a secondary key", () => {
    const cols: ColumnDef<Row>[] = [
      ...COLS,
      {
        id: "byName",
        header: "ByName",
        sortable: true,
        accessorFn: (r) => r.name,
        sortType: (a, b) => a.name.localeCompare(b.name),
      },
    ];
    const t = createTable<Row>({ data: T, columns: cols });
    t.setSortBy([
      { id: "sector", dir: "asc" },
      { id: "byName", dir: "asc" },
    ]);
    // Within Tech, alphabetical: Citadel, Flux, Meridian.
    const tech = t
      .getRowModel()
      .filter((r) => r.sector === "Tech")
      .map((r) => r.name);
    expect(tech).toEqual(["Citadel", "Flux", "Meridian"]);
  });
});

describe("pagination", () => {
  it("slices the current page and reports page count", () => {
    const t = make(2);
    expect(t.getPageCount()).toBe(3);
    expect(t.getPageRows().map((r) => r.id)).toEqual([1, 2]);
    t.setPage(1);
    expect(t.getPageRows().map((r) => r.id)).toEqual([3, 4]);
    t.setPage(2);
    expect(t.getPageRows().map((r) => r.id)).toEqual([5]);
  });

  it("clamps page within bounds", () => {
    const t = make(2);
    t.setPage(99);
    expect(t.getState().page).toBe(2);
    t.setPage(-5);
    expect(t.getState().page).toBe(0);
  });
});

describe("selection", () => {
  it("toggles individual rows", () => {
    const t = make();
    t.toggleRow(1);
    t.toggleRow(3);
    expect(t.isRowSelected(1)).toBe(true);
    expect(t.isRowSelected(2)).toBe(false);
    expect(t.getSelectedCount()).toBe(2);
    t.toggleRow(1);
    expect(t.isRowSelected(1)).toBe(false);
    expect(t.getSelectedCount()).toBe(1);
  });

  it("toggles all rows on the current page only", () => {
    const t = make(2);
    t.toggleAllOnPage();
    expect(t.isAllOnPageSelected()).toBe(true);
    expect(t.getSelectedCount()).toBe(2);
    expect(t.isRowSelected(3)).toBe(false); // page 2 untouched
  });

  it("select-all-filtered selects every matching row except exclusions", () => {
    const t = make();
    t.setQuery("tech"); // ids 1, 4
    t.selectAllFiltered();
    expect(t.getSelectedCount()).toBe(2);
    expect(t.isRowSelected(1)).toBe(true);
    t.toggleRow(1); // exclude
    expect(t.isRowSelected(1)).toBe(false);
    expect(t.getSelectedCount()).toBe(1);
    expect(t.getSelectedRowModel().map((r) => r.id)).toEqual([4]);
  });

  it("select-all-filtered re-resolves when the filter changes", () => {
    const t = make();
    t.setQuery("tech");
    t.selectAllFiltered();
    expect(t.getSelectedCount()).toBe(2);
    t.setQuery(""); // now all 5 rows match
    expect(t.getSelectedCount()).toBe(5);
  });

  it("clears selection", () => {
    const t = make();
    t.toggleRow(1);
    t.clearSelection();
    expect(t.getSelectedCount()).toBe(0);
  });
});

describe("store contract", () => {
  it("notifies subscribers and changes state reference on mutation", () => {
    const t = make();
    let calls = 0;
    const unsub = t.subscribe(() => calls++);
    const before = t.getState();
    t.setQuery("a");
    expect(calls).toBe(1);
    expect(t.getState()).not.toBe(before);
    unsub();
    t.setQuery("b");
    expect(calls).toBe(1); // no longer notified
  });

  it("getServerState stays stable across mutations", () => {
    const t = make();
    const server = t.getServerState();
    t.setQuery("a");
    expect(t.getServerState()).toBe(server);
  });

  it("setOptions swaps data and preserves sort/query", () => {
    const t = make();
    t.setSortState({ id: "revenue", dir: "asc" });
    t.setOptions({ data: DATA.slice(0, 2) });
    expect(t.getTotalRows()).toBe(2);
    expect(t.getState().sort).toEqual({ id: "revenue", dir: "asc" });
  });
});

describe("computed columns", () => {
  it("supports accessorFn columns", () => {
    const cols: ColumnDef<Row>[] = [
      { id: "perEmployee", header: "Rev", sortable: true, accessorFn: (r) => r.revenue * 2 },
    ];
    const t = createTable<Row>({ data: DATA, columns: cols });
    t.setSortState({ id: "perEmployee", dir: "desc" });
    expect(t.getRowModel()[0]!.revenue).toBe(5120);
  });
});
