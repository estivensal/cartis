import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createTable } from "@cartis/core";
import { useTable, useRowData } from "./useTable";
import type { ReactColumnDef } from "./useTable";

interface Row {
  id: number;
  name: string;
  revenue: number;
}

const DATA: Row[] = [
  { id: 1, name: "B", revenue: 200 },
  { id: 2, name: "A", revenue: 100 },
  { id: 3, name: "C", revenue: 300 },
];

const COLS: ReactColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", sortable: true },
  { accessorKey: "revenue", header: "Revenue", sortable: true },
];

describe("useTable", () => {
  it("returns a stable instance and exposes the row model", () => {
    const { result, rerender } = renderHook(() => useTable<Row>({ data: DATA, columns: COLS }));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first); // stable across renders
    expect(result.current.getRowModel()).toHaveLength(3);
  });

  it("re-renders and re-sorts when sort changes", () => {
    const { result } = renderHook(() => useTable<Row>({ data: DATA, columns: COLS }));
    act(() => result.current.setSortState({ id: "revenue", dir: "asc" }));
    expect(result.current.getRowModel().map((r) => r.revenue)).toEqual([100, 200, 300]);
  });

  it("filters via the global query", () => {
    const { result } = renderHook(() => useTable<Row>({ data: DATA, columns: COLS }));
    act(() => result.current.setQuery("A"));
    expect(result.current.getRowModel().map((r) => r.id)).toEqual([2]);
  });

  it("reflects controlled `state` slices", () => {
    const { result } = renderHook(() =>
      useTable<Row>({ data: DATA, columns: COLS, state: { sortBy: [{ id: "name", dir: "asc" }] } }),
    );
    expect(result.current.getRowModel().map((r) => r.name)).toEqual(["A", "B", "C"]);
  });
});

describe("useRowData (high-frequency channel)", () => {
  it("re-renders only on changes to its own row, via a silent transaction", () => {
    const table = createTable<Row>({ data: DATA, columns: COLS });
    let renders1 = 0;
    let renders3 = 0;
    const r1 = renderHook(() => {
      renders1++;
      return useRowData(table, 1);
    });
    const r3 = renderHook(() => {
      renders3++;
      return useRowData(table, 3);
    });
    const before1 = renders1;
    const before3 = renders3;

    act(() => table.applyTransaction({ update: [{ id: 1, revenue: 999 }] }, { silent: true }));

    expect(r1.result.current?.revenue).toBe(999);
    expect(renders1).toBe(before1 + 1); // row 1 repainted
    expect(renders3).toBe(before3); // row 3 untouched
    expect(r3.result.current?.revenue).toBe(300);
  });
});
