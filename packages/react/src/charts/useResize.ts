import { useEffect, useState, type RefObject } from "react";

/**
 * Track an element's content-box width via ResizeObserver. Returns `undefined`
 * until the first measurement. Used to make charts fill their container when no
 * explicit `width` prop is given — the headless way to be responsive without a
 * wrapper library.
 */
export function useMeasuredWidth(
  ref: RefObject<Element | null>,
  enabled: boolean,
): number | undefined {
  const [width, setWidth] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!enabled || typeof ResizeObserver === "undefined") return;
    const el = ref.current;
    if (!el) return;

    const measure = (w: number) => {
      // Round to whole pixels so sub-pixel jitter doesn't thrash re-renders.
      const next = Math.round(w);
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure(el.getBoundingClientRect().width);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) measure(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, enabled]);

  return width;
}
