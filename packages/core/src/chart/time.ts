// ─── Time ticks ───────────────────────────────────────────────────────────────
// "Nice" time-axis ticks at human intervals (1/5/15/30 sec → min → hour →
// day/week → month/quarter → year), aligned to calendar boundaries and labelled
// at the granularity of the chosen step. Calendar-correct (months/years are not
// fixed-width) and DST-safe because stepping uses Date field arithmetic, not
// fixed millisecond addition. Locale formatting via cached Intl.DateTimeFormat.

type Unit = "second" | "minute" | "hour" | "day" | "month" | "year";

interface Candidate {
  unit: Unit;
  step: number;
  /** Approximate span of one step, for picking granularity. */
  approxMs: number;
}

const S = 1000;
const MIN = 60 * S;
const HR = 60 * MIN;
const DAY = 24 * HR;

const CANDIDATES: Candidate[] = [
  { unit: "second", step: 1, approxMs: S },
  { unit: "second", step: 5, approxMs: 5 * S },
  { unit: "second", step: 15, approxMs: 15 * S },
  { unit: "second", step: 30, approxMs: 30 * S },
  { unit: "minute", step: 1, approxMs: MIN },
  { unit: "minute", step: 5, approxMs: 5 * MIN },
  { unit: "minute", step: 15, approxMs: 15 * MIN },
  { unit: "minute", step: 30, approxMs: 30 * MIN },
  { unit: "hour", step: 1, approxMs: HR },
  { unit: "hour", step: 3, approxMs: 3 * HR },
  { unit: "hour", step: 6, approxMs: 6 * HR },
  { unit: "hour", step: 12, approxMs: 12 * HR },
  { unit: "day", step: 1, approxMs: DAY },
  { unit: "day", step: 7, approxMs: 7 * DAY },
  { unit: "month", step: 1, approxMs: 30 * DAY },
  { unit: "month", step: 3, approxMs: 91 * DAY },
  { unit: "month", step: 6, approxMs: 182 * DAY },
  { unit: "year", step: 1, approxMs: 365 * DAY },
  { unit: "year", step: 2, approxMs: 730 * DAY },
  { unit: "year", step: 5, approxMs: 1825 * DAY },
  { unit: "year", step: 10, approxMs: 3650 * DAY },
];

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions, locale?: string): Intl.DateTimeFormat {
  const key = (locale ?? "") + JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, opts);
    fmtCache.set(key, f);
  }
  return f;
}

function floorTo(date: Date, unit: Unit, step: number): Date {
  const d = new Date(date.getTime());
  d.setMilliseconds(0);
  switch (unit) {
    case "second":
      d.setSeconds(Math.floor(d.getSeconds() / step) * step);
      return d;
    case "minute":
      d.setSeconds(0);
      d.setMinutes(Math.floor(d.getMinutes() / step) * step);
      return d;
    case "hour":
      d.setSeconds(0, 0);
      d.setMinutes(0);
      d.setHours(Math.floor(d.getHours() / step) * step);
      return d;
    case "day":
      d.setHours(0, 0, 0, 0);
      return d;
    case "month":
      d.setHours(0, 0, 0, 0);
      d.setDate(1);
      d.setMonth(Math.floor(d.getMonth() / step) * step);
      return d;
    case "year":
      d.setHours(0, 0, 0, 0);
      d.setMonth(0, 1);
      d.setFullYear(Math.floor(d.getFullYear() / step) * step);
      return d;
  }
}

function advance(date: Date, unit: Unit, step: number): Date {
  const d = new Date(date.getTime());
  switch (unit) {
    case "second":
      d.setSeconds(d.getSeconds() + step);
      break;
    case "minute":
      d.setMinutes(d.getMinutes() + step);
      break;
    case "hour":
      d.setHours(d.getHours() + step);
      break;
    case "day":
      d.setDate(d.getDate() + step);
      break;
    case "month":
      d.setMonth(d.getMonth() + step);
      break;
    case "year":
      d.setFullYear(d.getFullYear() + step);
      break;
  }
  return d;
}

function formatterFor(unit: Unit, locale?: string): (ms: number) => string {
  let opts: Intl.DateTimeFormatOptions;
  switch (unit) {
    case "second":
      opts = { hour: "2-digit", minute: "2-digit", second: "2-digit" };
      break;
    case "minute":
    case "hour":
      opts = { hour: "2-digit", minute: "2-digit" };
      break;
    case "day":
      opts = { month: "short", day: "numeric" };
      break;
    case "month":
      opts = { month: "short", year: "numeric" };
      break;
    case "year":
      opts = { year: "numeric" };
      break;
  }
  const f = fmt(opts, locale);
  return (ms) => f.format(new Date(ms));
}

export interface TimeTicks {
  /** Tick timestamps (ms), ascending. */
  ticks: number[];
  /** Format a timestamp at the granularity of the chosen step. */
  format: (ms: number) => string;
  unit: Unit;
  step: number;
}

/**
 * Compute ~`targetCount` calendar-aligned ticks across `[min, max]` (ms epoch).
 * Picks the interval whose span best matches the requested density.
 */
export function timeTicks(min: number, max: number, targetCount = 6, locale?: string): TimeTicks {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    const f = formatterFor("day", locale);
    return { ticks: [min], format: f, unit: "day", step: 1 };
  }
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const target = (hi - lo) / Math.max(1, targetCount);

  // Smallest candidate whose step is ≥ the target spacing (so we don't overcrowd).
  let chosen = CANDIDATES[CANDIDATES.length - 1] as Candidate;
  for (const c of CANDIDATES) {
    if (c.approxMs >= target) {
      chosen = c;
      break;
    }
  }

  const ticks: number[] = [];
  let cur = floorTo(new Date(lo), chosen.unit, chosen.step);
  // The floored start may precede lo; include the first tick ≥ lo.
  while (cur.getTime() < lo) cur = advance(cur, chosen.unit, chosen.step);
  while (cur.getTime() <= hi) {
    ticks.push(cur.getTime());
    cur = advance(cur, chosen.unit, chosen.step);
  }
  return { ticks, format: formatterFor(chosen.unit, locale), unit: chosen.unit, step: chosen.step };
}
