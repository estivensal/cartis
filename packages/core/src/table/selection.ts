import type { RowId, SelectionState } from "../types";

export function emptySelection(): SelectionState {
  return { bulk: null, ids: new Set(), excluded: new Set() };
}

/** Whether a given row id is currently selected, under any selection regime. */
export function isSelected(sel: SelectionState, id: RowId): boolean {
  return sel.bulk === null ? sel.ids.has(id) : !sel.excluded.has(id);
}

/** Toggle a single row, returning a new selection (copy-on-write). */
export function toggleRow(sel: SelectionState, id: RowId): SelectionState {
  if (sel.bulk === null) {
    const ids = new Set(sel.ids);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    return { ...sel, ids };
  }
  // In a bulk regime, presence in `excluded` means "not selected".
  const excluded = new Set(sel.excluded);
  if (excluded.has(id)) excluded.delete(id);
  else excluded.add(id);
  return { ...sel, excluded };
}

/** Explicitly set a row's selected state. */
export function setRowSelected(
  sel: SelectionState,
  id: RowId,
  value: boolean,
): SelectionState {
  return isSelected(sel, id) === value ? sel : toggleRow(sel, id);
}

/**
 * Toggle an entire page: if every row on the page is already selected, deselect
 * them all; otherwise select them all. Works in any regime.
 */
export function togglePage(sel: SelectionState, pageIds: readonly RowId[]): SelectionState {
  const allSelected =
    pageIds.length > 0 && pageIds.every((id) => isSelected(sel, id));
  let next = sel;
  for (const id of pageIds) {
    next = setRowSelected(next, id, !allSelected);
  }
  return next;
}

export function allOnPageSelected(sel: SelectionState, pageIds: readonly RowId[]): boolean {
  return pageIds.length > 0 && pageIds.every((id) => isSelected(sel, id));
}

export function clearSelection(): SelectionState {
  return emptySelection();
}

/** Select every row matching the current filter (re-resolves as the filter changes). */
export function selectAllFiltered(): SelectionState {
  return { bulk: "filtered", ids: new Set(), excluded: new Set() };
}

/** Select every row in the entire dataset. */
export function selectAllRows(): SelectionState {
  return { bulk: "all", ids: new Set(), excluded: new Set() };
}

/**
 * Count selected rows. `filteredIds` is required to resolve the `"filtered"`
 * regime; `total` resolves `"all"`.
 */
export function selectedCount(
  sel: SelectionState,
  filteredIds: readonly RowId[],
  total: number,
): number {
  if (sel.bulk === null) return sel.ids.size;
  if (sel.bulk === "all") return Math.max(0, total - sel.excluded.size);
  let excluded = 0;
  for (const id of filteredIds) if (sel.excluded.has(id)) excluded++;
  return filteredIds.length - excluded;
}

/** Resolve the actual selected rows against the available data. */
export function selectedRows<T>(
  sel: SelectionState,
  allRows: readonly T[],
  filteredRows: readonly T[],
  getRowId: (row: T) => RowId,
): T[] {
  if (sel.bulk === "filtered") {
    return filteredRows.filter((r) => !sel.excluded.has(getRowId(r)));
  }
  if (sel.bulk === "all") {
    return allRows.filter((r) => !sel.excluded.has(getRowId(r)));
  }
  return allRows.filter((r) => sel.ids.has(getRowId(r)));
}
