// ─── Downsampling ─────────────────────────────────────────────────────────────
// Largest-Triangle-Three-Buckets (Sveinn Steinarsson, 2013). Reduces a dense
// series to ~`threshold` points while preserving its visual shape (peaks, dips,
// slopes) far better than naive every-Nth sampling — so a million-point line
// renders fast without lying about the data.

export interface XY {
  x: number;
  y: number;
}

/**
 * Downsample `points` (assumed sorted by x) to at most `threshold` points using
 * LTTB. First and last points are always kept. Returns the input unchanged when
 * it's already at or below the threshold, or the threshold is < 3.
 */
export function lttb<P extends XY>(points: readonly P[], threshold: number): P[] {
  const n = points.length;
  if (threshold >= n || threshold < 3) return points.slice();

  const sampled: P[] = [];
  const bucketSize = (n - 2) / (threshold - 2);
  let a = 0; // index of the last selected point
  sampled.push(points[0] as P);

  for (let i = 0; i < threshold - 2; i++) {
    // Average point of the NEXT bucket (the triangle's far vertex).
    let avgX = 0;
    let avgY = 0;
    const start = Math.floor((i + 1) * bucketSize) + 1;
    let end = Math.floor((i + 2) * bucketSize) + 1;
    end = end < n ? end : n;
    const span = end - start || 1;
    for (let j = start; j < end; j++) {
      const p = points[j] as P;
      avgX += p.x;
      avgY += p.y;
    }
    avgX /= span;
    avgY /= span;

    // Pick the point in THIS bucket forming the largest triangle with `a` + avg.
    const rangeStart = Math.floor(i * bucketSize) + 1;
    const rangeEnd = Math.floor((i + 1) * bucketSize) + 1;
    const pa = points[a] as P;
    let maxArea = -1;
    let chosen = rangeStart;
    for (let j = rangeStart; j < rangeEnd && j < n; j++) {
      const pj = points[j] as P;
      const area = Math.abs((pa.x - avgX) * (pj.y - pa.y) - (pa.x - pj.x) * (avgY - pa.y)) / 2;
      if (area > maxArea) {
        maxArea = area;
        chosen = j;
      }
    }
    sampled.push(points[chosen] as P);
    a = chosen;
  }

  sampled.push(points[n - 1] as P);
  return sampled;
}
