import { describe, it, expect } from "vitest";
import { scaleLinear, scaleLog, scaleBand } from "./scale";
import { niceNum, niceTicks, logTicks, tickDecimals, formatTick } from "./ticks";
import { timeTicks } from "./time";
import { linePoints, areaPoints, barRects, monotoneSegments } from "./geometry";
import type { Point } from "./geometry";
import { stackSeries, stackedExtent } from "./stack";
import { lttb } from "./downsample";
import { lerpColor, sequentialScale, divergingScale } from "./color";

describe("scaleLinear", () => {
  it("maps domain endpoints to range endpoints", () => {
    const s = scaleLinear([0, 100], [0, 200]);
    expect(s(0)).toBe(0);
    expect(s(50)).toBe(100);
    expect(s(100)).toBe(200);
  });

  it("supports inverted ranges (pixel y grows downward)", () => {
    const s = scaleLinear([0, 10], [100, 0]);
    expect(s(0)).toBe(100);
    expect(s(10)).toBe(0);
    expect(s(5)).toBe(50);
  });

  it("invert round-trips", () => {
    const s = scaleLinear([10, 50], [0, 400]);
    expect(s.invert(s(33))).toBeCloseTo(33);
  });

  it("expands a degenerate domain instead of dividing by zero", () => {
    const s = scaleLinear([5, 5], [0, 100]);
    // 5 lands at the middle of the expanded [4,6] window.
    expect(s(5)).toBeCloseTo(50);
    expect(Number.isFinite(s(5))).toBe(true);
  });

  it("ticks() returns nice values within the domain", () => {
    const s = scaleLinear([0, 97], [0, 100]);
    const t = s.ticks(5);
    expect(t[0]).toBe(0);
    expect(t).toContain(100);
  });
});

describe("scaleLog", () => {
  it("maps decades evenly across the range", () => {
    const s = scaleLog([1, 1000], [0, 300]);
    expect(s(1)).toBeCloseTo(0);
    expect(s(10)).toBeCloseTo(100);
    expect(s(100)).toBeCloseTo(200);
    expect(s(1000)).toBeCloseTo(300);
  });

  it("clamps non-positive domain bounds rather than producing NaN", () => {
    const s = scaleLog([0, 100], [0, 100]);
    expect(Number.isFinite(s(1))).toBe(true);
  });

  it("invert round-trips", () => {
    const s = scaleLog([1, 1000], [0, 300]);
    expect(s.invert(s(42))).toBeCloseTo(42);
  });
});

describe("scaleBand", () => {
  it("positions bands across the range with center between edges", () => {
    const s = scaleBand(["a", "b", "c"], [0, 300], { paddingInner: 0, paddingOuter: 0 });
    expect(s("a")).toBeCloseTo(0);
    expect(s.bandwidth()).toBeCloseTo(100);
    expect(s.center("a")).toBeCloseTo(50);
    expect(s("b")).toBeCloseTo(100);
  });

  it("respects inner padding (gap between bands)", () => {
    const s = scaleBand(["a", "b"], [0, 100], { paddingInner: 0.5, paddingOuter: 0 });
    expect(s.bandwidth()).toBeLessThan(s.step());
  });

  it("returns NaN for an unknown category", () => {
    const s = scaleBand(["a"], [0, 10]);
    expect(Number.isNaN(s("zzz"))).toBe(true);
  });

  it("nearestIndex inverts a pixel to the closest band (pointer hit-testing)", () => {
    const s = scaleBand(["a", "b", "c"], [0, 300], { paddingInner: 0, paddingOuter: 0 });
    // centers at 50, 150, 250
    expect(s.nearestIndex(s.center("a"))).toBe(0);
    expect(s.nearestIndex(149)).toBe(1);
    expect(s.nearestIndex(151)).toBe(1);
    expect(s.nearestIndex(s.center("c"))).toBe(2);
  });

  it("nearestIndex clamps out-of-range pixels to the end bands", () => {
    const s = scaleBand(["a", "b", "c"], [0, 300]);
    expect(s.nearestIndex(-500)).toBe(0);
    expect(s.nearestIndex(99999)).toBe(2);
  });

  it("nearestIndex returns -1 when there are no bands", () => {
    expect(scaleBand([], [0, 100]).nearestIndex(50)).toBe(-1);
  });

  it("startAt/centerAt position by index — duplicate-safe (repeated labels)", () => {
    // Time-series labels often repeat (months cycling). Index addressing must
    // give each row its own slot, unlike the string lookup which collapses dups.
    const s = scaleBand(["Jan", "Feb", "Jan", "Feb"], [0, 400], {
      paddingInner: 0,
      paddingOuter: 0,
    });
    // Four distinct slots despite two distinct labels.
    expect(s.startAt(0)).toBeCloseTo(0);
    expect(s.startAt(1)).toBeCloseTo(100);
    expect(s.startAt(2)).toBeCloseTo(200);
    expect(s.startAt(3)).toBeCloseTo(300);
    expect(s.centerAt(2)).toBeCloseTo(250);
    // The string lookup collapses to the LAST occurrence — why charts use indexes.
    expect(s("Jan")).toBeCloseTo(s.startAt(2));
    // nearestIndex round-trips against centerAt for every slot.
    for (let i = 0; i < 4; i++) expect(s.nearestIndex(s.centerAt(i))).toBe(i);
  });
});

describe("niceNum / niceTicks", () => {
  it("niceNum rounds to 1/2/5 × 10ⁿ", () => {
    expect(niceNum(7, false)).toBe(10);
    expect(niceNum(3, false)).toBe(5);
    expect(niceNum(1.2, true)).toBe(1);
    expect(niceNum(4, true)).toBe(5);
  });

  it("produces clean ticks spanning the data", () => {
    const { ticks, niceMin, niceMax } = niceTicks(0, 97, 5);
    expect(niceMin).toBeLessThanOrEqual(0);
    expect(niceMax).toBeGreaterThanOrEqual(97);
    expect(ticks[0]).toBe(niceMin);
    expect(ticks[ticks.length - 1]).toBe(niceMax);
  });

  it("ticks are free of float drift", () => {
    const { ticks, step } = niceTicks(0, 1, 5);
    // Heckbert step for [0,1]/5 is 0.2 → 0, 0.2, 0.4, 0.6, 0.8, 1.0
    // and crucially NOT 0.30000000000000004 / 0.6000000000000001.
    expect(step).toBe(0.2);
    for (const t of ticks) {
      expect(t).toBe(Number(t.toFixed(10)));
    }
    expect(ticks).toContain(0.4);
    expect(ticks).toContain(0.6);
  });

  it("handles a flat domain (min === max)", () => {
    const { ticks, niceMin, niceMax } = niceTicks(50, 50, 5);
    expect(niceMin).toBeLessThan(50);
    expect(niceMax).toBeGreaterThan(50);
    expect(ticks.length).toBeGreaterThan(1);
  });

  it("handles reversed inputs defensively", () => {
    const { niceMin, niceMax } = niceTicks(100, 0, 5);
    expect(niceMin).toBeLessThanOrEqual(0);
    expect(niceMax).toBeGreaterThanOrEqual(100);
  });

  it("tickDecimals/formatTick derive precision from step", () => {
    expect(tickDecimals(0.25)).toBe(2);
    expect(tickDecimals(50)).toBe(0);
    expect(formatTick(0.5, 0.25)).toBe("0.50");
    expect(formatTick(50, 50)).toBe("50");
  });

  it("logTicks emits decade ticks spanning the domain", () => {
    const { ticks, niceMin, niceMax } = logTicks(3, 4200);
    expect(ticks).toEqual([1, 10, 100, 1000, 10000]);
    expect(niceMin).toBe(1);
    expect(niceMax).toBe(10000);
  });

  it("logTicks clamps non-positive bounds", () => {
    const { ticks } = logTicks(0, 100);
    expect(ticks[ticks.length - 1]).toBe(100);
    expect(ticks.every((t) => t > 0)).toBe(true);
  });
});

describe("timeTicks", () => {
  const day = 86_400_000;
  it("picks day granularity for a ~week span and aligns to (local) midnight", () => {
    const start = Date.UTC(2024, 0, 1);
    const { ticks, unit } = timeTicks(start, start + 6 * day, 6);
    expect(unit === "day").toBe(true);
    expect(ticks.length).toBeGreaterThanOrEqual(5);
    // Ticks align to local midnight (floor uses calendar fields, not UTC ms).
    for (const t of ticks) {
      const d = new Date(t);
      expect(d.getHours()).toBe(0);
      expect(d.getMinutes()).toBe(0);
      expect(d.getSeconds()).toBe(0);
    }
  });

  it("picks month granularity for a multi-month span", () => {
    const { unit, ticks } = timeTicks(Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 31), 6);
    expect(unit === "month").toBe(true);
    expect(ticks.length).toBeGreaterThan(2);
  });

  it("picks year granularity for a multi-year span", () => {
    const { unit } = timeTicks(Date.UTC(2010, 0, 1), Date.UTC(2024, 0, 1), 6);
    expect(unit === "year").toBe(true);
  });

  it("keeps all ticks within the domain", () => {
    const lo = Date.UTC(2024, 2, 10);
    const hi = Date.UTC(2024, 2, 20);
    const { ticks } = timeTicks(lo, hi, 6);
    for (const t of ticks) {
      expect(t).toBeGreaterThanOrEqual(lo);
      expect(t).toBeLessThanOrEqual(hi);
    }
  });
});

describe("lttb downsampling", () => {
  const series = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: Math.sin(i / 10) * 100 }));

  it("reduces to the requested count, keeping first and last", () => {
    const out = lttb(series, 50);
    expect(out.length).toBe(50);
    expect(out[0]).toEqual(series[0]);
    expect(out[out.length - 1]).toEqual(series[series.length - 1]);
  });

  it("returns the input untouched when already under threshold", () => {
    const small = series.slice(0, 10);
    expect(lttb(small, 50)).toHaveLength(10);
  });

  it("preserves the extremes (peak/trough survive)", () => {
    const out = lttb(series, 20);
    const peakIn = Math.max(...series.map((p) => p.y));
    const peakOut = Math.max(...out.map((p) => p.y));
    // The sampled peak should be close to the true peak, not flattened away.
    expect(peakOut).toBeGreaterThan(peakIn * 0.9);
  });
});

describe("color scales", () => {
  it("lerpColor interpolates and handles shorthand hex", () => {
    expect(lerpColor("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(lerpColor("#000", "#fff", 0)).toBe("#000000");
    expect(lerpColor("#000", "#fff", 1)).toBe("#ffffff");
  });

  it("sequentialScale clamps out-of-range values to the ends", () => {
    const s = sequentialScale(["#000000", "#ffffff"], [0, 100]);
    expect(s(0)).toBe("#000000");
    expect(s(100)).toBe("#ffffff");
    expect(s(-50)).toBe("#000000");
    expect(s(999)).toBe("#ffffff");
  });

  it("divergingScale puts mid at center and diverges by sign", () => {
    const s = divergingScale("#ff0000", "#ffffff", "#0000ff", [-10, 10], 0);
    expect(s(0)).toBe("#ffffff");
    expect(s(-10)).toBe("#ff0000");
    expect(s(10)).toBe("#0000ff");
  });
});

describe("stacking", () => {
  it("accumulates bands bottom-to-top in series order", () => {
    const stacks = stackSeries([
      [10, 20],
      [5, 0],
      [2, 8],
    ]);
    expect(stacks[0]).toEqual([
      { base: 0, top: 10, value: 10 },
      { base: 0, top: 20, value: 20 },
    ]);
    expect(stacks[1]?.[0]).toEqual({ base: 10, top: 15, value: 5 });
    expect(stacks[2]?.[0]).toEqual({ base: 15, top: 17, value: 2 });
    // Last layer's top is the column total.
    expect(stacks[2]?.[1]?.top).toBe(28);
  });

  it("treats null/NaN as 0 (no hole in the column)", () => {
    const stacks = stackSeries([
      [10, null],
      [5, 7],
    ]);
    expect(stacks[1]?.[1]).toEqual({ base: 0, top: 7, value: 7 });
  });

  it("stackedExtent spans 0..max column total", () => {
    const stacks = stackSeries([
      [10, 20],
      [5, 8],
    ]);
    expect(stackedExtent(stacks)).toEqual([0, 28]);
  });
});

describe("geometry: linePoints", () => {
  const xAt = (i: number) => i * 10;
  const yAt = (v: number) => 100 - v;

  it("maps values through the supplied scales", () => {
    const pts = linePoints([10, 20, 30], xAt, yAt);
    expect(pts.map((p) => p.x)).toEqual([0, 10, 20]);
    expect(pts.map((p) => p.y)).toEqual([90, 80, 70]);
    expect(pts.every((p) => p.defined)).toBe(true);
  });

  it("flags null/undefined/NaN as gaps", () => {
    const pts = linePoints([10, null, NaN, 40, undefined], xAt, yAt);
    expect(pts.map((p) => p.defined)).toEqual([true, false, false, true, false]);
  });
});

describe("geometry: areaPoints", () => {
  it("closes a single run with a reversed baseline", () => {
    const line: Point[] = [
      { x: 0, y: 10, defined: true },
      { x: 10, y: 20, defined: true },
    ];
    const runs = areaPoints(line, 100);
    expect(runs).toHaveLength(1);
    const poly = runs[0]!;
    // top (2) + baseline (2)
    expect(poly).toHaveLength(4);
    expect(poly[2]!.y).toBe(100);
    expect(poly[3]!.y).toBe(100);
  });

  it("splits into separate closed areas across a gap", () => {
    const line: Point[] = [
      { x: 0, y: 10, defined: true },
      { x: 10, y: 0, defined: false },
      { x: 20, y: 30, defined: true },
      { x: 30, y: 40, defined: true },
    ];
    const runs = areaPoints(line, 100);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toHaveLength(2); // 1 top + 1 baseline
    expect(runs[1]).toHaveLength(4); // 2 top + 2 baseline
  });
});

describe("geometry: barRects", () => {
  const bandAt = (i: number) => i * 20;
  const yAt = (v: number) => 100 - v;

  it("builds rects from baseline toward the value", () => {
    const rects = barRects([30, 60], bandAt, 15, yAt, 100);
    expect(rects).toHaveLength(2);
    expect(rects[0]).toEqual({ x: 0, y: 70, width: 15, height: 30 });
    expect(rects[1]).toEqual({ x: 20, y: 40, width: 15, height: 60 });
  });

  it("normalizes negative values (bar below baseline)", () => {
    const yNeg = (v: number) => 50 - v; // baseline at 50
    const rects = barRects([-20], bandAt, 15, yNeg, 50);
    expect(rects[0]!.y).toBe(50);
    expect(rects[0]!.height).toBe(20);
  });

  it("skips null/NaN values", () => {
    const rects = barRects([10, null, NaN, 40], bandAt, 15, yAt, 100);
    expect(rects).toHaveLength(2);
  });
});

describe("geometry: monotoneSegments", () => {
  it("emits one bezier per interval", () => {
    const pts = linePoints(
      [0, 10, 5, 20],
      (i) => i * 10,
      (v) => v
    );
    const segs = monotoneSegments(pts);
    expect(segs).toHaveLength(3);
    expect(segs[0]!.x0).toBe(0);
    expect(segs[2]!.x1).toBe(30);
  });

  it("flattens tangents at local extrema (no overshoot)", () => {
    // Peak at the middle point → its tangent must be 0, keeping the curve ≤ peak.
    const pts: Point[] = [
      { x: 0, y: 0, defined: true },
      { x: 10, y: 10, defined: true },
      { x: 20, y: 0, defined: true },
    ];
    const segs = monotoneSegments(pts);
    // Control points around the peak share the peak's y (flat tangent).
    expect(segs[0]!.c2y).toBe(10);
    expect(segs[1]!.c1y).toBe(10);
  });

  it("does not connect points across a gap", () => {
    const pts: Point[] = [
      { x: 0, y: 0, defined: true },
      { x: 10, y: 10, defined: true },
      { x: 20, y: 0, defined: false },
      { x: 30, y: 5, defined: true },
      { x: 40, y: 8, defined: true },
    ];
    const segs = monotoneSegments(pts);
    // Run A: [0,10] → 1 seg. Run B: [30,40] → 1 seg. No seg bridges the gap.
    expect(segs).toHaveLength(2);
    expect(segs[1]!.x0).toBe(30);
  });
});
