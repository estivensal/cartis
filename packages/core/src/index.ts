// @cartis/core — framework-agnostic, zero-dependency engine for headless data tables.
// (Chart math ships under "@cartis/core/chart" in a later phase.)

export type {
  RowId,
  RowLike,
  SortDir,
  SortState,
  SortType,
  Align,
  NullsOrder,
  ColumnDef,
  AccessorKeyColumn,
  AccessorFnColumn,
  DisplayColumn,
  ResolvedColumn,
  SelectionState,
  TableState,
  TableOptions,
  InitialTableState,
  ColumnFilter,
  ColumnFilterKind,
  FilterPredicate,
  AggFn,
  Aggregator,
  Pin,
  ColumnPinning,
} from "./types";

export { createTable } from "./table/store";
export type {
  TableInstance,
  Listener,
  RowTransaction,
  TransactionOptions,
} from "./table/store";

export { resolveColumn, resolveColumns, findColumn } from "./table/column";
export {
  buildSearchIndex,
  filterRows,
  sortRows,
  paginate,
  pageCount,
} from "./table/selectors";
export {
  matchesColumnFilter,
  applyColumnFilters,
  distinctValues,
} from "./table/filter";
export { aggregate, aggregateRow } from "./table/aggregate";
export {
  serializeTableState,
  applyTableState,
  encodeTableState,
  decodeTableState,
} from "./table/persist";
export type { TableStateSnapshot } from "./table/persist";
export { buildGroupModel } from "./table/group";
export type { GridRow, LeafRow, GroupRow, GroupOptions } from "./table/group";
export { buildTreeModel } from "./table/tree";
export type { TreeRow } from "./table/tree";
export {
  isNil,
  makeComparator,
  makeFieldComparator,
  tiebreak,
  resolveSortType,
} from "./table/compare";
export {
  emptySelection,
  isSelected,
  toggleRow,
  setRowSelected,
  togglePage,
  allOnPageSelected,
  clearSelection,
  selectAllFiltered,
  selectAllRows,
  selectedCount,
  selectedRows,
} from "./table/selection";

export { memo } from "./memo";

export {
  formatNumber,
  formatCurrency,
  formatPercent,
  formatCompact,
} from "./format";
export type {
  NumberFormatOptions,
  CurrencyFormatOptions,
  PercentFormatOptions,
} from "./format";

export { toCSV, toJSON } from "./export";
export type { ExportColumn, CSVOptions, JSONExportOptions } from "./export";
