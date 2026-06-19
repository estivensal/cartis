// ─── Core, framework-neutral types ─────────────────────────────────────────────
// Nothing in this file (or this package) references React or the DOM.

export type RowId = string | number;

/** The minimum shape a row must satisfy. Override resolution via `getRowId`. */
export interface RowLike {
  id?: RowId;
}

export type SortDir = "asc" | "desc";
export type Align = "left" | "center" | "right";
export type NullsOrder = "first" | "last";

/**
 * How a column's values are compared. `"auto"` sniffs the first non-null value.
 * A function is a full custom comparator over the rows (sign flipped for `desc`).
 */
export type SortType =
  | "auto"
  | "number"
  | "string"
  | "boolean"
  | "date";

export interface SortState {
  id: string;
  dir: SortDir;
}

// ── Column filtering / aggregation ──────────────────────────────────────────────

/** Built-in per-column filter kinds (or supply a custom predicate). */
export type ColumnFilterKind = "text" | "number" | "select" | "date" | "boolean";

/** Predicate for a custom column filter: keep the row when it returns true. */
export type FilterPredicate<T> = (value: unknown, filterValue: unknown, row: T) => boolean;

/** An active per-column filter value (shape depends on the column's filter kind). */
export interface ColumnFilter {
  id: string;
  /** text: string · number/date: [min,max] · select: unknown[] · boolean: boolean */
  value: unknown;
}

/** Built-in aggregation functions for grouped/footer cells. */
export type AggFn = "sum" | "avg" | "min" | "max" | "count" | "uniqueCount" | "first";

/** Aggregator: built-in name, or a custom reducer over the group's values/rows. */
export type Aggregator<T> = AggFn | ((values: unknown[], rows: T[]) => unknown);

/** Where a column is frozen, if anywhere. */
export type Pin = "left" | "right";

/** Per-column pinning: ordered id lists pinned to each edge. */
export interface ColumnPinning {
  left: string[];
  right: string[];
}

// ── Column definitions: a discriminated union, strongly typed, no JSX ──────────

interface ColumnDefBase<T> {
  /** Display label for the header. */
  header: string;
  /** Enables sorting on this column. */
  sortable?: boolean;
  align?: Align;
  /** Comparator strategy or a full custom `(a, b) => number` over rows. */
  sortType?: SortType | ((a: T, b: T) => number);
  /** Where null/undefined/NaN values land. Defaults to `"last"`. */
  nulls?: NullsOrder;
  /** Include this column's value in the global text filter. Defaults to `true` for accessor columns. */
  enableSearch?: boolean;
  /** Fixed/initial column width in px. */
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  /** Freeze the column to an edge (sticky while scrolling horizontally). */
  pin?: Pin;
  /** Per-column filter: a built-in kind or a custom predicate. */
  filter?: ColumnFilterKind | FilterPredicate<T>;
  /** How this column's values roll up in grouped/footer rows. */
  aggregate?: Aggregator<T>;
  /** Allow inline editing of this column's cells. */
  editable?: boolean;
  /** Start hidden (toggle via column visibility). */
  hidden?: boolean;
  /** Escape hatch for renderer hints, export formats, etc. Never read by core logic. */
  meta?: Record<string, unknown>;
}

/** Column backed by a key on the row object — value is strongly typed as `T[K]`. */
export interface AccessorKeyColumn<T> extends ColumnDefBase<T> {
  accessorKey: keyof T & (string | number);
  id?: string;
  accessorFn?: never;
}

/** Computed/derived column. Requires an explicit `id`. */
export interface AccessorFnColumn<T, V = unknown> extends ColumnDefBase<T> {
  id: string;
  accessorFn: (row: T) => V;
  accessorKey?: never;
}

/** Display-only column (selection checkbox, row actions). No value. */
export interface DisplayColumn<T> extends ColumnDefBase<T> {
  id: string;
  accessorKey?: never;
  accessorFn?: never;
}

export type ColumnDef<T> =
  | AccessorKeyColumn<T>
  | AccessorFnColumn<T>
  | DisplayColumn<T>;

/** A column after normalization: every column has a stable id and value accessor. */
export interface ResolvedColumn<T> {
  id: string;
  def: ColumnDef<T>;
  header: string;
  sortable: boolean;
  align: Align;
  nulls: NullsOrder;
  searchable: boolean;
  /** Whether the column reads a value from the row (vs. display-only). */
  isAccessor: boolean;
  /** Returns the cell value for a row; `undefined` for display columns. */
  getValue: (row: T) => unknown;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  pin?: Pin;
  /** Built-in filter kind, or a custom predicate, or undefined (not filterable). */
  filter?: ColumnFilterKind | FilterPredicate<T>;
  aggregate?: Aggregator<T>;
  editable: boolean;
}

// ── Selection ──────────────────────────────────────────────────────────────────

/**
 * Selection is expressed in two regimes so it stays O(1) even for huge datasets:
 *  - `bulk: null`        → individual selection; `ids` holds the selected rows.
 *  - `bulk: "filtered"`  → every row matching the current filter is selected
 *                          EXCEPT those in `excluded` (re-resolves as the filter changes).
 *  - `bulk: "all"`       → every row in the dataset is selected EXCEPT `excluded`.
 */
export interface SelectionState {
  bulk: null | "filtered" | "all";
  ids: Set<RowId>;
  excluded: Set<RowId>;
}

// ── Table state: the single source of truth held by the store ───────────────────

export interface TableState<T> {
  data: T[];
  columns: ColumnDef<T>[];
  /**
   * Highest-priority sort key, or null. Maintained as a convenience mirror of
   * `sortBy[0]` so single-sort consumers can keep reading `state.sort`.
   */
  sort: SortState | null;
  /**
   * Full ordered list of sort keys (primary first). Empty = unsorted. This is
   * the source of truth; `sort` always equals `sortBy[0] ?? null`.
   */
  sortBy: SortState[];
  query: string;
  page: number;
  pageSize: number;
  selection: SelectionState;
  /** Active per-column filters (ANDed with each other and the global query). */
  columnFilters: ColumnFilter[];
  /** Display order of column ids. Empty = the columns' natural order. */
  columnOrder: string[];
  /** id → visible. Absent ids default to visible (unless the column is `hidden`). */
  columnVisibility: Record<string, boolean>;
  /** id → width in px (overrides the column's `width`). */
  columnWidths: Record<string, number>;
  /** Columns frozen to each edge. */
  columnPinning: ColumnPinning;
  /** Column ids to group rows by (in order); empty = flat. */
  groupBy: string[];
  /** Group key → expanded. Absent = collapsed unless `expandedDefault`. */
  expanded: Record<string, boolean>;
  /**
   * Server mode: when true, the store does NOT filter/sort/paginate locally —
   * it assumes `data` is already the correct page and exposes state via
   * `onStateChange` so you can refetch.
   */
  manual: boolean;
}

export type InitialTableState<T> = Partial<
  Pick<
    TableState<T>,
    | "sort"
    | "sortBy"
    | "query"
    | "page"
    | "columnFilters"
    | "columnOrder"
    | "columnVisibility"
    | "columnWidths"
    | "columnPinning"
    | "groupBy"
    | "expanded"
  >
>;

export interface TableOptions<T> {
  data: T[];
  columns: ColumnDef<T>[];
  pageSize?: number;
  /** Derive a stable id per row. Defaults to `row.id`. */
  getRowId?: (row: T) => RowId;
  initialState?: InitialTableState<T>;
  /** Server mode — delegate filter/sort/paginate to you (see TableState.manual). */
  manual?: boolean;
  /** Total row count in server mode (since `data` is only the current page). */
  rowCount?: number;
  /** Fires after any state change in server mode so you can refetch. */
  onStateChange?: (state: TableState<T>) => void;
}
