// ─── Aggregation ────────────────────────────────────────────────────────────────
// Roll a column's values up across a set of rows — for group rows and footer
// totals. Built-in reducers plus custom functions. Pure and framework-neutral.

import type { Aggregator, ResolvedColumn } from "../types";
import { isNil } from "./compare";

function numbers(values: readonly unknown[]): number[] {
  const out: number[] = [];
  for (const v of values) {
    const n = Number(v);
    if (!isNil(v) && Number.isFinite(n)) out.push(n);
  }
  return out;
}

/** Apply a built-in or custom aggregator to a column over `rows`. */
export function aggregate<T>(
  agg: Aggregator<T>,
  col: ResolvedColumn<T>,
  rows: readonly T[],
): unknown {
  const values = rows.map((r) => col.getValue(r));
  if (typeof agg === "function") return agg(values, rows as T[]);

  switch (agg) {
    case "sum":
      return numbers(values).reduce((a, b) => a + b, 0);
    case "avg": {
      const ns = numbers(values);
      return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null;
    }
    case "min": {
      const ns = numbers(values);
      return ns.length ? Math.min(...ns) : null;
    }
    case "max": {
      const ns = numbers(values);
      return ns.length ? Math.max(...ns) : null;
    }
    case "count":
      return rows.length;
    case "uniqueCount": {
      const seen = new Set<unknown>();
      for (const v of values) if (!isNil(v)) seen.add(v);
      return seen.size;
    }
    case "first":
      return values.find((v) => !isNil(v)) ?? null;
  }
}

/**
 * Aggregate every column that declares an `aggregate` over `rows`. Returns an
 * `id → value` map for rendering a footer/group summary row.
 */
export function aggregateRow<T>(
  columns: readonly ResolvedColumn<T>[],
  rows: readonly T[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of columns) {
    if (col.aggregate != null) out[col.id] = aggregate(col.aggregate, col, rows);
  }
  return out;
}
