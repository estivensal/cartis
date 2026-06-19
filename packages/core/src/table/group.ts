// ─── Grouping ─────────────────────────────────────────────────────────────────
// Group the row model by one or more columns into a FLAT, render-ready list of
// group-header and leaf rows that respects expand/collapse state. Each group
// header carries its child count and per-column aggregates. Pure / framework-neutral.

import type { ResolvedColumn } from "../types";
import { aggregateRow } from "./aggregate";

export interface LeafRow<T> {
  kind: "leaf";
  row: T;
  depth: number;
}

export interface GroupRow {
  kind: "group";
  /** Stable key across renders (path of group values) — also the expand key. */
  key: string;
  /** Column id this level groups by. */
  columnId: string;
  /** The shared value of this group. */
  value: unknown;
  depth: number;
  /** Number of leaf rows under this group (all descendants). */
  count: number;
  /** Per-column aggregates over this group's leaf rows. */
  aggregates: Record<string, unknown>;
  expanded: boolean;
}

export type GridRow<T> = LeafRow<T> | GroupRow;

export interface GroupOptions {
  /** Expand state when a group key isn't present in `expanded`. Default true. */
  expandedDefault?: boolean;
}

/**
 * Build the flattened grouped model. With an empty `groupBy`, returns the rows
 * as leaves unchanged. Group display order follows first-encounter of each value.
 */
export function buildGroupModel<T>(
  rows: readonly T[],
  columns: readonly ResolvedColumn<T>[],
  groupBy: readonly string[],
  expanded: Record<string, boolean>,
  options: GroupOptions = {},
): GridRow<T>[] {
  const expandedDefault = options.expandedDefault ?? true;
  const out: GridRow<T>[] = [];
  if (groupBy.length === 0) {
    for (const row of rows) out.push({ kind: "leaf", row, depth: 0 });
    return out;
  }
  groupInto(rows, columns, groupBy, 0, "", expanded, expandedDefault, out);
  return out;
}

function groupInto<T>(
  rows: readonly T[],
  columns: readonly ResolvedColumn<T>[],
  groupBy: readonly string[],
  depth: number,
  parentKey: string,
  expanded: Record<string, boolean>,
  expandedDefault: boolean,
  out: GridRow<T>[],
): void {
  const columnId = groupBy[depth] as string;
  const col = columns.find((c) => c.id === columnId);
  if (!col) {
    for (const row of rows) out.push({ kind: "leaf", row, depth });
    return;
  }

  // Preserve first-encounter order of group values.
  const groups = new Map<unknown, T[]>();
  for (const row of rows) {
    const v = col.getValue(row);
    let arr = groups.get(v);
    if (!arr) {
      arr = [];
      groups.set(v, arr);
    }
    arr.push(row);
  }

  for (const [value, groupRows] of groups) {
    const key = `${parentKey}${columnId}=${String(value)}`;
    const isExpanded = expanded[key] ?? expandedDefault;
    out.push({
      kind: "group",
      key,
      columnId,
      value,
      depth,
      count: groupRows.length,
      aggregates: aggregateRow(columns, groupRows),
      expanded: isExpanded,
    });
    if (!isExpanded) continue;
    if (depth + 1 < groupBy.length) {
      groupInto(groupRows, columns, groupBy, depth + 1, `${key}>`, expanded, expandedDefault, out);
    } else {
      for (const row of groupRows) out.push({ kind: "leaf", row, depth: depth + 1 });
    }
  }
}
