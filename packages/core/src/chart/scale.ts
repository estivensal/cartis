// ─── Scales ─────────────────────────────────────────────────────────────────
// Renderer-agnostic mappings from a data domain to a pixel range. No DOM, no
// framework. Pixel ranges are typically [topPad, height - bottomPad] for y
// (note: inverted — larger values map to smaller pixels) and [left, right] for x.

import { niceTicks } from "./ticks";

export interface LinearScale {
  /** Map a domain value to a pixel coordinate. */
  (value: number): number;
  /** Map a pixel coordinate back to a domain value. */
  invert(pixel: number): number;
  /** ~`count` human-friendly tick values within the (nice-rounded) domain. */
  ticks(count?: number): number[];
  domain(): readonly [number, number];
  range(): readonly [number, number];
}

/**
 * Continuous linear scale. A degenerate domain (`min === max`, e.g. a flat
 * series) is expanded by ±1 so the value lands mid-range instead of dividing
 * by zero. Non-finite domain bounds fall back to `[0, 1]`.
 */
export function scaleLinear(
  domain: readonly [number, number],
  range: readonly [number, number],
): LinearScale {
  let [d0, d1] = domain;
  const [r0, r1] = range;
  if (!Number.isFinite(d0) || !Number.isFinite(d1)) {
    d0 = 0;
    d1 = 1;
  }
  if (d0 === d1) {
    d0 -= 1;
    d1 += 1;
  }
  const span = d1 - d0;

  const scale = ((value: number) => r0 + ((value - d0) / span) * (r1 - r0)) as LinearScale;
  scale.invert = (pixel: number) => d0 + ((pixel - r0) / (r1 - r0)) * span;
  scale.ticks = (count = 5) => niceTicks(d0, d1, count).ticks;
  scale.domain = () => [d0, d1] as const;
  scale.range = () => [r0, r1] as const;
  return scale;
}

export interface LogScale {
  (value: number): number;
  invert(pixel: number): number;
  domain(): readonly [number, number];
  range(): readonly [number, number];
}

/**
 * Base-10 log scale for price/volume axes that span orders of magnitude.
 * Both domain bounds must be strictly positive — log is undefined otherwise —
 * so non-positive bounds are clamped up to a small epsilon.
 */
export function scaleLog(
  domain: readonly [number, number],
  range: readonly [number, number],
): LogScale {
  const EPS = 1e-9;
  let [d0, d1] = domain;
  d0 = d0 > 0 ? d0 : EPS;
  d1 = d1 > 0 ? d1 : EPS;
  if (d0 === d1) d1 = d0 * 10;
  const [r0, r1] = range;
  const l0 = Math.log10(d0);
  const l1 = Math.log10(d1);
  const lspan = l1 - l0;

  const scale = ((value: number) => {
    const v = value > 0 ? value : EPS;
    return r0 + ((Math.log10(v) - l0) / lspan) * (r1 - r0);
  }) as LogScale;
  scale.invert = (pixel: number) => 10 ** (l0 + ((pixel - r0) / (r1 - r0)) * lspan);
  scale.domain = () => [d0, d1] as const;
  scale.range = () => [r0, r1] as const;
  return scale;
}

/**
 * Time scale: a linear scale over millisecond timestamps. Identical mechanics to
 * `scaleLinear` — kept as a named export so chart code reads intent ("this axis
 * is time"). Pair with `timeTicks` for calendar-aligned tick marks.
 */
export function scaleTime(
  domain: readonly [number, number],
  range: readonly [number, number],
): LinearScale {
  return scaleLinear(domain, range);
}

export interface BandScale {
  /**
   * Start (left/top edge) pixel of the band for `value`. NOTE: resolves by the
   * category string, so with duplicate labels it returns the LAST match — prefer
   * the index-based `startAt`/`centerAt` when you already know the row index.
   */
  (value: string): number;
  /** Center pixel of the band for `value` (last match on duplicate labels). */
  center(value: string): number;
  /** Start (left/top edge) pixel of the band at row `index` — duplicate-safe. */
  startAt(index: number): number;
  /** Center pixel of the band at row `index` — duplicate-safe. */
  centerAt(index: number): number;
  /** Width of a single band. */
  bandwidth(): number;
  /** Distance between the starts of adjacent bands (band + gap). */
  step(): number;
  domain(): readonly string[];
  /**
   * Nearest band index to a pixel coordinate, clamped to `[0, n-1]`. The inverse
   * of `centerAt()` — used for pointer hit-testing (hover/tooltip "which category
   * is under the cursor?"). Returns -1 only when the scale has no bands.
   */
  nearestIndex(pixel: number): number;
}

export interface BandOptions {
  /** Fraction of `step` used as gap between bands (0..1). Default 0.1. */
  paddingInner?: number;
  /** Fraction of `step` used as padding at both ends (0..1). Default 0.1. */
  paddingOuter?: number;
}

/**
 * Discrete categorical scale (d3-band semantics). Used for the x-axis of
 * bar/line/area charts over time buckets or categories. Returns the band start;
 * `center()` is the point a line vertex or column-group midpoint uses.
 */
export function scaleBand(
  domain: readonly string[],
  range: readonly [number, number],
  options: BandOptions = {},
): BandScale {
  const { paddingInner = 0.1, paddingOuter = 0.1 } = options;
  const [r0, r1] = range;
  const n = domain.length;
  const index = new Map<string, number>();
  for (let i = 0; i < n; i++) index.set(domain[i] as string, i);

  const totalSpan = r1 - r0;
  // step * (n - paddingInner + 2*paddingOuter) === totalSpan
  const step = n > 0 ? totalSpan / Math.max(1, n - paddingInner + 2 * paddingOuter) : totalSpan;
  const bandwidth = step * (1 - paddingInner);
  const start = r0 + step * paddingOuter;

  const scale = ((value: string) => {
    const i = index.get(value);
    return i === undefined ? NaN : start + i * step;
  }) as BandScale;
  scale.center = (value: string) => {
    const x = scale(value);
    return Number.isNaN(x) ? NaN : x + bandwidth / 2;
  };
  scale.startAt = (i: number) => start + i * step;
  scale.centerAt = (i: number) => start + i * step + bandwidth / 2;
  scale.bandwidth = () => bandwidth;
  scale.step = () => step;
  scale.domain = () => domain;
  scale.nearestIndex = (pixel: number) => {
    if (n === 0) return -1;
    // Distance from the first band's center, in step units, rounded to nearest.
    const firstCenter = start + bandwidth / 2;
    const i = Math.round((pixel - firstCenter) / step);
    return Math.min(n - 1, Math.max(0, i));
  };
  return scale;
}
