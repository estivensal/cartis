import { useEffect, useState, type RefObject } from "react";

/** SVG color reference for series `i` — cycles `--ct-chart-1..5`. */
export function seriesVar(index: number, explicit?: string): string {
  return explicit ?? `var(--ct-chart-${(index % 5) + 1})`;
}

/** Token name for series `i` (used when resolving for Canvas). */
export function seriesToken(index: number): string {
  return `--ct-chart-${(index % 5) + 1}`;
}

/**
 * A version counter that bumps whenever the active theme could have changed —
 * the `data-theme`/`class`/`style` of `<html>` mutates, or the OS color scheme
 * flips. SVG charts ignore this (they reference `var(--ct-*)` directly and
 * re-theme for free); Canvas charts depend on it to re-resolve colors and
 * redraw, since a canvas bitmap can't read CSS custom properties.
 */
export function useThemeVersion(): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const bump = () => setVersion((v) => v + 1);

    const root = document.documentElement;
    const observer = new MutationObserver(bump);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", bump);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", bump);
    };
  }, []);

  return version;
}

/**
 * Resolve a set of `--ct-*` custom properties to concrete color strings off a
 * mounted element, re-resolving when the theme version changes. Canvas-only:
 * `getComputedStyle` reads the cascaded value the element would have painted.
 */
export function useResolvedTokens(
  ref: RefObject<Element | null>,
  tokens: readonly string[],
  themeVersion: number,
): Record<string, string> {
  const [colors, setColors] = useState<Record<string, string>>({});

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const cs = getComputedStyle(el);
    const next: Record<string, string> = {};
    for (const t of tokens) next[t] = cs.getPropertyValue(t).trim();
    setColors(next);
    // tokens is treated as stable per render; themeVersion drives re-resolution.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, themeVersion, tokens.join("|")]);

  return colors;
}

/** Current device pixel ratio (≥1), SSR-safe. */
export function devicePixelRatioSafe(): number {
  if (typeof window === "undefined") return 1;
  return window.devicePixelRatio || 1;
}
