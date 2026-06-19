import type { ReactColumnDef } from "@cartis/react";
import { formatPercent, formatCompact, divergingScale } from "@cartis/react";
import { COMPANIES, type Company, formatRevenue } from "./data";

function StatusBadge({ status }: { status: Company["status"] }) {
  return <span className={`badge badge--${status}`}>{status}</span>;
}

const MAX_REVENUE = Math.max(...COMPANIES.map((c) => c.revenue));
// Diverging red→grey→green for YoY growth (demonstrates @cartis color scales).
const growthColor = divergingScale("#ef4444", "#9ca3af", "#22c55e", [-50, 90], 0);

export const COMPANY_COLUMNS: ReactColumnDef<Company>[] = [
  {
    accessorKey: "name",
    header: "Company",
    sortable: true,
    filter: "text",
    pin: "left",
    width: 170,
  },
  {
    accessorKey: "ticker",
    header: "Ticker",
    filter: "text",
    width: 90,
    cell: ({ value }) => <span className="cell-ticker">{value as string}</span>,
  },
  {
    accessorKey: "sector",
    header: "Sector",
    sortable: true,
    filter: "select",
    aggregate: "uniqueCount",
    cell: ({ value }) => <span className="cell-sector">{value as string}</span>,
  },
  {
    accessorKey: "revenue",
    header: "Revenue",
    sortable: true,
    align: "right",
    filter: "number",
    aggregate: "sum",
    cell: ({ value }) => formatRevenue(value as number),
    // In-cell data bar — pure CSS, theme-agnostic via tokens. Subtle (chart-1
    // at low opacity) so it reads as magnitude without fighting text/selection.
    cellStyle: ({ value }) => {
      const pct = ((value as number) / MAX_REVENUE) * 100;
      return {
        background: `linear-gradient(90deg, color-mix(in srgb, var(--ct-chart-1) 14%, transparent) ${pct}%, transparent ${pct}%)`,
      };
    },
  },
  {
    accessorKey: "growth",
    header: "YoY",
    sortable: true,
    align: "right",
    filter: "number",
    aggregate: "avg",
    cell: ({ value }) => formatPercent(value as number, { signed: true }),
    // Conditional formatting via a diverging color scale.
    cellStyle: ({ value }) => ({ color: growthColor(value as number), fontWeight: 600 }),
  },
  {
    accessorKey: "margin",
    header: "Margin",
    sortable: true,
    align: "right",
    filter: "number",
    aggregate: "avg",
    editable: true,
    editType: "number",
    cell: ({ value }) => formatPercent(value as number),
  },
  {
    accessorKey: "employees",
    header: "Headcount",
    sortable: true,
    align: "right",
    filter: "number",
    aggregate: "sum",
    cell: ({ value }) => formatCompact(value as number),
  },
  {
    accessorKey: "status",
    header: "Status",
    filter: "select",
    cell: ({ value }) => <StatusBadge status={value as Company["status"]} />,
  },
];
