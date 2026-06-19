import { useEffect, useRef } from "react";
import type { ResolvedColumn, TableInstance } from "@cartis/core";

/**
 * Headless column-resize: returns a factory of drag-handle props bound to a
 * column. Dragging updates `table.setColumnWidth`, clamped to the column's
 * min/max. No markup or styles — drop the handle wherever you like.
 *
 * ```tsx
 * const resize = useColumnResize(table);
 * <span {...resize(col)} className="ct-resize-handle" />
 * ```
 */
export function useColumnResize<T>(table: TableInstance<T>, defaultWidth = 150) {
  const drag = useRef<{
    id: string;
    startX: number;
    startW: number;
    min: number;
    max: number;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const next = Math.min(d.max, Math.max(d.min, d.startW + (e.clientX - d.startX)));
      table.setColumnWidth(d.id, Math.round(next));
    };
    const onUp = () => {
      drag.current = null;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [table]);

  return (col: ResolvedColumn<T>) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation(); // don't trigger header sort
      drag.current = {
        id: col.id,
        startX: e.clientX,
        startW: table.getColumnWidth(col.id) ?? col.width ?? defaultWidth,
        min: col.minWidth ?? 48,
        max: col.maxWidth ?? Number.POSITIVE_INFINITY,
      };
      document.body.style.userSelect = "none";
      document.body.style.cursor = "col-resize";
    },
    /** Double-click the handle to auto-fit the column to its widest cell. */
    onDoubleClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      const tableEl = (e.currentTarget as HTMLElement).closest("table");
      if (!tableEl) return;
      const sel = `[data-col="${(window.CSS?.escape ?? String)(col.id)}"]`;
      let max = col.minWidth ?? 48;
      tableEl.querySelectorAll(sel).forEach((cell) => {
        max = Math.max(max, (cell as HTMLElement).scrollWidth + 24); // content + padding
      });
      table.setColumnWidth(
        col.id,
        Math.min(col.maxWidth ?? Number.POSITIVE_INFINITY, Math.ceil(max))
      );
    },
  });
}
