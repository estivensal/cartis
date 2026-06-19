// ─── Per-column filtering ───────────────────────────────────────────────────────
// Built-in filter kinds (text / number / select / date / boolean) plus custom
// predicates, ANDed together (and with the global text query in the store). Pure
// and framework-neutral; the UI just edits `ColumnFilter` values in state.

import type { ColumnFilter, ResolvedColumn } from "../types";
import { isNil } from "./compare";

function asTime(v: unknown): number {
  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v;
  const t = new Date(v as string).getTime();
  return Number.isNaN(t) ? NaN : t;
}

/** Does one cell value pass one column filter? Empty/blank filters pass everything. */
export function matchesColumnFilter<T>(
  col: ResolvedColumn<T>,
  filterValue: unknown,
  cellValue: unknown,
  row: T,
): boolean {
  if (filterValue == null || filterValue === "") return true;

  const kind = col.filter;
  if (typeof kind === "function") return kind(cellValue, filterValue, row);

  switch (kind) {
    case "text": {
      const q = String(filterValue).trim().toLowerCase();
      if (!q) return true;
      if (isNil(cellValue)) return false;
      return String(cellValue).toLowerCase().includes(q);
    }
    case "number": {
      const [min, max] = filterValue as [number | null, number | null];
      if (min == null && max == null) return true;
      const n = Number(cellValue);
      if (!Number.isFinite(n)) return false;
      if (min != null && n < min) return false;
      if (max != null && n > max) return false;
      return true;
    }
    case "date": {
      const [from, to] = filterValue as [unknown, unknown];
      if (from == null && to == null) return true;
      const t = asTime(cellValue);
      if (Number.isNaN(t)) return false;
      if (from != null && t < asTime(from)) return false;
      if (to != null && t > asTime(to)) return false;
      return true;
    }
    case "select": {
      const allowed = filterValue as unknown[];
      if (!Array.isArray(allowed) || allowed.length === 0) return true;
      return allowed.some((a) => a === cellValue);
    }
    case "boolean": {
      return Boolean(cellValue) === Boolean(filterValue);
    }
    default:
      // No declared filter kind → treat as a case-insensitive text contains.
      if (isNil(cellValue)) return false;
      return String(cellValue).toLowerCase().includes(String(filterValue).toLowerCase());
  }
}

/** Keep rows passing ALL active column filters. Returns the input when none active. */
export function applyColumnFilters<T>(
  rows: readonly T[],
  columns: readonly ResolvedColumn<T>[],
  filters: readonly ColumnFilter[],
): T[] {
  const active = filters.filter((f) => f.value != null && f.value !== "");
  if (active.length === 0) return rows as T[];

  // Pair each active filter with its resolved column up front.
  const pairs = active
    .map((f) => ({ f, col: columns.find((c) => c.id === f.id) }))
    .filter((p): p is { f: ColumnFilter; col: ResolvedColumn<T> } => p.col != null);
  if (pairs.length === 0) return rows as T[];

  return rows.filter((row) =>
    pairs.every(({ f, col }) => matchesColumnFilter(col, f.value, col.getValue(row), row)),
  );
}

/**
 * Distinct values of a column across rows (for faceted "select" filters). Sorted,
 * null/undefined dropped, capped at `limit` to stay cheap on huge datasets.
 */
export function distinctValues<T>(
  rows: readonly T[],
  col: ResolvedColumn<T>,
  limit = 1000,
): unknown[] {
  const seen = new Set<unknown>();
  for (const row of rows) {
    const v = col.getValue(row);
    if (isNil(v)) continue;
    seen.add(v);
    if (seen.size >= limit) break;
  }
  return [...seen].sort((a, b) => String(a).localeCompare(String(b)));
}
