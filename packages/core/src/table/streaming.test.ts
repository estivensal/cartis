import { describe, it, expect, vi } from "vitest";
import { createTable } from "./store";
import type { ColumnDef } from "../types";

interface Quote {
  id: number;
  symbol: string;
  price: number;
}

const COLS: ColumnDef<Quote>[] = [
  { accessorKey: "symbol", header: "Symbol", sortable: true },
  { accessorKey: "price", header: "Price", sortable: true },
];

const seed = (): Quote[] => [
  { id: 1, symbol: "AAA", price: 100 },
  { id: 2, symbol: "BBB", price: 200 },
  { id: 3, symbol: "CCC", price: 300 },
];

describe("transactional updates", () => {
  it("getRowById is O(1) and reflects the current data", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    expect(t.getRowById(2)?.symbol).toBe("BBB");
    expect(t.getRowById(99)).toBeUndefined();
  });

  it("update merges a partial patch by id", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    t.applyTransaction({ update: [{ id: 2, price: 250 }] });
    expect(t.getRowById(2)).toEqual({ id: 2, symbol: "BBB", price: 250 });
    // Untouched rows keep their identity (no needless reconciliation).
    expect(t.getRowById(1)).toEqual({ id: 1, symbol: "AAA", price: 100 });
  });

  it("add and remove change the row set", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    t.applyTransaction({ add: [{ id: 4, symbol: "DDD", price: 400 }] });
    t.applyTransaction({ remove: [1] });
    expect(
      t
        .getRowModel()
        .map((r) => r.id)
        .sort()
    ).toEqual([2, 3, 4]);
  });

  it("a non-silent update triggers the global listener (re-render + re-sort)", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    t.setSortState({ id: "price", dir: "desc" });
    const spy = vi.fn();
    t.subscribe(spy);
    t.applyTransaction({ update: [{ id: 1, price: 999 }] });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(t.getRowModel()[0]?.id).toBe(1); // re-sorted to the top
  });

  it("a SILENT update notifies only the row subscriber, not the global listener", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    const global = vi.fn();
    const row2 = vi.fn();
    const row3 = vi.fn();
    t.subscribe(global);
    t.subscribeRow(2, row2);
    t.subscribeRow(3, row3);
    t.applyTransaction({ update: [{ id: 2, price: 222 }] }, { silent: true });
    expect(global).not.toHaveBeenCalled(); // no full re-render / re-sort
    expect(row2).toHaveBeenCalledTimes(1); // only the changed row repaints
    expect(row3).not.toHaveBeenCalled();
    expect(t.getRowById(2)?.price).toBe(222);
  });

  it("structural changes always emit globally, even when silent is requested", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    const global = vi.fn();
    t.subscribe(global);
    t.applyTransaction({ add: [{ id: 5, symbol: "EEE", price: 50 }] }, { silent: true });
    expect(global).toHaveBeenCalledTimes(1);
  });
});

describe("enqueue / coalesced flush", () => {
  it("coalesces many queued ticks into a single apply on flush", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    const row1 = vi.fn();
    t.subscribeRow(1, row1);
    for (let i = 0; i < 100; i++) t.enqueue({ update: [{ id: 1, price: 100 + i }] });
    // Nothing applied yet (queued for the next frame).
    expect(t.getRowById(1)?.price).toBe(100);
    t.flush();
    expect(t.getRowById(1)?.price).toBe(199); // last tick wins
    expect(row1).toHaveBeenCalledTimes(1); // one repaint for 100 ticks
  });

  it("flush is a no-op when the queue is empty", () => {
    const t = createTable<Quote>({ data: seed(), columns: COLS });
    expect(() => t.flush()).not.toThrow();
  });
});
