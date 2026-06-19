// ─── State persistence ──────────────────────────────────────────────────────
// Serialize the VIEW state (sort/filter/columns/grouping/paging) to a plain
// JSON-able snapshot and restore it — for "saved views", localStorage, or URL
// sync. Data/selection are excluded (transient / row-identity bound).

import type {
  ColumnFilter,
  ColumnPinning,
  SortState,
  TableState,
} from "../types";
import type { TableInstance } from "./store";

/** The persistable slice of table state (no data, no selection). */
export interface TableStateSnapshot {
  sortBy?: SortState[];
  query?: string;
  page?: number;
  pageSize?: number;
  columnFilters?: ColumnFilter[];
  columnOrder?: string[];
  columnVisibility?: Record<string, boolean>;
  columnWidths?: Record<string, number>;
  columnPinning?: ColumnPinning;
  groupBy?: string[];
  expanded?: Record<string, boolean>;
}

/** Extract the JSON-able view state from a table state. */
export function serializeTableState<T>(state: TableState<T>): TableStateSnapshot {
  return {
    sortBy: state.sortBy,
    query: state.query,
    page: state.page,
    pageSize: state.pageSize,
    columnFilters: state.columnFilters,
    columnOrder: state.columnOrder,
    columnVisibility: state.columnVisibility,
    columnWidths: state.columnWidths,
    columnPinning: state.columnPinning,
    groupBy: state.groupBy,
    expanded: state.expanded,
  };
}

/** Apply a snapshot back onto a table (keeps the `sort` mirror in sync). */
export function applyTableState<T>(table: TableInstance<T>, snap: TableStateSnapshot): void {
  table.setState((prev) => ({
    ...prev,
    ...snap,
    sort: snap.sortBy ? snap.sortBy[0] ?? null : prev.sort,
  }));
}

/** Serialize to a compact URL query value (base64-safe JSON). */
export function encodeTableState<T>(state: TableState<T>): string {
  return JSON.stringify(serializeTableState(state));
}

/** Parse a snapshot previously produced by `encodeTableState`. Returns null on bad input. */
export function decodeTableState(value: string): TableStateSnapshot | null {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? (parsed as TableStateSnapshot) : null;
  } catch {
    return null;
  }
}
