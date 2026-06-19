// Canvas emitter — the same core geometry as path.ts, drawn with 2D context
// calls instead of SVG `d` strings.

import { monotoneSegments, type Point, type Rect } from "@cartis/core/chart";
import { splitRuns } from "./path";
import type { Curve } from "./types";

/** Trace a line into the current path (no stroke/fill — caller decides). */
function traceLine(ctx: CanvasRenderingContext2D, run: readonly Point[], curve: Curve): void {
  const first = run[0] as Point;
  ctx.moveTo(first.x, first.y);
  if (curve === "monotone" && run.length >= 2) {
    for (const s of monotoneSegments(run)) {
      ctx.bezierCurveTo(s.c1x, s.c1y, s.c2x, s.c2y, s.x1, s.y1);
    }
  } else {
    for (let i = 1; i < run.length; i++) {
      const p = run[i] as Point;
      ctx.lineTo(p.x, p.y);
    }
  }
}

export function strokePath(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  curve: Curve,
  color: string,
  lineWidth = 2,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const run of splitRuns(points)) {
    if (run.length === 0) continue;
    ctx.beginPath();
    traceLine(ctx, run, curve);
    ctx.stroke();
  }
  ctx.restore();
}

export function fillArea(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  baselineY: number,
  curve: Curve,
  color: string,
  opacity = 0.15,
): void {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  for (const run of splitRuns(points)) {
    if (run.length === 0) continue;
    const first = run[0] as Point;
    const last = run[run.length - 1] as Point;
    ctx.beginPath();
    ctx.moveTo(first.x, baselineY);
    ctx.lineTo(first.x, first.y);
    traceLine(ctx, run, curve);
    ctx.lineTo(last.x, baselineY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Canvas twin of `areaBandPath` — fill the region between a top and base contour. */
export function fillAreaBand(
  ctx: CanvasRenderingContext2D,
  top: readonly Point[],
  base: readonly Point[],
  curve: Curve,
  color: string,
  opacity = 0.15,
): void {
  if (top.length < 2) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  ctx.beginPath();
  traceLine(ctx, top, curve);
  const lastBase = base[base.length - 1] as Point;
  ctx.lineTo(lastBase.x, lastBase.y);
  // Base traced in reverse so the path closes cleanly around the band.
  const rev = base.slice().reverse();
  if (curve === "monotone" && rev.length >= 2) {
    for (const s of monotoneSegments(rev)) {
      ctx.bezierCurveTo(s.c1x, s.c1y, s.c2x, s.c2y, s.x1, s.y1);
    }
  } else {
    for (let i = 1; i < rev.length; i++) {
      const p = rev[i] as Point;
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function fillRects(
  ctx: CanvasRenderingContext2D,
  rects: readonly Rect[],
  color: string,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (const r of rects) ctx.fillRect(r.x, r.y, r.width, r.height);
  ctx.restore();
}

export function strokeSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  lineWidth = 1,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}
