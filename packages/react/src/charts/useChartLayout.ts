import { useRef, type RefObject } from "react";
import { computeLayout, type ChartLayout, type LayoutOptions } from "./layout";
import { useMeasuredWidth } from "./useResize";
import type { CartesianChartProps } from "./types";

export interface UseChartLayoutResult<T> {
  /** Attach to the scroll/measure container — required for responsive width. */
  containerRef: RefObject<HTMLDivElement | null>;
  /** The resolved drawing model, or null until the responsive width is known. */
  layout: ChartLayout<T> | null;
}

/**
 * Headless chart layout — the charting counterpart to `useTable`. Resolves
 * scales, axis ticks, stack bands, and x-positions from your data and hands you
 * a `ChartLayout` to render ANY marks yourself (custom shapes, combo charts,
 * non-standard overlays) while reusing the same math the built-in charts use.
 *
 * ```tsx
 * const { containerRef, layout } = useChartLayout({ data, x, series });
 * return <div ref={containerRef}>{layout && (
 *   <svg width={layout.width} height={layout.height}>
 *     {layout.seriesLayout.map(sl => …draw with layout.xAt / layout.scaleFor(sl.axis)…)}
 *   </svg>
 * )}</div>;
 * ```
 * Omit `width` to size to the container (via ResizeObserver on `containerRef`).
 */
export function useChartLayout<T>(
  props: CartesianChartProps<T>,
  options?: LayoutOptions,
): UseChartLayoutResult<T> {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const responsive = props.width == null;
  const measured = useMeasuredWidth(containerRef, responsive);
  const width = props.width ?? measured;
  const layout =
    width != null && width > 0 ? computeLayout({ ...props, width }, options) : null;
  return { containerRef, layout };
}
