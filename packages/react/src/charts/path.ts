// SVG emitter — turns core geometry into path `d` strings. The Canvas emitter
// (canvas.ts) consumes the SAME points/segments via different draw calls.

import { lttb, monotoneSegments, type Point, type BezierSegment } from "@cartis/core/chart";
import type { Curve } from "./types";

/**
 * Downsample line points to ~`maxPoints` via LTTB, preserving shape. Skipped if
 * the data has gaps (non-finite points), since LTTB assumes a continuous run.
 */
export function downsamplePoints(points: Point[], maxPoints: number | undefined): Point[] {
  if (!maxPoints || points.length <= maxPoints) return points;
  if (points.some((p) => !p.defined || !Number.isFinite(p.y))) return points;
  return lttb(points, maxPoints);
}

/** Split a point list into runs of consecutive finite points (gaps removed). */
export function splitRuns(points: readonly Point[]): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (const p of points) {
    if (p.defined && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      run.push(p);
    } else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

/** Stroke path for a line. `monotone` uses Fritsch–Carlson cubic segments. */
export function linePath(points: readonly Point[], curve: Curve): string {
  const runs = splitRuns(points);
  let d = "";
  for (const run of runs) {
    if (run.length === 0) continue;
    const first = run[0] as Point;
    d += `M${first.x},${first.y}`;
    if (curve === "monotone" && run.length >= 2) {
      for (const s of monotoneSegments(run)) {
        d += `C${s.c1x},${s.c1y} ${s.c2x},${s.c2y} ${s.x1},${s.y1}`;
      }
    } else {
      for (let i = 1; i < run.length; i++) {
        const p = run[i] as Point;
        d += `L${p.x},${p.y}`;
      }
    }
  }
  return d;
}

/** Closed area path: baseline → up → (curved) top → down → close, per run. */
export function areaPath(points: readonly Point[], baselineY: number, curve: Curve): string {
  const runs = splitRuns(points);
  let d = "";
  for (const run of runs) {
    if (run.length === 0) continue;
    const first = run[0] as Point;
    const last = run[run.length - 1] as Point;
    d += `M${first.x},${baselineY}L${first.x},${first.y}`;
    if (curve === "monotone" && run.length >= 2) {
      for (const s of monotoneSegments(run)) {
        d += `C${s.c1x},${s.c1y} ${s.c2x},${s.c2y} ${s.x1},${s.y1}`;
      }
    } else {
      for (let i = 1; i < run.length; i++) {
        const p = run[i] as Point;
        d += `L${p.x},${p.y}`;
      }
    }
    d += `L${last.x},${baselineY}Z`;
  }
  return d;
}

/**
 * Closed area between a top contour and a (non-flat) base contour — for STACKED
 * areas where one series sits on another. The base edge is drawn right-to-left
 * with the SAME curve through the SAME points the layer below used for its top,
 * so adjacent layers share an exact boundary (no slivers or overlaps). Assumes
 * aligned, gapless `top`/`base` of equal length (stacking fills gaps with 0).
 */
export function areaBandPath(
  top: readonly Point[],
  base: readonly Point[],
  curve: Curve,
): string {
  if (top.length < 2) return "";
  const first = top[0] as Point;
  const lastBase = base[base.length - 1] as Point;
  let d = `M${first.x},${first.y}`;
  if (curve === "monotone") {
    for (const s of monotoneSegments(top)) {
      d += `C${s.c1x},${s.c1y} ${s.c2x},${s.c2y} ${s.x1},${s.y1}`;
    }
  } else {
    for (let i = 1; i < top.length; i++) {
      const p = top[i] as Point;
      d += `L${p.x},${p.y}`;
    }
  }
  d += `L${lastBase.x},${lastBase.y}`;
  if (curve === "monotone") {
    // Reverse the base segments so the closing edge runs right-to-left.
    for (const s of reverseSegments(monotoneSegments(base))) {
      d += `C${s.c1x},${s.c1y} ${s.c2x},${s.c2y} ${s.x1},${s.y1}`;
    }
  } else {
    for (let i = base.length - 2; i >= 0; i--) {
      const p = base[i] as Point;
      d += `L${p.x},${p.y}`;
    }
  }
  return d + "Z";
}

/** Reverse a chain of cubic segments (swap endpoints + control points, reverse order). */
function reverseSegments(segs: readonly BezierSegment[]): BezierSegment[] {
  return segs
    .slice()
    .reverse()
    .map((s) => ({
      x0: s.x1,
      y0: s.y1,
      c1x: s.c2x,
      c1y: s.c2y,
      c2x: s.c1x,
      c2y: s.c1y,
      x1: s.x0,
      y1: s.y0,
    }));
}
