// ─── Tree data ──────────────────────────────────────────────────────────────
// Flatten hierarchical rows (parent → children via `getSubRows`) into a render-
// ready list honoring expand/collapse, with depth and a hasChildren flag. Pure /
// framework-neutral; mirrors the grouping model but over real data hierarchy.

import type { RowId } from "../types";

export interface TreeRow<T> {
  row: T;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  id: RowId;
}

/**
 * Depth-first flatten of `rows`. Children come from `getSubRows(row)`. A node's
 * children are included only when `expanded[id]` is true (or `expandedDefault`).
 */
export function buildTreeModel<T>(
  rows: readonly T[],
  getSubRows: (row: T) => T[] | undefined,
  getRowId: (row: T) => RowId,
  expanded: Record<string, boolean>,
  expandedDefault = false,
): TreeRow<T>[] {
  const out: TreeRow<T>[] = [];
  const walk = (list: readonly T[], depth: number) => {
    for (const row of list) {
      const children = getSubRows(row);
      const hasChildren = !!children && children.length > 0;
      const id = getRowId(row);
      const isExpanded = hasChildren && (expanded[String(id)] ?? expandedDefault);
      out.push({ row, depth, hasChildren, expanded: isExpanded, id });
      if (isExpanded && children) walk(children, depth + 1);
    }
  };
  walk(rows, 0);
  return out;
}
