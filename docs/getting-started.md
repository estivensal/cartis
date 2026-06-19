# Getting started

Two packages, both pre-1.0 (`v0.1.0`):

| Package         | What it is                                                                                                                                            | Dependencies                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `@cartis/core`  | Framework-agnostic engine: table store + selectors, comparator policy, selection, formatters, CSV/JSON export, and chart math (`@cartis/core/chart`). | **none**                       |
| `@cartis/react` | React adapter: `useTable`, headless primitives, styled `DataGrid`, SVG/Canvas charts, virtualization.                                                 | `@cartis/core` + React 18 peer |

> Published under the `@cartis` scope: `@cartis/core` and `@cartis/react`.

## Install

```bash
pnpm add @cartis/react @cartis/core react react-dom
# or: npm install … / yarn add …
```

`@cartis/core` is a dependency of `@cartis/react`, so installing the React package is
usually enough. Add `@cartis/core` explicitly if you import engine/chart math
directly.

## Your first DataGrid

```tsx
import { DataGrid, type ReactColumnDef } from "@cartis/react";
import "@cartis/react/styles.css"; // opt-in styling (light + dark out of the box)

type Company = { id: number; name: string; revenue: number; status: string };

const columns: ReactColumnDef<Company>[] = [
  { accessorKey: "name", header: "Company", sortable: true },
  {
    accessorKey: "revenue",
    header: "Revenue",
    sortable: true,
    align: "right",
    cell: ({ value }) => `$${value}M`,
  },
  { accessorKey: "status", header: "Status" },
];

export function Demo({ companies }: { companies: Company[] }) {
  return (
    <DataGrid data={companies} columns={columns} pageSize={10} selectable searchable filterable />
  );
}
```

Every piece of chrome is opt-in — a bare `<DataGrid data columns />` is just a
sortable table. Turn on `selectable`, `searchable`, `filterable`, `resizable`,
`reorderable`, `groupable`, `columnMenu`, `exportable`, `densityMenu`, … as you
need them. See [DataGrid recipes](datagrid.md).

## Your first chart

```tsx
import { LineChart } from "@cartis/react/charts";
import "@cartis/react/styles.css";

<LineChart
  data={trend}
  x={(r) => r.month}
  series={[
    { label: "Revenue", value: (r) => r.revenue },
    { label: "Margin", value: (r) => r.margin },
  ]}
  curve="monotone"
/>;
```

See [Charts](charts.md) for every chart type and the shared option set.

## Going headless

Want to own every pixel? Skip `DataGrid` and drive your own markup with the
`useTable` hook — same engine, zero CSS. See [Headless usage](headless.md).

## Scripts (when working in this repo)

```bash
pnpm dev          # showcase app against package SOURCE (instant HMR)
pnpm test         # core + react unit tests (vitest)
pnpm typecheck    # strict type-check across the workspace
pnpm build        # build both packages (ESM + CJS + .d.ts)
pnpm size         # bundle-size budget (size-limit)
```

## Requirements

Node 18+. React 18+ is a peer dependency of `@cartis/react`. The components are
client components — see [SSR / RSC](ssr.md) if you use Next.js App Router.
