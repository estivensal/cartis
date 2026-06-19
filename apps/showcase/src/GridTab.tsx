import { useState } from "react";
import { DataGrid } from "@cartis/react";
import { AreaChart } from "@cartis/react/charts";
import { COMPANIES, type Company } from "./data";
import { COMPANY_COLUMNS } from "./columns";

// A synthetic 12-month revenue history per company for the master-detail chart.
function history(base: number, growthPct: number): { m: string; rev: number }[] {
  const monthly = growthPct / 100 / 12;
  return Array.from({ length: 12 }, (_, i) => ({
    m: `M${i + 1}`,
    rev: Math.max(10, Math.round(base * (1 + monthly) ** (i - 11))),
  }));
}

/**
 * Full DataGrid demo. Toolbar (Group/Filters/Columns/Density/Export/?), pinning,
 * resize + auto-fit (double-click a header edge), reorder, footer aggregates,
 * conditional formatting, inline editing, keyboard nav + range-select copy, a
 * right-click menu, and master-detail rows with a chart inside.
 */
export function GridTab() {
  const [rows, setRows] = useState<Company[]>(COMPANIES);

  return (
    <DataGrid<Company>
      data={rows}
      columns={COMPANY_COLUMNS}
      getRowId={(r) => r.id}
      pageSize={8}
      selectable
      searchable
      filterable
      resizable
      reorderable
      columnMenu
      groupable
      exportable
      densityMenu
      shortcuts
      copyable
      keyboardNav
      rangeSelect
      showFooter
      pageSizeOptions={[8, 25, 50, 100]}
      onCellEdit={({ rowId, column, value }) => {
        const key = (column as { accessorKey?: string }).accessorKey;
        if (!key) return;
        setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: value } : r)));
      }}
      rowContextMenu={(row) => [
        {
          label: `Copy ${row.ticker}`,
          onSelect: () => void navigator.clipboard?.writeText(row.ticker),
        },
        { label: "Log row", onSelect: () => console.log(row) },
      ]}
      renderRowDetail={(c) => (
        <div>
          <div className="detail-title">{c.name} · 12-month revenue</div>
          <AreaChart
            data={history(c.revenue, c.growth)}
            x={(d) => d.m}
            series={[{ label: "Revenue", value: (d) => d.rev }]}
            width={420}
            height={120}
            showLegend={false}
          />
        </div>
      )}
    />
  );
}
