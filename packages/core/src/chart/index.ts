// @cartis/core/chart — framework-agnostic chart math.
// Scales, nice ticks, and abstract geometry that both the SVG and Canvas
// renderers in @cartis/react consume. Zero dependencies, no DOM.

export { scaleLinear, scaleLog, scaleTime, scaleBand } from "./scale";
export type { LinearScale, LogScale, BandScale, BandOptions } from "./scale";

export { niceNum, niceTicks, logTicks, tickDecimals, formatTick } from "./ticks";
export type { NiceTicks } from "./ticks";

export { timeTicks } from "./time";
export type { TimeTicks } from "./time";

export { linePoints, areaPoints, barRects, bandRects, monotoneSegments } from "./geometry";
export type { Point, Rect, BezierSegment } from "./geometry";

export { stackSeries, stackedExtent } from "./stack";
export type { StackBand } from "./stack";

export { lttb } from "./downsample";
export type { XY } from "./downsample";

export { lerpColor, sampleStops, sequentialScale, divergingScale } from "./color";
