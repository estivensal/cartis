import type { ColumnDef, ResolvedColumn } from "../types";
import { isDev } from "../dev";

/** Normalize a raw column definition into a stable id + value accessor. */
export function resolveColumn<T>(def: ColumnDef<T>): ResolvedColumn<T> {
  let id: string;
  let getValue: (row: T) => unknown;
  let isAccessor: boolean;

  if ("accessorKey" in def && def.accessorKey != null) {
    const key = def.accessorKey;
    id = def.id ?? String(key);
    getValue = (row: T) => (row as Record<string | number, unknown>)[key];
    isAccessor = true;
  } else if ("accessorFn" in def && typeof def.accessorFn === "function") {
    id = def.id;
    const fn = def.accessorFn;
    getValue = (row: T) => fn(row);
    isAccessor = true;
  } else {
    // Display-only column.
    id = (def as { id: string }).id;
    getValue = () => undefined;
    isAccessor = false;
  }

  return {
    id,
    def,
    header: def.header,
    sortable: def.sortable ?? false,
    align: def.align ?? "left",
    nulls: def.nulls ?? "last",
    searchable: def.enableSearch ?? isAccessor,
    isAccessor,
    getValue,
    width: def.width,
    minWidth: def.minWidth,
    maxWidth: def.maxWidth,
    pin: def.pin,
    filter: def.filter,
    aggregate: def.aggregate,
    editable: def.editable ?? false,
  };
}

export function resolveColumns<T>(columns: ColumnDef<T>[]): ResolvedColumn<T>[] {
  const resolved = columns.map(resolveColumn);
  if (isDev) {
    const seen = new Set<string>();
    for (const col of resolved) {
      if (!col.id) {
        throw new Error(
          "[@cartis/core] A column is missing an `id`. Columns without `accessorKey` must declare an explicit `id`.",
        );
      }
      if (seen.has(col.id)) {
        throw new Error(`[@cartis/core] Duplicate column id "${col.id}".`);
      }
      seen.add(col.id);
    }
  }
  return resolved;
}

export function findColumn<T>(
  columns: readonly ResolvedColumn<T>[],
  id: string,
): ResolvedColumn<T> | undefined {
  return columns.find((c) => c.id === id);
}
