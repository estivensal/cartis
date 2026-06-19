// ─── Geometry builders ──────────────────────────────────────────────────────
// Turn (already-scaled) data into ABSTRACT points, rects, and bezier segments —
// never SVG strings or canvas calls. The same numbers feed both the SVG emitter
// (path `d`) and the Canvas emitter (moveTo/lineTo/bezierCurveTo) in @cartis/react.

export interface Point {
  x: number;
  y: number;
  /** False for null/undefined/NaN data — renderers break the path here (a gap). */
  defined: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A cubic bezier from (x0,y0) to (x1,y1) with control points c1/c2. */
export interface BezierSegment {
  x0: number;
  y0: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x1: number;
  y1: number;
}

/** True for a renderable coordinate (finite). Non-finite values become gaps. */
function isFinitePoint(p: Point): boolean {
  return p.defined && Number.isFinite(p.x) && Number.isFinite(p.y);
}

/**
 * Map values to screen points. `xAt(i)` and `yAt(v)` are scale lookups supplied
 * by the renderer; null/undefined/NaN values yield `defined: false` so the line
 * shows a gap rather than diving to the baseline.
 */
export function linePoints(
  values: readonly (number | null | undefined)[],
  xAt: (index: number) => number,
  yAt: (value: number) => number,
): Point[] {
  return values.map((v, i) => {
    const defined = v != null && Number.isFinite(v);
    return {
      x: xAt(i),
      y: defined ? yAt(v as number) : NaN,
      defined,
    };
  });
}

/**
 * Build the closed polygon for an area fill: the line across the top, then the
 * baseline back across the bottom. Splits on gaps so each defined run becomes
 * its own closed sub-area (returned as separate point arrays).
 */
export function areaPoints(line: readonly Point[], baselineY: number): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (const p of line) {
    if (isFinitePoint(p)) {
      run.push(p);
    } else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);

  return runs.map((pts) => {
    const top = pts.map((p) => ({ x: p.x, y: p.y, defined: true }));
    const bottom = pts
      .slice()
      .reverse()
      .map((p) => ({ x: p.x, y: baselineY, defined: true }));
    return [...top, ...bottom];
  });
}

/**
 * Column rects for a (single series of) bar chart. `bandAt(i)` is the band's
 * left edge, `width` its bandwidth; bars grow from `baselineY` toward the
 * value. Negative values (bar above baseline) are handled by normalizing y/height.
 * Null/undefined/NaN values are skipped (no rect emitted).
 */
export function barRects(
  values: readonly (number | null | undefined)[],
  bandAt: (index: number) => number,
  width: number,
  yAt: (value: number) => number,
  baselineY: number,
): Rect[] {
  const rects: Rect[] = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || !Number.isFinite(v)) continue;
    const y = yAt(v as number);
    const top = Math.min(y, baselineY);
    const height = Math.abs(baselineY - y);
    rects.push({ x: bandAt(i), y: top, width, height });
  }
  return rects;
}

/**
 * Rects spanning each band's `[base, top]` in data space — the building block for
 * STACKED bars (each series sits on the previous one's cumulative top). `yAt`
 * maps a data value to a pixel; zero-height bands (top === base) are skipped.
 */
export function bandRects(
  bands: readonly { base: number; top: number | null }[],
  bandAt: (index: number) => number,
  width: number,
  yAt: (value: number) => number,
): Rect[] {
  const rects: Rect[] = [];
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i] as { base: number; top: number | null };
    if (b.top == null || !Number.isFinite(b.top) || b.top === b.base) continue;
    const yTop = yAt(b.top);
    const yBase = yAt(b.base);
    rects.push({
      x: bandAt(i),
      y: Math.min(yTop, yBase),
      width,
      height: Math.abs(yBase - yTop),
    });
  }
  return rects;
}

/**
 * Monotone cubic interpolation (Fritsch–Carlson) — the curve type the prototype
 * drew via Recharts `type="monotone"`. Produces tangents that never overshoot,
 * so the curve stays within the data's local min/max (no spurious wiggles that
 * could imply prices the series never hit). Operates per defined run; points
 * straddling a gap are not connected.
 */
export function monotoneSegments(points: readonly Point[]): BezierSegment[] {
  const segments: BezierSegment[] = [];
  // Split into runs of consecutive finite points.
  let run: Point[] = [];
  const flush = () => {
    if (run.length >= 2) segments.push(...monotoneRun(run));
    run = [];
  };
  for (const p of points) {
    if (isFinitePoint(p)) run.push(p);
    else flush();
  }
  flush();
  return segments;
}

function monotoneRun(pts: readonly Point[]): BezierSegment[] {
  const n = pts.length;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);

  // Secant slopes between consecutive points.
  const dx: number[] = [];
  const dy: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const hx = (xs[i + 1] as number) - (xs[i] as number);
    const hy = (ys[i + 1] as number) - (ys[i] as number);
    dx.push(hx);
    dy.push(hy);
    slope.push(hx === 0 ? 0 : hy / hx);
  }

  // Tangents (Fritsch–Carlson): zero at local extrema, else harmonic-ish mean.
  const m: number[] = new Array(n).fill(0);
  m[0] = slope[0] ?? 0;
  m[n - 1] = slope[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i++) {
    const s0 = slope[i - 1] as number;
    const s1 = slope[i] as number;
    if (s0 * s1 <= 0) {
      m[i] = 0; // local extremum → flat tangent prevents overshoot
    } else {
      const h0 = dx[i - 1] as number;
      const h1 = dx[i] as number;
      const w = h0 + h1;
      // Weighted harmonic mean of the two secant slopes.
      m[i] = (3 * w) / ((w + h1) / s0 + (w + h0) / s1);
    }
  }

  const segs: BezierSegment[] = [];
  for (let i = 0; i < n - 1; i++) {
    const x0 = xs[i] as number;
    const y0 = ys[i] as number;
    const x1 = xs[i + 1] as number;
    const y1 = ys[i + 1] as number;
    const h = (dx[i] as number) / 3;
    segs.push({
      x0,
      y0,
      c1x: x0 + h,
      c1y: y0 + (m[i] as number) * h,
      c2x: x1 - h,
      c2y: y1 - (m[i + 1] as number) * h,
      x1,
      y1,
    });
  }
  return segs;
}
