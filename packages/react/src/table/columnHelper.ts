import type { ReactColumnDef, CellContext } from "./useTable";

/** A column def whose `cell`/`cellStyle` value is typed as `V` instead of `unknown`. */
type TypedColumnDef<T, V> = Omit<
  ReactColumnDef<T>,
  "accessorKey" | "accessorFn" | "cell" | "cellStyle" | "cellClassName"
> & {
  cell?: (ctx: TypedCellContext<T, V>) => ReturnType<NonNullable<ReactColumnDef<T>["cell"]>>;
  cellStyle?: (
    ctx: TypedCellContext<T, V>
  ) => ReturnType<NonNullable<ReactColumnDef<T>["cellStyle"]>>;
  cellClassName?: (ctx: TypedCellContext<T, V>) => string | undefined;
};

interface TypedCellContext<T, V> extends Omit<CellContext<T>, "value"> {
  value: V;
}

export interface ColumnHelper<T> {
  /** Column backed by a row key — value typed as `T[K]`. */
  accessor<K extends keyof T & (string | number)>(
    key: K,
    def: TypedColumnDef<T, T[K]>
  ): ReactColumnDef<T>;
  /** Computed column from an accessor fn — value typed as `V`. Requires an `id`. */
  accessor<V>(fn: (row: T) => V, def: TypedColumnDef<T, V> & { id: string }): ReactColumnDef<T>;
  /** Display-only column (no value) — actions, checkboxes, custom content. */
  display(
    def: Omit<ReactColumnDef<T>, "accessorKey" | "accessorFn"> & { id: string }
  ): ReactColumnDef<T>;
}

/**
 * A typed column builder. `createColumnHelper<Row>()` gives you `accessor` and
 * `display` factories where the column's value type flows into `cell`, `cellStyle`,
 * etc. — so `ctx.value` is correctly typed instead of `unknown`, and a wrong
 * `accessorKey` is a compile error.
 *
 * ```ts
 * const col = createColumnHelper<Trade>();
 * const columns = [
 *   col.accessor("price", { header: "Price", cell: ({ value }) => fmt(value) }), // value: number
 *   col.accessor((r) => r.qty * r.price, { id: "notional", header: "Notional" }),
 *   col.display({ id: "actions", header: "", cell: ({ row }) => <Actions row={row} /> }),
 * ];
 * ```
 */
export function createColumnHelper<T>(): ColumnHelper<T> {
  return {
    accessor(keyOrFn: unknown, def: object): ReactColumnDef<T> {
      if (typeof keyOrFn === "function") {
        return { ...def, accessorFn: keyOrFn } as ReactColumnDef<T>;
      }
      return { ...def, accessorKey: keyOrFn } as ReactColumnDef<T>;
    },
    display(def): ReactColumnDef<T> {
      return def as ReactColumnDef<T>;
    },
  };
}
