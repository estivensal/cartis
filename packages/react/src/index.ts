// @cartis/react — React bindings for @cartis/core.
// Subpath entries are also published: "@cartis/react/headless", "@cartis/react/datagrid".
// Styling is opt-in: `import "@cartis/react/styles.css"`.

export { useTable, useRowData } from "./table/useTable";
export type { CellContext, ReactColumnDef, UseTableOptions, EditType } from "./table/useTable";
export { createColumnHelper } from "./table/columnHelper";
export type { ColumnHelper } from "./table/columnHelper";
export { useTablePersistence } from "./table/usePersistence";
export type { PersistenceOptions } from "./table/usePersistence";

export { Table, THead, TBody, TR, TH, TD } from "./headless/primitives";
export type { TRProps, THProps, TDProps } from "./headless/primitives";

export { DataGrid } from "./datagrid/DataGrid";
export type { DataGridProps, Density, CellEditContext, ExportFormat } from "./datagrid/DataGrid";
export {
  useColumnResize,
  useColumnReorder,
  ColumnFilterInput,
  EditableCell,
  copyRowsToClipboard,
  FlashValue,
} from "./datagrid";
export { useVirtualRows } from "./virtual/useVirtualRows";
export { useColumnVirtualizer } from "./virtual/useColumnVirtualizer";

// Re-export the core surface so consumers can use one import for common needs.
export {
  createTable,
  formatNumber,
  formatCurrency,
  formatPercent,
  formatCompact,
} from "@cartis/core";
// Color scales for conditional cell formatting live in the chart math module.
export { sequentialScale, divergingScale } from "@cartis/core/chart";
export type {
  RowId,
  ColumnDef,
  ColumnFilter,
  ColumnFilterKind,
  AggFn,
  Aggregator,
  Pin,
  SortState,
  SortDir,
  Align,
  TableInstance,
  TableState,
  ResolvedColumn,
  GridRow,
  TableStateSnapshot,
  RowTransaction,
} from "@cartis/core";
