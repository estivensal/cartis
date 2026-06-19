import {
  useState,
  useEffect,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  createTable,
  applyTableState,
  serializeTableState,
  type ColumnDef,
  type RowId,
  type TableInstance,
  type TableOptions,
  type TableStateSnapshot,
} from "@cartis/core";

/** Context passed to a React cell renderer. */
export interface CellContext<T> {
  value: unknown;
  row: T;
  column: ReactColumnDef<T>;
}

/** How an editable cell is edited. */
export type EditType = "text" | "number" | "select";

/**
 * Core's framework-neutral `ColumnDef` augmented with React-only rendering
 * concerns. Core never sees these; only the adapter/styled layer reads them.
 */
export type ReactColumnDef<T> = ColumnDef<T> & {
  /** Custom cell renderer. */
  cell?: (ctx: CellContext<T>) => ReactNode;
  /** Custom header content (overrides the string `header` for display). */
  headerCell?: () => ReactNode;
  /** Footer/aggregate cell renderer (gets the aggregated value). */
  footer?: (ctx: { value: unknown; column: ReactColumnDef<T> }) => ReactNode;
  /** Per-cell inline style — e.g. conditional formatting / heatmap fills. */
  cellStyle?: (ctx: CellContext<T>) => CSSProperties | undefined;
  /** Per-cell class name. */
  cellClassName?: (ctx: CellContext<T>) => string | undefined;
  /** Editor kind when `editable` (default "text"). */
  editType?: EditType;
  /** Options for an `editType: "select"` editor. */
  editOptions?: { label: string; value: unknown }[];
};

export interface UseTableOptions<T> extends Omit<TableOptions<T>, "columns"> {
  columns: ReactColumnDef<T>[];
  /**
   * Controlled view state. Any slice you pass (sort/filters/columns/grouping/
   * paging) becomes controlled — the grid reflects it, and you update it in
   * response to `onStateChange`. Omitted slices stay internally managed.
   */
  state?: TableStateSnapshot;
}

/**
 * Bind a core table store into React via `useSyncExternalStore`.
 *
 * The returned instance is stable across renders; reading its memoized models
 * (`getPageRows()`, `getRowModel()`, …) during render is safe because they
 * return referentially-stable values until their inputs actually change.
 */
export function useTable<T>(options: UseTableOptions<T>): TableInstance<T> {
  const [table] = useState(() => createTable<T>(options as unknown as TableOptions<T>));

  // Keep externally-owned options in sync. `setOptions` no-ops when unchanged,
  // so this does not cause an extra render on mount.
  useEffect(() => {
    table.setOptions({
      data: options.data,
      columns: options.columns as unknown as ColumnDef<T>[],
      pageSize: options.pageSize,
    });
  }, [table, options.data, options.columns, options.pageSize]);

  // Controlled state: reflect any provided slices into the store. Compares
  // per-key (JSON) so it only writes on a real change — no render loop when the
  // consumer echoes `onStateChange` back into `state`.
  const controlled = options.state;
  useEffect(() => {
    if (!controlled) return;
    const current = serializeTableState(table.getState()) as Record<string, unknown>;
    const next = controlled as Record<string, unknown>;
    const differs = Object.keys(next).some(
      (k) => JSON.stringify(next[k]) !== JSON.stringify(current[k]),
    );
    if (differs) applyTableState(table, controlled);
  }, [table, controlled]);

  useSyncExternalStore(table.subscribe, table.getState, table.getServerState);

  return table;
}

/**
 * Subscribe to a SINGLE row by id — the high-frequency render channel. A
 * "silent" `applyTransaction`/`enqueue` (e.g. a price tick) re-renders only the
 * components reading that row, not the whole grid. Pair with row virtualization
 * so a streaming feed touches just the visible, changed cells.
 */
export function useRowData<T>(table: TableInstance<T>, id: RowId): T | undefined {
  return useSyncExternalStore(
    (cb) => table.subscribeRow(id, cb),
    () => table.getRowById(id),
    () => table.getRowById(id),
  );
}
