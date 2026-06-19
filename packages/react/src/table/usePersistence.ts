import { useEffect } from "react";
import {
  applyTableState,
  decodeTableState,
  encodeTableState,
  type TableInstance,
} from "@cartis/core";

export interface PersistenceOptions {
  /** Storage key. */
  key: string;
  /** Where to persist. Defaults to `localStorage` (no-op during SSR). */
  storage?: Pick<Storage, "getItem" | "setItem">;
}

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | undefined {
  return typeof localStorage !== "undefined" ? localStorage : undefined;
}

/**
 * Persist + restore a grid's view state (sort/filters/columns/grouping/paging).
 * Loads once on mount, then writes on every change. Pass a custom `storage` for
 * sessionStorage, a URL-backed adapter, etc.
 *
 * ```tsx
 * const table = useTable({ data, columns });
 * useTablePersistence(table, { key: "trades-grid" });
 * ```
 */
export function useTablePersistence<T>(
  table: TableInstance<T>,
  { key, storage = defaultStorage() }: PersistenceOptions,
): void {
  useEffect(() => {
    if (!storage) return;
    const raw = storage.getItem(key);
    if (raw) {
      const snap = decodeTableState(raw);
      if (snap) applyTableState(table, snap);
    }
    return table.subscribe(() => {
      storage.setItem(key, encodeTableState(table.getState()));
    });
  }, [table, key, storage]);
}
