// ─── Stacking ─────────────────────────────────────────────────────────────────
// Turn parallel series into cumulative [base, top] bands for stacked bars/areas.
// Pure data math (no pixels): renderers map base/top through a y-scale. null/NaN
// contribute 0 to the stack (a missing value doesn't punch a hole in the column).

export interface StackBand {
  /** Cumulative value below this series at this row (the band's lower edge). */
  base: number;
  /** Cumulative value including this series (the band's upper edge). */
  top: number;
  /** This series' own value at this row (`top - base`; 0 when null/NaN). */
  value: number;
}

function num(v: number | null | undefined): number {
  return v != null && Number.isFinite(v) ? v : 0;
}

/**
 * Stack `series[s][row]` values bottom-to-top in series order. Returns a band
 * per series per row. The overall stacked maximum is `bands[last][row].top`.
 */
export function stackSeries(
  series: readonly (readonly (number | null | undefined)[])[],
): StackBand[][] {
  const rowCount = series.reduce((m, s) => Math.max(m, s.length), 0);
  const running = new Array<number>(rowCount).fill(0);

  return series.map((s) =>
    Array.from({ length: rowCount }, (_, i) => {
      const value = num(s[i]);
      const base = running[i] as number;
      const top = base + value;
      running[i] = top;
      return { base, top, value };
    }),
  );
}

/** The [min, max] y-domain covered by a stacked layout (min is 0 or below). */
export function stackedExtent(stacks: readonly StackBand[][]): [number, number] {
  let min = 0;
  let max = 0;
  for (const series of stacks) {
    for (const band of series) {
      if (band.top > max) max = band.top;
      if (band.base < min) min = band.base;
    }
  }
  return [min, max];
}
