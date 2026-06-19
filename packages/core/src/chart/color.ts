// ─── Color scales ─────────────────────────────────────────────────────────────
// Hex color interpolation for value→color encodings (heatmaps, bubble fill,
// color-by-value). Pure, dependency-free; operates on #rgb / #rrggbb strings.

interface RGB {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): RGB {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!;
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex({ r, g, b }: RGB): string {
  const c = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Interpolate between two hex colors. `t` is clamped to [0, 1]. */
export function lerpColor(a: string, b: string, t: number): string {
  const u = Math.min(1, Math.max(0, t));
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex({
    r: ca.r + (cb.r - ca.r) * u,
    g: ca.g + (cb.g - ca.g) * u,
    b: ca.b + (cb.b - ca.b) * u,
  });
}

/** Sample a multi-stop gradient at `t` in [0, 1]. */
export function sampleStops(stops: readonly string[], t: number): string {
  if (stops.length === 0) return "#000000";
  if (stops.length === 1) return stops[0] as string;
  const u = Math.min(1, Math.max(0, t));
  const seg = u * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(seg));
  return lerpColor(stops[i] as string, stops[i + 1] as string, seg - i);
}

/**
 * Sequential scale: maps a value in `[min, max]` to a color along a gradient of
 * hex `stops`. Out-of-range values clamp to the ends.
 */
export function sequentialScale(
  stops: readonly string[],
  domain: readonly [number, number]
): (value: number) => string {
  const [min, max] = domain;
  const span = max - min || 1;
  return (value) => sampleStops(stops, (value - min) / span);
}

/**
 * Diverging scale around a `center` (default 0): values below map toward `neg`,
 * above toward `pos`, with `mid` at the center. Great for P&L / growth where
 * sign matters. The larger side sets the symmetric extent.
 */
export function divergingScale(
  neg: string,
  mid: string,
  pos: string,
  domain: readonly [number, number],
  center = 0
): (value: number) => string {
  const extent = Math.max(Math.abs(domain[0] - center), Math.abs(domain[1] - center)) || 1;
  return (value) => {
    const t = (value - center) / extent; // -1..1
    return t < 0 ? lerpColor(mid, neg, -t) : lerpColor(mid, pos, t);
  };
}
