import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export interface UseVirtualRowsOptions {
  /** Total number of rows in the model (e.g. `table.getRowModel().length`). */
  count: number;
  /** Fixed pixel height of every row. */
  rowHeight: number;
  /** Extra rows rendered above/below the viewport to hide scroll seams. Default 6. */
  overscan?: number;
  /** The scrollable container (must have a bounded height + `overflow: auto`). */
  scrollRef: RefObject<HTMLElement | null>;
}

export interface VirtualItem {
  index: number;
  /** Pixel offset of this row from the top of the scroll content. */
  start: number;
  size: number;
}

export interface VirtualRows {
  /** The rows that should be rendered right now (absolutely positioned via `start`). */
  items: VirtualItem[];
  /** Full scroll height (`count * rowHeight`) — set this on the inner spacer. */
  totalSize: number;
  /** First/last model indices currently rendered (inclusive of overscan). */
  startIndex: number;
  endIndex: number;
  /** Force a re-measure of the viewport (e.g. after a manual layout change). */
  measure: () => void;
}

/**
 * Fixed-height row virtualization — a headless hook with no markup or styles.
 * Renders only the rows overlapping the viewport (plus overscan) so a 100k-row
 * model stays smooth. Works directly on the core row model: pagination is just
 * a slice and `getRowModel()` already returns the full, referentially-stable
 * sorted+filtered array, so windowing it requires no re-derivation.
 *
 * Pair with a scroll container of bounded height and an inner element sized to
 * `totalSize`; position each item with `transform: translateY(item.start)`.
 */
export function useVirtualRows(options: UseVirtualRowsOptions): VirtualRows {
  const { count, rowHeight, overscan = 6, scrollRef } = options;
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(0);
  const frame = useRef<number | null>(null);

  const measure = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
    setViewport(el.clientHeight);
  }, [scrollRef]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    measure();

    const onScroll = () => {
      // Coalesce scroll bursts into one update per animation frame.
      if (frame.current != null) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setScrollTop(el.scrollTop);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => setViewport(el.clientHeight))
        : null;
    ro?.observe(el);

    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      if (frame.current != null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [scrollRef, measure]);

  const totalSize = count * rowHeight;
  // Before the first measure, `viewport` is 0 — render a small seed window so
  // the very first paint isn't blank.
  const effectiveViewport = viewport || overscan * rowHeight * 2;

  const first = Math.floor(scrollTop / rowHeight) - overscan;
  const last = Math.ceil((scrollTop + effectiveViewport) / rowHeight) + overscan;
  const startIndex = Math.max(0, first);
  const endIndex = Math.min(count - 1, last);

  const items: VirtualItem[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    items.push({ index: i, start: i * rowHeight, size: rowHeight });
  }

  return { items, totalSize, startIndex, endIndex: Math.max(startIndex, endIndex), measure };
}
