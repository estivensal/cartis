import { useEffect, useRef, useState, type RefObject } from "react";

export interface UseColumnVirtualizerOptions {
  /** Pixel width of each column, in display order. */
  widths: number[];
  /** Columns rendered beyond the viewport on each side. Default 2. */
  overscan?: number;
  /** The horizontally-scrollable container. */
  scrollRef: RefObject<HTMLElement | null>;
}

export interface VirtualColumn {
  index: number;
  /** Pixel offset from the left edge of the content. */
  start: number;
  size: number;
}

export interface VirtualColumns {
  items: VirtualColumn[];
  /** Total content width (sum of all column widths). */
  totalSize: number;
  startIndex: number;
  endIndex: number;
  /** Left spacer width before the first rendered column. */
  paddingLeft: number;
  /** Right spacer width after the last rendered column. */
  paddingRight: number;
}

/**
 * Variable-width column virtualization — render only the columns overlapping the
 * horizontal viewport (plus overscan). The headless counterpart to
 * `useVirtualRows` for very wide grids; pair with left/right spacer cells sized
 * to `paddingLeft`/`paddingRight`. (The styled `DataGrid` doesn't use this —
 * it's for custom grids where pinning/sticky aren't in play.)
 */
export function useColumnVirtualizer({
  widths,
  overscan = 2,
  scrollRef,
}: UseColumnVirtualizerOptions): VirtualColumns {
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewport, setViewport] = useState(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    setViewport(el.clientWidth);
    const onScroll = () => {
      if (frame.current != null) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setScrollLeft(el.scrollLeft);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => setViewport(el.clientWidth))
        : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      if (frame.current != null) cancelAnimationFrame(frame.current);
    };
  }, [scrollRef]);

  // Cumulative offsets.
  const offsets: number[] = [0];
  for (let i = 0; i < widths.length; i++) offsets.push(offsets[i]! + (widths[i] ?? 0));
  const totalSize = offsets[widths.length] ?? 0;
  const vw = viewport || 800;

  let start = 0;
  while (start < widths.length && (offsets[start + 1] ?? 0) <= scrollLeft) start++;
  let end = start;
  while (end < widths.length && (offsets[end] ?? 0) < scrollLeft + vw) end++;
  const startIndex = Math.max(0, start - overscan);
  const endIndex = Math.min(widths.length - 1, end - 1 + overscan);

  const items: VirtualColumn[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    items.push({ index: i, start: offsets[i] ?? 0, size: widths[i] ?? 0 });
  }
  return {
    items,
    totalSize,
    startIndex,
    endIndex: Math.max(startIndex, endIndex),
    paddingLeft: offsets[startIndex] ?? 0,
    paddingRight: totalSize - (offsets[endIndex + 1] ?? totalSize),
  };
}
