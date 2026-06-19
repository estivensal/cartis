// ─── Nice ticks (Heckbert's algorithm) ──────────────────────────────────────
// "Nice Numbers for Graph Labels", Paul Heckbert, Graphics Gems (1990).
// Produces axis ticks at 1/2/5 × 10ⁿ steps so labels read cleanly (0, 25, 50…)
// instead of the data's raw min/max. Replaces the prototype's opaque Recharts
// auto-ticks with something testable and renderer-agnostic.

/**
 * Round `range` to a "nice" number. When `round` is false, returns the smallest
 * nice number ≥ range (used for the step); otherwise the nearest nice number.
 */
export function niceNum(range: number, round: boolean): number {
  if (range <= 0 || !Number.isFinite(range)) return 0;
  const exp = Math.floor(Math.log10(range));
  const frac = range / 10 ** exp; // 1 ≤ frac < 10
  let niceFrac: number;
  if (round) {
    if (frac < 1.5) niceFrac = 1;
    else if (frac < 3) niceFrac = 2;
    else if (frac < 7) niceFrac = 5;
    else niceFrac = 10;
  } else {
    if (frac <= 1) niceFrac = 1;
    else if (frac <= 2) niceFrac = 2;
    else if (frac <= 5) niceFrac = 5;
    else niceFrac = 10;
  }
  return niceFrac * 10 ** exp;
}

export interface NiceTicks {
  /** Tick values, ascending, including both nice bounds. */
  ticks: number[];
  /** Domain min after nice-rounding (≤ input min). */
  niceMin: number;
  /** Domain max after nice-rounding (≥ input max). */
  niceMax: number;
  /** Spacing between adjacent ticks. */
  step: number;
}

/**
 * Compute ~`count` nicely-spaced ticks spanning `[min, max]`. Handles a
 * degenerate domain (`min === max`) by expanding around the value, and orders
 * the inputs defensively. Accumulates from `niceMin` by integer multiples of
 * `step` (not repeated `+= step`) to avoid float drift across many ticks.
 */
export function niceTicks(min: number, max: number, count = 5): NiceTicks {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { ticks: [0, 1], niceMin: 0, niceMax: 1, step: 1 };
  }
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (lo === hi) {
    // Flat series: open a symmetric window so the value isn't pinned to an edge.
    const pad = Math.abs(lo) || 1;
    lo -= pad;
    hi += pad;
  }

  const range = niceNum(hi - lo, false);
  const step = niceNum(range / Math.max(1, count - 1), true);
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;

  const ticks: number[] = [];
  const steps = Math.round((niceMax - niceMin) / step);
  for (let i = 0; i <= steps; i++) {
    // Multiply rather than accumulate to keep ticks exact (e.g. avoids 0.30000004).
    ticks.push(roundToStep(niceMin + i * step, step));
  }
  return { ticks, niceMin, niceMax, step };
}

/**
 * Decade ticks for a log scale: powers of 10 spanning `[min, max]`. Non-positive
 * bounds are clamped up (log is undefined ≤ 0). Returns the nice power-of-10
 * bounds alongside the ticks so the scale domain and axis agree.
 */
export function logTicks(
  min: number,
  max: number
): {
  ticks: number[];
  niceMin: number;
  niceMax: number;
} {
  const EPS = 1e-9;
  let lo = min > 0 ? min : EPS;
  let hi = max > 0 ? max : EPS;
  if (lo > hi) [lo, hi] = [hi, lo];
  const e0 = Math.floor(Math.log10(lo));
  const e1 = Math.ceil(Math.log10(hi));
  const ticks: number[] = [];
  for (let e = e0; e <= e1; e++) ticks.push(10 ** e);
  return { ticks, niceMin: 10 ** e0, niceMax: 10 ** e1 };
}

/** Decimal places implied by a step size (e.g. step 0.25 → 2, step 50 → 0). */
export function tickDecimals(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  // Count the fractional digits the step actually needs. Magnitude alone is
  // wrong (0.25 is 10⁻⁰·⁶ but needs 2 places); read them off the decimal form.
  const s = String(step);
  if (s.includes("e") || s.includes("E")) {
    // Sub-1e-6 / huge steps fall back to the order of magnitude.
    const exp = Math.floor(Math.log10(step));
    return exp >= 0 ? 0 : -exp;
  }
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

/** Format a tick value at the precision its step implies. */
export function formatTick(value: number, step: number): string {
  return value.toFixed(tickDecimals(step));
}

// Snap a computed tick to the precision of its step, killing float noise.
function roundToStep(value: number, step: number): number {
  const decimals = tickDecimals(step);
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}
