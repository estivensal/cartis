import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import { DataGrid } from "./DataGrid";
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
  { id: 3, name: "Axiom", sector: "Health", revenue: 190 },
  { id: 4, name: "Citadel", sector: "Tech", revenue: 90 },
];

const COLS: ReactColumnDef<Row>[] = [
  { accessorKey: "name", header: "Company", sortable: true, filter: "text" },
  { accessorKey: "sector", header: "Sector", sortable: true, filter: "select" },
  { accessorKey: "revenue", header: "Revenue", sortable: true, align: "right", aggregate: "sum" },
];

const bodyText = () =>
  screen.getAllByRole("row").map((r) => r.textContent).join(" | ");

describe("DataGrid", () => {
  it("renders all rows", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} />);
    expect(screen.getByText("Meridian")).toBeTruthy();
    expect(screen.getByText("Citadel")).toBeTruthy();
  });

  it("filters via the global search box", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} searchable />);
    fireEvent.change(screen.getByLabelText("Search all columns"), { target: { value: "Tech" } });
    expect(screen.getByText("Meridian")).toBeTruthy();
    expect(screen.queryByText("Vantage")).toBeNull();
  });

  it("sorts when a sortable header is clicked", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} />);
    fireEvent.click(screen.getByText("Revenue"));
    const names = screen
      .getAllByRole("row")
      .slice(1) // skip header row
      .map((r) => r.querySelector("td")?.textContent);
    expect(names[0]).toBe("Citadel"); // ascending → lowest revenue first
  });

  it("toggles row selection and shows the selection bar", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} selectable />);
    const checkboxes = screen.getAllByLabelText("Select row");
    fireEvent.click(checkboxes[0]!);
    // The count sits in a <strong>, so match the text node around it.
    expect(screen.getByText(/of 4 rows selected/i)).toBeTruthy();
  });

  it("shows a footer aggregate when showFooter is set", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} showFooter />);
    // Σ SUM of revenue = 480+230+190+90 = 990
    expect(screen.getByText("990")).toBeTruthy();
  });

  it("groups rows with an expandable header when groupBy is set", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} groupBy={["sector"]} />);
    // "Tech" appears in the group header AND the sector cells; the count badge
    // is unique to the group header.
    expect(screen.getByText("(2)")).toBeTruthy(); // Tech group has 2 rows
    // Three sectors → three group-header count badges.
    expect(screen.getAllByText(/^\(\d+\)$/)).toHaveLength(3);
  });

  it("renders the per-column filter row only when toggled open", () => {
    render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} filterable />);
    expect(screen.queryByPlaceholderText("filter…")).toBeNull();
    fireEvent.click(screen.getByText("Filters"));
    expect(screen.getAllByPlaceholderText("filter…").length).toBeGreaterThan(0);
  });

  it("does not render a toolbar when no toolbar feature is enabled", () => {
    const { container } = render(<DataGrid data={DATA} columns={COLS} getRowId={(r) => r.id} />);
    expect(container.querySelector(".ct-toolbar")).toBeNull();
  });

  it("live mode reflects a silent transaction without a full re-render", () => {
    let tableRef: { applyTransaction: Function; getRowById: Function } | null = null;
    render(
      <DataGrid
        data={DATA}
        columns={COLS}
        getRowId={(r) => r.id}
        live
        onTableReady={(t) => (tableRef = t as never)}
      />,
    );
    expect(within(screen.getByText("Meridian").closest("tr")!).getByText("480")).toBeTruthy();
    // Stream a price tick (silent transaction) — wrap in act to flush the
    // per-row subscription update.
    act(() => {
      (tableRef as unknown as { applyTransaction: (tx: unknown, o: unknown) => void })!.applyTransaction(
        { update: [{ id: 1, revenue: 4800 }] },
        { silent: true },
      );
    });
    expect(within(screen.getByText("Meridian").closest("tr")!).getByText("4800")).toBeTruthy();
  });
});
