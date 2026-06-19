import type { NullsOrder, RowId, SortDir, SortType } from "../types";

/** Null-ish for ordering purposes: null, undefined, or NaN. */
export function isNil(v: unknown): boolean {
  return v == null || (typeof v === "number" && Number.isNaN(v));
}

/** Resolve `"auto"` to a concrete strategy by sniffing the first non-nil value. */
export function resolveSortType<T>(
  rows: readonly T[],
  getValue: (row: T) => unknown,
  declared: SortType,
): Exclude<SortType, "auto"> {
  if (declared !== "auto") return declared;
  for (const row of rows) {
    const v = getValue(row);
    if (isNil(v)) continue;
    if (typeof v === "number") return "number";
    if (typeof v === "boolean") return "boolean";
    if (v instanceof Date) return "date";
    return "string";
  }
  return "string";
}

function compareConcrete(a: unknown, b: unknown, type: Exclude<SortType, "auto">): number {
  switch (type) {
    case "number":
      return Number(a) - Number(b);
    case "boolean":
      return a === b ? 0 : a ? 1 : -1;
    case "date": {
      const da = a instanceof Date ? a.getTime() : new Date(a as string | number).getTime();
      const db = b instanceof Date ? b.getTime() : new Date(b as string | number).getTime();
      return da - db;
    }
    case "string":
      return String(a).localeCompare(String(b));
  }
}

/**
 * Compare two rows by a single column's value — direction- and nulls-aware, but
 * with NO id tiebreak (returns 0 when the values are equal). This is the unit
 * multi-key sorting chains: only after every key ties does the id tiebreak run.
 *
 * - null/undefined/NaN always sort to the `nulls` end, independent of direction.
 */
export function makeFieldComparator<T>(
  getValue: (row: T) => unknown,
  dir: SortDir,
  type: Exclude<SortType, "auto">,
  nulls: NullsOrder,
): (a: T, b: T) => number {
  const d = dir === "asc" ? 1 : -1;
  const nilFirst = nulls === "first" ? -1 : 1;

  return (ra, rb) => {
    const a = getValue(ra);
    const b = getValue(rb);
    const an = isNil(a);
    const bn = isNil(b);

    if (an || bn) {
      if (an && bn) return 0;
      return an ? nilFirst : -nilFirst;
    }
    return compareConcrete(a, b, type) * d;
  };
}

/**
 * Build a stable comparator for a single column.
 *
 * - null/undefined/NaN always sort to the `nulls` end, independent of direction.
 * - Equal values fall back to a deterministic tiebreak on row id, so order is
 *   reproducible even when the underlying data array arrives in a different order.
 */
export function makeComparator<T>(
  getValue: (row: T) => unknown,
  dir: SortDir,
  type: Exclude<SortType, "auto">,
  nulls: NullsOrder,
  getRowId: (row: T) => RowId,
): (a: T, b: T) => number {
  const field = makeFieldComparator(getValue, dir, type, nulls);
  return (ra, rb) => {
    const c = field(ra, rb);
    return c !== 0 ? c : tiebreak(ra, rb, getRowId);
  };
}

/** Deterministic last-resort ordering so equal rows keep a reproducible order. */
export function tiebreak<T>(ra: T, rb: T, getRowId: (row: T) => RowId): number {
  const ia = getRowId(ra);
  const ib = getRowId(rb);
  if (ia < ib) return -1;
  if (ia > ib) return 1;
  return 0;
}
