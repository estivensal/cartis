import type {
  ColumnDef,
  ColumnFilter,
  Pin,
  ResolvedColumn,
  RowId,
  SortState,
  TableOptions,
  TableState,
} from "../types";
import { memo } from "../memo";
import { resolveColumns } from "./column";
import {
  buildSearchIndex,
  filterRows,
  pageCount,
  paginate,
  sortRows,
} from "./selectors";
import { applyColumnFilters, distinctValues } from "./filter";
import { aggregateRow } from "./aggregate";
import { buildGroupModel, type GridRow } from "./group";
import {
  allOnPageSelected,
  clearSelection,
  emptySelection,
  isSelected,
  selectAllFiltered,
  selectAllRows,
  selectedCount,
  selectedRows,
  togglePage,
  toggleRow,
} from "./selection";

export type Listener = () => void;

/**
 * A batch of row mutations applied by id. `update` rows are shallow-merged onto
 * the existing row (so you can send partial patches that include the id field);
 * `add` appends; `remove` drops by id.
 */
export interface RowTransaction<T> {
  update?: Partial<T>[];
  add?: T[];
  remove?: RowId[];
}

export interface TransactionOptions {
  /**
   * "Silent" updates change row values WITHOUT a global re-render or re-sort —
   * only per-row subscribers (`subscribeRow`) are notified. This is the
   * high-frequency path: a price tick repaints just that row's cells. Default
   * true for `enqueue`, false for a direct `applyTransaction`.
   */
  silent?: boolean;
}

export interface TableInstance<T> {
  // ── Store contract (TanStack-style; consumed by framework adapters) ──
  getState(): TableState<T>;
  getServerState(): TableState<T>;
  setState(updater: Partial<TableState<T>> | ((prev: TableState<T>) => TableState<T>)): void;
  subscribe(listener: Listener): () => void;
  /** Sync externally-owned options (data, columns, pageSize, rowCount) into state. */
  setOptions(opts: Partial<Pick<TableOptions<T>, "data" | "columns" | "pageSize" | "rowCount">>): void;
  getRowId(row: T): RowId;

  // ── High-frequency / streaming updates ──
  /** O(1) row lookup by id. */
  getRowById(id: RowId): T | undefined;
  /** Apply a batch of row mutations by id. Default emits a global update. */
  applyTransaction(tx: RowTransaction<T>, options?: TransactionOptions): void;
  /** Queue a transaction; queued txns coalesce and flush once per animation frame. */
  enqueue(tx: RowTransaction<T>, options?: TransactionOptions): void;
  /** Force any queued transactions to apply immediately. */
  flush(): void;
  /** Subscribe to changes for a single row id (the per-cell/row update channel). */
  subscribeRow(id: RowId, listener: Listener): () => void;

  // ── Derived models (memoized → referentially stable) ──
  /** All resolved columns (natural order) — for a visibility/columns menu. */
  getColumns(): ResolvedColumn<T>[];
  /** Visible columns arranged left-pinned → center → right-pinned, in display order. */
  getVisibleColumns(): ResolvedColumn<T>[];
  /** Effective width (state override ?? column def). */
  getColumnWidth(id: string): number | undefined;
  getFilteredRows(): T[];
  /** Full filtered + sorted set — the entry point for virtualization. */
  getRowModel(): T[];
  /** Current page slice of the row model. */
  getPageRows(): T[];
  /** Flat render model: grouped headers + leaves (respecting expansion), or page leaves. */
  getGridRows(): GridRow<T>[];
  /** Per-column aggregates over the filtered rows (footer/summary totals). */
  getFooterAggregates(): Record<string, unknown>;
  /** Distinct values of a column for a faceted "select" filter. */
  getFacetValues(id: string): unknown[];
  getPageCount(): number;
  getTotalRows(): number;

  // ── Column filters ──
  getColumnFilter(id: string): unknown;
  setColumnFilter(id: string, value: unknown): void;
  setColumnFilters(filters: ColumnFilter[]): void;
  clearColumnFilters(): void;

  // ── Column state: visibility / order / width / pinning ──
  isColumnVisible(id: string): boolean;
  setColumnVisible(id: string, visible: boolean): void;
  toggleColumnVisible(id: string): void;
  setColumnOrder(order: string[]): void;
  moveColumn(id: string, toIndex: number): void;
  setColumnWidth(id: string, width: number): void;
  getColumnPin(id: string): Pin | null;
  setColumnPin(id: string, pin: Pin | null): void;

  // ── Grouping / expansion ──
  setGroupBy(ids: string[]): void;
  toggleGroupColumn(id: string): void;
  isExpanded(key: string): boolean;
  toggleExpanded(key: string): void;
  setExpanded(expanded: Record<string, boolean>): void;

  // ── Sorting / filtering / pagination actions ──
  /** Single-column tri-state sort (asc → desc → none); replaces any multi-sort. */
  setSort(columnId: string): void;
  /**
   * Tri-state a column within the sort priority list. With `additive` (e.g. the
   * user shift-clicks a header), the column is cycled in place while the other
   * keys are kept; without it, the column replaces the whole sort.
   */
  toggleSort(columnId: string, additive?: boolean): void;
  setSortState(sort: SortState | null): void;
  /** Replace the entire ordered sort-key list (primary first). */
  setSortBy(sortBy: SortState[]): void;
  /** The current ordered sort keys (primary first); empty when unsorted. */
  getSortBy(): SortState[];
  setQuery(query: string): void;
  setPage(page: number): void;
  setPageSize(size: number): void;

  // ── Selection ──
  isRowSelected(id: RowId): boolean;
  isAllOnPageSelected(): boolean;
  toggleRow(id: RowId): void;
  toggleAllOnPage(): void;
  selectAllFiltered(): void;
  selectAllRows(): void;
  clearSelection(): void;
  getSelectedRowModel(): T[];
  /** Total selected across the resolved selection regime. */
  getSelectedCount(): number;
  /** Selected rows on the current page only. */
  getSelectedOnPageCount(): number;
}

export function createTable<T>(options: TableOptions<T>): TableInstance<T> {
  const getRowId: (row: T) => RowId =
    options.getRowId ?? ((row: T) => (row as { id: RowId }).id);

  // Seed the sort: an explicit `sortBy` list wins; otherwise lift a single
  // `sort` into a one-element list. `sort` is kept as a mirror of `sortBy[0]`.
  const initialSortBy: SortState[] =
    options.initialState?.sortBy ??
    (options.initialState?.sort ? [options.initialState.sort] : []);

  // Seed pinning from the columns' `pin` unless explicitly provided.
  const initResolved = resolveColumns(options.columns);
  const seededPinning = options.initialState?.columnPinning ?? {
    left: initResolved.filter((c) => c.pin === "left").map((c) => c.id),
    right: initResolved.filter((c) => c.pin === "right").map((c) => c.id),
  };
  let rowCount = options.rowCount;

  let state: TableState<T> = {
    data: options.data,
    columns: options.columns,
    sort: initialSortBy[0] ?? null,
    sortBy: initialSortBy,
    query: options.initialState?.query ?? "",
    page: options.initialState?.page ?? 0,
    pageSize: options.pageSize ?? 10,
    selection: emptySelection(),
    columnFilters: options.initialState?.columnFilters ?? [],
    columnOrder: options.initialState?.columnOrder ?? [],
    columnVisibility: options.initialState?.columnVisibility ?? {},
    columnWidths: options.initialState?.columnWidths ?? {},
    columnPinning: seededPinning,
    groupBy: options.initialState?.groupBy ?? [],
    expanded: options.initialState?.expanded ?? {},
    manual: options.manual ?? false,
  };

  // Stable snapshot for SSR (must match between server render and hydration).
  const serverState = state;

  const listeners = new Set<Listener>();
  function emit() {
    for (const l of listeners) l();
  }

  // Per-row subscribers — the fine-grained channel for high-frequency updates.
  const rowListeners = new Map<RowId, Set<Listener>>();
  function notifyRows(ids: Iterable<RowId>) {
    for (const id of ids) {
      const set = rowListeners.get(id);
      if (set) for (const l of set) l();
    }
  }

  // ── Memoized derivation chain. Each reads the current `state` binding. ──
  const columnsMemo = memo(
    () => [state.columns] as const,
    ([columns]) => resolveColumns(columns),
  );
  // O(1) row lookup, rebuilt only when the data array identity changes.
  const rowIndexMemo = memo(
    () => [state.data] as const,
    ([data]) => {
      const map = new Map<RowId, T>();
      for (const row of data) map.set(getRowId(row), row);
      return map;
    },
  );
  const searchIndexMemo = memo(
    () => [state.data, columnsMemo()] as const,
    ([data, columns]) => buildSearchIndex(data, columns),
  );
  // Global text filter, then per-column filters. In manual (server) mode the
  // data is already filtered/sorted/paged upstream — pass it straight through.
  const textFilteredMemo = memo(
    () => [state.data, state.query, searchIndexMemo()] as const,
    ([data, query, index]) => filterRows(data, query, index),
  );
  const filteredMemo = memo(
    () => [textFilteredMemo(), columnsMemo(), state.columnFilters, state.manual, state.data] as const,
    ([base, columns, filters, manual, data]) =>
      manual ? data : applyColumnFilters(base, columns, filters),
  );
  const sortedMemo = memo(
    () => [filteredMemo(), columnsMemo(), state.sortBy, state.manual] as const,
    ([filtered, columns, sortBy, manual]) =>
      manual ? (filtered as T[]) : sortRows(filtered, columns, sortBy, getRowId),
  );
  const pageRowsMemo = memo(
    () => [sortedMemo(), state.page, state.pageSize, state.manual] as const,
    ([sorted, page, size, manual]) => (manual ? sorted : paginate(sorted, page, size)),
  );
  const visibleColumnsMemo = memo(
    () =>
      [
        columnsMemo(),
        state.columnOrder,
        state.columnVisibility,
        state.columnPinning,
      ] as const,
    ([columns, order, visibility, pinning]) => arrangeColumns(columns, order, visibility, pinning),
  );
  // Grid rows are built from the current PAGE slice so grouping respects
  // pagination (groups form within each page). Ungrouped → page rows as leaves.
  const gridRowsMemo = memo(
    () => [pageRowsMemo(), columnsMemo(), state.groupBy, state.expanded] as const,
    ([pageRows, columns, groupBy, expanded]) =>
      groupBy.length
        ? buildGroupModel(pageRows, columns, groupBy, expanded)
        : pageRows.map((row) => ({ kind: "leaf" as const, row, depth: 0 })),
  );
  const footerMemo = memo(
    () => [visibleColumnsMemo(), filteredMemo()] as const,
    ([columns, filtered]) => aggregateRow(columns, filtered),
  );
  const pageIdsMemo = memo(
    () => [pageRowsMemo()] as const,
    ([rows]) => rows.map(getRowId),
  );
  const selectedRowsMemo = memo(
    () => [state.selection, state.data, filteredMemo()] as const,
    ([selection, data, filtered]) => selectedRows(selection, data, filtered, getRowId),
  );

  function setState(
    updater: Partial<TableState<T>> | ((prev: TableState<T>) => TableState<T>),
  ): void {
    const next =
      typeof updater === "function" ? updater(state) : { ...state, ...updater };
    if (next === state) return;
    state = next;
    emit();
    // Notify on any view-state change (sort/filter/columns/page/selection…) — for
    // persistence, URL sync, controlled state, and server-mode refetch. NOT fired
    // by streaming transactions (those are data, and bypass setState).
    options.onStateChange?.(state);
  }

  // ── Transactional updates (the high-frequency path) ──
  function applyTransaction(tx: RowTransaction<T>, opts: TransactionOptions = {}): void {
    const changed = new Set<RowId>(); // deduped: coalesced ticks repeat ids
    let next = state.data;
    let structural = false; // adds/removes change the row set → can't stay "silent"

    if (tx.remove && tx.remove.length) {
      const removeSet = new Set(tx.remove);
      next = next.filter((r) => !removeSet.has(getRowId(r)));
      for (const id of tx.remove) changed.add(id);
      structural = true;
    }
    if (tx.update && tx.update.length) {
      if (next === state.data) next = next.slice();
      const pos = new Map<RowId, number>();
      next.forEach((r, i) => pos.set(getRowId(r), i));
      for (const patch of tx.update) {
        const id = getRowId(patch as T);
        const i = pos.get(id);
        if (i == null) continue;
        next[i] = { ...(next[i] as T), ...patch };
        changed.add(id);
      }
    }
    if (tx.add && tx.add.length) {
      if (next === state.data) next = next.slice();
      next = next.concat(tx.add);
      for (const row of tx.add) changed.add(getRowId(row));
      structural = true;
    }
    if (next === state.data) return; // nothing changed

    state = { ...state, data: next };
    // Silent value-only ticks: repaint just the affected rows. Structural
    // changes (add/remove) or an explicit non-silent call do a full update.
    if (opts.silent && !structural) {
      notifyRows(changed);
    } else {
      notifyRows(changed);
      emit();
    }
  }

  // rAF-coalesced queue: many ticks → at most one flush per frame.
  let queued: RowTransaction<T>[] = [];
  let queuedSilent = true;
  let scheduled = false;
  function flush(): void {
    if (!queued.length) {
      scheduled = false;
      return;
    }
    const merged: Required<RowTransaction<T>> = { update: [], add: [], remove: [] };
    for (const tx of queued) {
      if (tx.update) merged.update.push(...tx.update);
      if (tx.add) merged.add.push(...tx.add);
      if (tx.remove) merged.remove.push(...tx.remove);
    }
    queued = [];
    scheduled = false;
    const silent = queuedSilent;
    queuedSilent = true; // reset for the next batch
    applyTransaction(merged, { silent });
  }
  function enqueue(tx: RowTransaction<T>, opts: TransactionOptions = {}): void {
    queued.push(tx);
    if (opts.silent === false) queuedSilent = false;
    if (scheduled) return;
    scheduled = true;
    schedule(flush);
  }

  const instance: TableInstance<T> = {
    getState: () => state,
    getServerState: () => serverState,
    setState,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setOptions(opts) {
      if (opts.rowCount !== undefined) rowCount = opts.rowCount;
      setState((prev) => {
        const data = opts.data ?? prev.data;
        const columns = opts.columns ?? prev.columns;
        const pageSize = opts.pageSize ?? prev.pageSize;
        if (data === prev.data && columns === prev.columns && pageSize === prev.pageSize) {
          return prev; // no change → setState bails, no re-render
        }
        return { ...prev, data, columns, pageSize };
      });
    },
    getRowId,

    getRowById: (id) => rowIndexMemo().get(id),
    applyTransaction,
    enqueue,
    flush,
    subscribeRow(id, listener) {
      let set = rowListeners.get(id);
      if (!set) {
        set = new Set();
        rowListeners.set(id, set);
      }
      set.add(listener);
      return () => {
        const s = rowListeners.get(id);
        if (!s) return;
        s.delete(listener);
        if (s.size === 0) rowListeners.delete(id);
      };
    },

    getColumns: columnsMemo,
    getVisibleColumns: visibleColumnsMemo,
    getColumnWidth: (id) => {
      const w = state.columnWidths[id];
      if (w != null) return w;
      return columnsMemo().find((c) => c.id === id)?.width;
    },
    getFilteredRows: filteredMemo,
    getRowModel: sortedMemo,
    getPageRows: pageRowsMemo,
    getGridRows: gridRowsMemo,
    getFooterAggregates: footerMemo,
    getFacetValues: (id) => {
      const col = columnsMemo().find((c) => c.id === id);
      return col ? distinctValues(state.data, col) : [];
    },
    getPageCount: () =>
      state.manual
        ? pageCount(rowCount ?? state.data.length, state.pageSize)
        : pageCount(filteredMemo().length, state.pageSize),
    getTotalRows: () => (state.manual ? rowCount ?? state.data.length : filteredMemo().length),

    setSort(columnId) {
      setState((prev) => withSortBy(prev, cycleSingle(prev.sort, columnId)));
    },
    toggleSort(columnId, additive = false) {
      setState((prev) => {
        if (!additive) return withSortBy(prev, cycleSingle(prev.sort, columnId));
        // Additive: cycle this column in place, keeping the other keys' order.
        const idx = prev.sortBy.findIndex((s) => s.id === columnId);
        if (idx === -1) {
          return withSortBy(prev, [...prev.sortBy, { id: columnId, dir: "asc" }]);
        }
        const current = prev.sortBy[idx] as SortState;
        const next = prev.sortBy.slice();
        if (current.dir === "asc") next[idx] = { id: columnId, dir: "desc" };
        else next.splice(idx, 1); // desc → remove from the priority list
        return withSortBy(prev, next);
      });
    },
    setSortState(sort) {
      setState((prev) => withSortBy(prev, sort ? [sort] : []));
    },
    setSortBy(sortBy) {
      setState((prev) => withSortBy(prev, sortBy));
    },
    getSortBy: () => state.sortBy,
    setQuery(query) {
      setState((prev) => ({ ...prev, query, page: 0 }));
    },
    setPage(page) {
      setState((prev) => {
        const total = prev.manual ? rowCount ?? prev.data.length : filteredMemo().length;
        const max = pageCount(total, prev.pageSize) - 1;
        const clamped = Math.min(Math.max(0, page), Math.max(0, max));
        return clamped === prev.page ? prev : { ...prev, page: clamped };
      });
    },
    setPageSize(size) {
      setState((prev) => ({ ...prev, pageSize: size, page: 0 }));
    },

    // ── Column filters ──
    getColumnFilter: (id) => state.columnFilters.find((f) => f.id === id)?.value,
    setColumnFilter(id, value) {
      setState((prev) => {
        const rest = prev.columnFilters.filter((f) => f.id !== id);
        const cleared = value == null || value === "";
        const next = cleared ? rest : [...rest, { id, value }];
        return { ...prev, columnFilters: next, page: 0 };
      });
    },
    setColumnFilters(filters) {
      setState((prev) => ({ ...prev, columnFilters: filters, page: 0 }));
    },
    clearColumnFilters() {
      setState((prev) => (prev.columnFilters.length ? { ...prev, columnFilters: [], page: 0 } : prev));
    },

    // ── Column state ──
    isColumnVisible: (id) => {
      const v = state.columnVisibility[id];
      if (v != null) return v;
      return !columnsMemo().find((c) => c.id === id)?.def.hidden;
    },
    setColumnVisible(id, visible) {
      setState((prev) => ({
        ...prev,
        columnVisibility: { ...prev.columnVisibility, [id]: visible },
      }));
    },
    toggleColumnVisible(id) {
      instance.setColumnVisible(id, !instance.isColumnVisible(id));
    },
    setColumnOrder(order) {
      setState((prev) => ({ ...prev, columnOrder: order }));
    },
    moveColumn(id, toIndex) {
      setState((prev) => {
        const current =
          prev.columnOrder.length ? prev.columnOrder.slice() : columnsMemo().map((c) => c.id);
        const from = current.indexOf(id);
        if (from === -1) return prev;
        current.splice(from, 1);
        current.splice(Math.max(0, Math.min(current.length, toIndex)), 0, id);
        return { ...prev, columnOrder: current };
      });
    },
    setColumnWidth(id, width) {
      setState((prev) => ({ ...prev, columnWidths: { ...prev.columnWidths, [id]: width } }));
    },
    getColumnPin: (id) =>
      state.columnPinning.left.includes(id)
        ? "left"
        : state.columnPinning.right.includes(id)
          ? "right"
          : null,
    setColumnPin(id, pin) {
      setState((prev) => {
        const left = prev.columnPinning.left.filter((x) => x !== id);
        const right = prev.columnPinning.right.filter((x) => x !== id);
        if (pin === "left") left.push(id);
        else if (pin === "right") right.push(id);
        return { ...prev, columnPinning: { left, right } };
      });
    },

    // ── Grouping / expansion ──
    setGroupBy(ids) {
      setState((prev) => ({ ...prev, groupBy: ids, page: 0 }));
    },
    toggleGroupColumn(id) {
      setState((prev) => {
        const has = prev.groupBy.includes(id);
        return {
          ...prev,
          groupBy: has ? prev.groupBy.filter((g) => g !== id) : [...prev.groupBy, id],
          page: 0,
        };
      });
    },
    isExpanded: (key) => state.expanded[key] ?? true,
    toggleExpanded(key) {
      setState((prev) => ({
        ...prev,
        expanded: { ...prev.expanded, [key]: !(prev.expanded[key] ?? true) },
      }));
    },
    setExpanded(expanded) {
      setState((prev) => ({ ...prev, expanded }));
    },

    isRowSelected: (id) => isSelected(state.selection, id),
    isAllOnPageSelected: () => allOnPageSelected(state.selection, pageIdsMemo()),
    toggleRow(id) {
      setState((prev) => ({ ...prev, selection: toggleRow(prev.selection, id) }));
    },
    toggleAllOnPage() {
      setState((prev) => ({
        ...prev,
        selection: togglePage(prev.selection, pageIdsMemo()),
      }));
    },
    selectAllFiltered() {
      setState((prev) => ({ ...prev, selection: selectAllFiltered() }));
    },
    selectAllRows() {
      setState((prev) => ({ ...prev, selection: selectAllRows() }));
    },
    clearSelection() {
      setState((prev) => ({ ...prev, selection: clearSelection() }));
    },
    getSelectedRowModel: selectedRowsMemo,
    getSelectedCount: () =>
      selectedCount(state.selection, pageIdsMemoAllFiltered(), state.data.length),
    getSelectedOnPageCount: () =>
      pageIdsMemo().filter((id) => isSelected(state.selection, id)).length,
  };

  // The "filtered" selection regime counts against every filtered row, not just
  // the current page — resolve ids lazily to keep this O(filtered) only when read.
  function pageIdsMemoAllFiltered(): RowId[] {
    return filteredMemo().map(getRowId);
  }

  return instance;
}

/**
 * Apply a new ordered sort list, keeping the `sort` mirror in sync with
 * `sortBy[0]` and resetting to the first page (the prior page may not exist
 * under the new order). No-ops to the same reference if nothing changed.
 */
function withSortBy<T>(prev: TableState<T>, sortBy: SortState[]): TableState<T> {
  return { ...prev, sortBy, sort: sortBy[0] ?? null, page: 0 };
}

/**
 * Schedule a flush on the next animation frame, falling back to a microtask /
 * timeout where rAF is unavailable (SSR, Node tests). Keeps the engine
 * environment-agnostic while still coalescing high-frequency updates per frame.
 */
function schedule(fn: () => void): void {
  const g = globalThis as {
    requestAnimationFrame?: (cb: () => void) => unknown;
    setTimeout?: (cb: () => void, ms?: number) => unknown;
  };
  if (typeof g.requestAnimationFrame === "function") g.requestAnimationFrame(fn);
  else if (typeof g.setTimeout === "function") g.setTimeout(fn, 16);
  else Promise.resolve().then(fn);
}

/** Tri-state a single column (asc → desc → none) as a one-element sort list. */
function cycleSingle(current: SortState | null, columnId: string): SortState[] {
  if (!current || current.id !== columnId) return [{ id: columnId, dir: "asc" }];
  if (current.dir === "asc") return [{ id: columnId, dir: "desc" }];
  return [];
}

/**
 * Arrange columns for display: apply column order, drop hidden columns, then
 * group as [left-pinned, center, right-pinned] (pinned in their pinning order).
 */
function arrangeColumns<T>(
  columns: readonly ResolvedColumn<T>[],
  order: readonly string[],
  visibility: Readonly<Record<string, boolean>>,
  pinning: { left: string[]; right: string[] },
): ResolvedColumn<T>[] {
  let ordered: ResolvedColumn<T>[];
  if (order.length) {
    const byId = new Map(columns.map((c) => [c.id, c]));
    const seen = new Set<string>();
    ordered = [];
    for (const id of order) {
      const c = byId.get(id);
      if (c) {
        ordered.push(c);
        seen.add(id);
      }
    }
    for (const c of columns) if (!seen.has(c.id)) ordered.push(c);
  } else {
    ordered = columns.slice();
  }

  const visible = ordered.filter((c) => visibility[c.id] ?? !c.def.hidden);
  const leftSet = new Set(pinning.left);
  const rightSet = new Set(pinning.right);
  const pick = (ids: string[]) =>
    ids.map((id) => visible.find((c) => c.id === id)).filter((c): c is ResolvedColumn<T> => !!c);
  const left = pick(pinning.left);
  const right = pick(pinning.right);
  const center = visible.filter((c) => !leftSet.has(c.id) && !rightSet.has(c.id));
  return [...left, ...center, ...right];
}

export type { ColumnDef, TableState };
