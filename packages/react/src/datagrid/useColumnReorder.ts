import { useRef, useState } from "react";
import type { ResolvedColumn, TableInstance } from "@cartis/core";

export interface ColumnReorder<T> {
  /** Column id currently being dragged over (for a drop indicator). */
  overId: string | null;
  /** Whether a drag is in progress. */
  dragging: boolean;
  /** Spread onto a header cell to make it a drag source + drop target. */
  props: (col: ResolvedColumn<T>) => {
    draggable: true;
    onDragStart: (e: React.DragEvent) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (e: React.DragEvent) => void;
    onDragEnd: () => void;
  };
}

/**
 * Headless column drag-reorder via native HTML5 drag-and-drop. Dropping column A
 * onto column B moves A to B's position by updating `columnOrder` in the store
 * (`moveColumn`). No markup/styles — spread `props(col)` onto your header cells
 * and style the `overId` target however you like.
 */
export function useColumnReorder<T>(table: TableInstance<T>): ColumnReorder<T> {
  const dragId = useRef<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const order = () => {
    const o = table.getState().columnOrder;
    return o.length ? o : table.getColumns().map((c) => c.id);
  };

  return {
    overId,
    dragging,
    props: (col) => ({
      draggable: true,
      onDragStart: (e) => {
        dragId.current = col.id;
        setDragging(true);
        e.dataTransfer.effectAllowed = "move";
        // Some browsers require data to be set for the drag to start.
        e.dataTransfer.setData("text/plain", col.id);
      },
      onDragOver: (e) => {
        if (!dragId.current || dragId.current === col.id) return;
        e.preventDefault(); // allow drop
        e.dataTransfer.dropEffect = "move";
        if (overId !== col.id) setOverId(col.id);
      },
      onDragLeave: () => {
        if (overId === col.id) setOverId(null);
      },
      onDrop: (e) => {
        e.preventDefault();
        const from = dragId.current;
        if (from && from !== col.id) table.moveColumn(from, order().indexOf(col.id));
        dragId.current = null;
        setOverId(null);
        setDragging(false);
      },
      onDragEnd: () => {
        dragId.current = null;
        setOverId(null);
        setDragging(false);
      },
    }),
  };
}
