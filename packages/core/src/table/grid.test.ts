import { describe, it, expect } from "vitest";
import { createTable } from "./store";
import { applyColumnFilters, distinctValues } from "./filter";
import { aggregate } from "./aggregate";
import { buildGroupModel } from "./group";
import { resolveColumns } from "./column";
import {
  serializeTableState,
  applyTableState,
  encodeTableState,
  decodeTableState,
} from "./persist";
import type { ColumnDef } from "../types";

interface Row {
  id: number;
  name: string;
  sector: string;
  revenue: number;
  active: boolean;
}

const DATA: Row[] = [
  { id: 1, name: "Meridian", sector: "Tech", revenue: 4821, active: true },
  { id: 2, name: "Vantage", sector: "Finance", revenue: 2340, active: true },
  { id: 3, name: "Axiom", sector: "Health", revenue: 1890, active: false },
  { id: 4, name: "Citadel", sector: "Tech", revenue: 890, active: true },
  { id: 5, name: "Nexus", sector: "Finance", revenue: 1230, active: false },
];

const COLS: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", filter: "text" },
  { accessorKey: "sector", header: "Sector", filter: "select", aggregate: "uniqueCount" },
  { accessorKey: "revenue", header: "Revenue", filter: "number", aggregate: "sum" },
  { accessorKey: "active", header: "Active", filter: "boolean" },
];

const resolved = resolveColumns(COLS);

describe("column filters", () => {
  it("text filter is case-insensitive substring", () => {
    const out = applyColumnFilters(DATA, resolved, [{ id: "name", value: "a" }]);
    expect(out.map((r) => r.name).sort()).toEqual(["Axiom", "Citadel", "Meridian", "Vantage"]);
  });

  it("number range filter (inclusive, open-ended sides)", () => {
    expect(
      applyColumnFilters(DATA, resolved, [{ id: "revenue", value: [2000, null] }]).length
    ).toBe(2);
    expect(
      applyColumnFilters(DATA, resolved, [{ id: "revenue", value: [null, 1500] }]).length
    ).toBe(2);
    expect(
      applyColumnFilters(DATA, resolved, [{ id: "revenue", value: [1000, 3000] }]).length
    ).toBe(3);
  });

  it("select filter keeps rows whose value is in the set", () => {
    const out = applyColumnFilters(DATA, resolved, [{ id: "sector", value: ["Tech", "Health"] }]);
    expect(out.map((r) => r.id).sort()).toEqual([1, 3, 4]);
  });

  it("boolean filter matches truthiness", () => {
    expect(
      applyColumnFilters(DATA, resolved, [{ id: "active", value: false }]).map((r) => r.id)
    ).toEqual([3, 5]);
  });

  it("multiple filters AND together", () => {
    const out = applyColumnFilters(DATA, resolved, [
      { id: "sector", value: ["Tech"] },
      { id: "revenue", value: [1000, null] },
    ]);
    expect(out.map((r) => r.id)).toEqual([1]);
  });

  it("custom predicate filter", () => {
    const cols = resolveColumns<Row>([
      { accessorKey: "revenue", header: "Rev", filter: (v) => (v as number) % 2 === 0 },
    ]);
    expect(
      applyColumnFilters(DATA, cols, [{ id: "revenue", value: true }]).map((r) => r.revenue)
    ).toEqual([4821, 2340, 1890, 890, 1230].filter((n) => n % 2 === 0));
  });

  it("distinctValues facets a column, sorted and deduped", () => {
    const sectorCol = resolved.find((c) => c.id === "sector")!;
    expect(distinctValues(DATA, sectorCol)).toEqual(["Finance", "Health", "Tech"]);
  });
});

describe("aggregation", () => {
  const revCol = resolved.find((c) => c.id === "revenue")!;
  it("sum / avg / min / max / count", () => {
    expect(aggregate("sum", revCol, DATA)).toBe(11171);
    expect(aggregate("avg", revCol, DATA)).toBeCloseTo(2234.2);
    expect(aggregate("min", revCol, DATA)).toBe(890);
    expect(aggregate("max", revCol, DATA)).toBe(4821);
    expect(aggregate("count", revCol, DATA)).toBe(5);
  });
  it("uniqueCount + custom reducer", () => {
    const secCol = resolved.find((c) => c.id === "sector")!;
    expect(aggregate("uniqueCount", secCol, DATA)).toBe(3);
    expect(aggregate((vals) => (vals as number[]).join("|"), revCol, [DATA[0]!])).toBe("4821");
  });
});

describe("grouping", () => {
  it("groups by a column into headers + leaves with aggregates", () => {
    const model = buildGroupModel(DATA, resolved, ["sector"], {});
    const groups = model.filter((r) => r.kind === "group");
    expect(groups.map((g) => (g as { value: unknown }).value)).toEqual([
      "Tech",
      "Finance",
      "Health",
    ]);
    const tech = groups[0] as { count: number; aggregates: Record<string, unknown> };
    expect(tech.count).toBe(2);
    expect(tech.aggregates.revenue).toBe(4821 + 890);
  });

  it("collapsed groups hide their leaves", () => {
    const model = buildGroupModel(DATA, resolved, ["sector"], { "sector=Tech": false });
    const techLeaves = model.filter(
      (r) => r.kind === "leaf" && (r as { row: Row }).row.sector === "Tech"
    );
    expect(techLeaves).toHaveLength(0);
  });

  it("supports multi-level grouping", () => {
    const model = buildGroupModel(DATA, resolved, ["sector", "active"], {});
    expect(model.filter((r) => r.kind === "group").length).toBeGreaterThan(3);
  });
});

describe("store integration", () => {
  it("setColumnFilter narrows the row model and resets page", () => {
    const t = createTable<Row>({ data: DATA, columns: COLS });
    t.setColumnFilter("sector", ["Tech"]);
    expect(
      t
        .getRowModel()
        .map((r) => r.id)
        .sort()
    ).toEqual([1, 4]);
    expect(t.getColumnFilter("sector")).toEqual(["Tech"]);
  });

  it("getVisibleColumns honors order, visibility, and pinning", () => {
    const t = createTable<Row>({ data: DATA, columns: COLS });
    t.setColumnVisible("active", false);
    t.setColumnPin("revenue", "left");
    t.setColumnOrder(["sector", "name", "revenue", "active"]);
    const ids = t.getVisibleColumns().map((c) => c.id);
    expect(ids).not.toContain("active"); // hidden
    expect(ids[0]).toBe("revenue"); // pinned left first
    expect(ids).toEqual(["revenue", "sector", "name"]);
  });

  it("moveColumn reorders", () => {
    const t = createTable<Row>({ data: DATA, columns: COLS });
    t.moveColumn("revenue", 0);
    expect(t.getVisibleColumns()[0]!.id).toBe("revenue");
  });

  it("grouping produces a grid-row model; footer aggregates the filtered set", () => {
    const t = createTable<Row>({ data: DATA, columns: COLS });
    t.setGroupBy(["sector"]);
    const rows = t.getGridRows();
    expect(rows.some((r) => r.kind === "group")).toBe(true);
    expect(t.getFooterAggregates().revenue).toBe(11171);
  });

  it("serialize → apply round-trips the view state (saved views / persistence)", () => {
    const a = createTable<Row>({ data: DATA, columns: COLS });
    a.setSortBy([{ id: "revenue", dir: "desc" }]);
    a.setColumnFilter("sector", ["Tech"]);
    a.setColumnPin("name", "left");
    a.setGroupBy(["sector"]);
    const snap = serializeTableState(a.getState());

    // Restore into a fresh table.
    const b = createTable<Row>({ data: DATA, columns: COLS });
    applyTableState(b, snap);
    expect(b.getState().sortBy).toEqual([{ id: "revenue", dir: "desc" }]);
    expect(b.getState().sort).toEqual({ id: "revenue", dir: "desc" }); // mirror synced
    expect(b.getColumnFilter("sector")).toEqual(["Tech"]);
    expect(b.getState().groupBy).toEqual(["sector"]);

    // encode/decode is JSON-safe and survives a string round-trip.
    expect(decodeTableState(encodeTableState(a.getState()))).toEqual(snap);
    expect(decodeTableState("not json")).toBeNull();
  });

  it("onStateChange fires on any view-state change (not just manual mode)", () => {
    const calls: number[] = [];
    const t = createTable<Row>({ data: DATA, columns: COLS, onStateChange: () => calls.push(1) });
    t.setSort("revenue");
    t.setColumnFilter("sector", ["Tech"]);
    expect(calls.length).toBe(2);
  });

  it("manual (server) mode passes data through untouched", () => {
    const seen: number[] = [];
    const t = createTable<Row>({
      data: DATA.slice(0, 2),
      columns: COLS,
      manual: true,
      rowCount: 100,
      onStateChange: (s) => seen.push(s.page),
    });
    t.setColumnFilter("sector", ["Tech"]); // would normally filter; manual = no-op locally
    expect(t.getRowModel()).toHaveLength(2);
    expect(t.getTotalRows()).toBe(100);
    expect(t.getPageCount()).toBe(10);
    t.setPage(3);
    expect(seen).toContain(3); // onStateChange fired
  });
});
