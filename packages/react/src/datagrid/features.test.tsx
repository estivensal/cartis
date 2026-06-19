import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, renderHook, act } from "@testing-library/react";
import { DataGrid } from "./DataGrid";
import { createColumnHelper } from "../table/columnHelper";
import { useTablePersistence } from "../table/usePersistence";
import { useTable } from "../table/useTable";
import type { ReactColumnDef } from "../table/useTable";

interface Row {
  id: number;
  name: string;
  sector: string;
  revenue: number;
}
const DATA: Row[] = [
  { id: 1, name: "Meridian", sector: "Tech", revenue: 480 },
  { id: 2, name: "Vantage", sector: "Finance", revenue: 230 },
  { id: 3, name: "Citadel", sector: "Tech", revenue: 90 },
];
const COLS: ReactColumnDef<Row>[] = [
  { accessorKey: "name", header: "Company", filter: "text" },
  { accessorKey: "sector", header: "Sector", filter: "select", aggregate: "uniqueCount" },
  { accessorKey: "revenue", header: "Revenue", align: "right", aggregate: "sum" },
];

describe("DataGrid · master-detail", () => {
  it("expands a detail panel under a row", () => {
    render(
      <DataGrid
        data={DATA}
        columns={COLS}
        getRowId={(r) => r.id}
        renderRowDetail={(r) => <div data-testid="detail">detail for {r.name}</div>}
      />
    );
    expect(screen.queryByTestId("detail")).toBeNull();
    fireEvent.click(screen.getAllByLabelText("Expand row")[0]!);
    expect(screen.getByTestId("detail").textContent).toContain("Meridian");
  });
});

describe("DataGrid · tree data", () => {
  it("renders children when a parent is expanded", () => {
    interface Node {
      id: number;
      name: string;
      children?: Node[];
    }
    const tree: Node[] = [{ id: 1, name: "Parent", children: [{ id: 2, name: "Child" }] }];
    render(
      <DataGrid<Node>
        data={tree}
        columns={[{ accessorKey: "name", header: "Name" }]}
        getRowId={(r) => r.id}
        getSubRows={(r) => r.children}
      />
    );
    expect(screen.queryByText("Child")).toBeNull();
    fireEvent.click(screen.getByLabelText("Expand"));
    expect(screen.getByText("Child")).toBeTruthy();
  });
});

describe("DataGrid · column pinning", () => {
  it("applies the pin class to a pinned column header", () => {
    const pinned: ReactColumnDef<Row>[] = [
      { accessorKey: "name", header: "Company", pin: "left" },
      ...COLS.slice(1),
    ];
    const { container } = render(<DataGrid data={DATA} columns={pinned} getRowId={(r) => r.id} />);
    expect(container.querySelector("th.ct-cell--pin-left")).toBeTruthy();
  });
});

describe("DataGrid · grouping + footer", () => {
  it("groups by sector with counts and shows footer aggregates", () => {
    render(
      <DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} groupBy={["sector"]} showFooter />
    );
    expect(screen.getByText("(2)")).toBeTruthy(); // Tech: 2
    expect(screen.getByText("800")).toBeTruthy(); // Σ revenue = 480+230+90
  });
});

describe("createColumnHelper", () => {
  it("builds accessor (key + fn) and display columns", () => {
    const col = createColumnHelper<Row>();
    const k = col.accessor("revenue", { header: "Rev" });
    const f = col.accessor((r) => r.revenue * 2, { id: "double", header: "2x" });
    const d = col.display({ id: "actions", header: "" });
    expect((k as { accessorKey?: string }).accessorKey).toBe("revenue");
    expect(typeof (f as { accessorFn?: unknown }).accessorFn).toBe("function");
    expect((d as { id: string }).id).toBe("actions");
  });
});

describe("useTablePersistence", () => {
  it("restores saved view state on mount and writes on change", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    store.set("grid", JSON.stringify({ sortBy: [{ id: "revenue", dir: "desc" }] }));

    const { result } = renderHook(() => {
      const table = useTable<Row>({ data: DATA, columns: COLS });
      useTablePersistence(table, { key: "grid", storage });
      return table;
    });

    // Restored sort.
    expect(result.current.getState().sortBy).toEqual([{ id: "revenue", dir: "desc" }]);
    // Writes back on change.
    act(() => result.current.setQuery("x"));
    expect(JSON.parse(store.get("grid")!).query).toBe("x");
  });
});
