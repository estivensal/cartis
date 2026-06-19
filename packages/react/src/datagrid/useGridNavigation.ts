import { useCallback, useEffect, useRef, useState } from "react";

export interface GridNavOptions {
  rowCount: number;
  colCount: number;
  /** Page jump size for PageUp/PageDown. Default 10. */
  pageSize?: number;
  /** Enable rectangular cell-range selection (click-drag, shift+arrows). */
  range?: boolean;
  /** Enter/F2 on the active cell. */
  onActivate?: (r: number, c: number) => void;
  /** Ctrl/Cmd+C over a selection — receives the inclusive rectangle. */
  onCopyRange?: (rect: { r1: number; c1: number; r2: number; c2: number }) => void;
}

export interface GridNavigation {
  active: { r: number; c: number } | null;
  /** Inclusive selection rectangle (normalized), or null. */
  rect: { r1: number; c1: number; r2: number; c2: number } | null;
  isActive: (r: number, c: number) => boolean;
  inRange: (r: number, c: number) => boolean;
  /** Spread on the scroll container (role=grid + key handling). */
  containerProps: {
    role: "grid";
    tabIndex: number;
    ref: (el: HTMLElement | null) => void;
    onKeyDown: (e: React.KeyboardEvent) => void;
  };
  /** Spread on each body cell. */
  cellProps: (
    r: number,
    c: number
  ) => {
    role: "gridcell";
    tabIndex: number;
    "data-r": number;
    "data-c": number;
    onMouseDown: (e: React.MouseEvent) => void;
    onMouseEnter: (e: React.MouseEvent) => void;
  };
}

/**
 * Headless grid keyboard navigation + rectangular cell selection. Tracks an
 * active cell (arrows / Home / End / PageUp-Down), extends a selection rectangle
 * with shift+arrows or click-drag, and emits copy. Pairs with ARIA `role=grid`.
 */
export function useGridNavigation(options: GridNavOptions): GridNavigation {
  const { rowCount, colCount, pageSize = 10, range = false, onActivate, onCopyRange } = options;
  const [active, setActive] = useState<{ r: number; c: number } | null>(null);
  const [anchor, setAnchor] = useState<{ r: number; c: number } | null>(null);
  const dragging = useRef(false);
  const gridRef = useRef<HTMLElement | null>(null);

  const clampR = (r: number) => Math.max(0, Math.min(rowCount - 1, r));
  const clampC = (c: number) => Math.max(0, Math.min(colCount - 1, c));

  // Stop range-drag on any mouse release.
  useEffect(() => {
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
  }, []);

  // Focus the active cell's DOM node when it moves (keyboard a11y).
  useEffect(() => {
    if (!active || !gridRef.current) return;
    const el = gridRef.current.querySelector<HTMLElement>(
      `[data-r="${active.r}"][data-c="${active.c}"]`
    );
    el?.focus({ preventScroll: false });
  }, [active]);

  const move = useCallback(
    (dr: number, dc: number, extend: boolean) => {
      setActive((prev) => {
        const base = prev ?? { r: 0, c: 0 };
        const next = { r: clampR(base.r + dr), c: clampC(base.c + dc) };
        if (!extend) setAnchor(next);
        return next;
      });
    },
    // clampR/clampC derive solely from rowCount/colCount; listing the bounds
    // (not the per-render closures) keeps `move` stable without going stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rowCount, colCount]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const key = e.key;
    if ((e.metaKey || e.ctrlKey) && key.toLowerCase() === "c") {
      if (onCopyRange && active) {
        const a = anchor ?? active;
        onCopyRange({
          r1: Math.min(a.r, active.r),
          c1: Math.min(a.c, active.c),
          r2: Math.max(a.r, active.r),
          c2: Math.max(a.c, active.c),
        });
      }
      return;
    }
    const extend = range && e.shiftKey;
    switch (key) {
      case "ArrowUp":
        move(-1, 0, extend);
        break;
      case "ArrowDown":
        move(1, 0, extend);
        break;
      case "ArrowLeft":
        move(0, -1, extend);
        break;
      case "ArrowRight":
        move(0, 1, extend);
        break;
      case "Home":
        setActive((p) => (p ? { r: p.r, c: 0 } : { r: 0, c: 0 }));
        break;
      case "End":
        setActive((p) => (p ? { r: p.r, c: colCount - 1 } : { r: 0, c: colCount - 1 }));
        break;
      case "PageUp":
        move(-pageSize, 0, extend);
        break;
      case "PageDown":
        move(pageSize, 0, extend);
        break;
      case "Enter":
      case "F2":
        if (active) onActivate?.(active.r, active.c);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  const a = anchor ?? active;
  const rect =
    range && active && a
      ? {
          r1: Math.min(a.r, active.r),
          c1: Math.min(a.c, active.c),
          r2: Math.max(a.r, active.r),
          c2: Math.max(a.c, active.c),
        }
      : null;

  return {
    active,
    rect,
    isActive: (r, c) => active?.r === r && active?.c === c,
    inRange: (r, c) => !!rect && r >= rect.r1 && r <= rect.r2 && c >= rect.c1 && c <= rect.c2,
    containerProps: {
      role: "grid",
      tabIndex: 0,
      ref: (el: HTMLElement | null) => {
        gridRef.current = el;
      },
      onKeyDown,
    },
    cellProps: (r, c) => ({
      role: "gridcell",
      tabIndex: active?.r === r && active?.c === c ? 0 : -1,
      "data-r": r,
      "data-c": c,
      onMouseDown: (e: React.MouseEvent) => {
        gridRef.current = (e.currentTarget as HTMLElement).closest("table");
        setActive({ r, c });
        setAnchor({ r, c });
        if (range) dragging.current = true;
      },
      onMouseEnter: () => {
        if (range && dragging.current) setActive({ r, c });
      },
    }),
  };
}
