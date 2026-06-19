import { useRef, type ReactNode } from "react";
import { linePoints, scaleLinear } from "@cartis/core/chart";
import { areaPath } from "./path";
import { seriesVar } from "./theme";

export interface BrushProps<T> {
  data: T[];
  /** Series used for the overview sparkline. */
  value: (row: T, index: number) => number;
  /** Controlled visible window as inclusive [start, end] row indices. */
  range: [number, number];
  onChange: (range: [number, number]) => void;
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}

type DragMode = "left" | "right" | "move" | null;

/**
 * A range-overview brush: a mini chart of the full series with a draggable
 * window. Controlled — emits `[startIndex, endIndex]`; pair it with a main chart
 * by slicing `data` to that window (the classic financial time-series overview).
 */
export function Brush<T>(props: BrushProps<T>): ReactNode {
  const { data, value, range, onChange, width = 640, height = 56, color } = props;
  const n = data.length;
  const pad = 4;
  const innerW = width - pad * 2;
  const drag = useRef<{ mode: DragMode; startX: number; startRange: [number, number] }>({
    mode: null,
    startX: 0,
    startRange: range,
  });

  const xOf = (i: number) => pad + (n <= 1 ? 0 : (i / (n - 1)) * innerW);
  const indexOf = (px: number) => (n <= 1 ? 0 : Math.round(((px - pad) / innerW) * (n - 1)));

  // Overview sparkline.
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = value(data[i] as T, i);
    if (Number.isFinite(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min)) {
    min = 0;
    max = 1;
  }
  const y = scaleLinear([min, max], [height - pad, pad]);
  const pts = linePoints(
    data.map((r, i) => value(r, i)),
    xOf,
    (v) => y(v)
  );
  const fill = color ?? seriesVar(0);

  const [s, e] = range;
  const left = xOf(s);
  const right = xOf(e);

  const onPointerDown = (mode: DragMode) => (ev: React.PointerEvent) => {
    ev.stopPropagation();
    (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
    drag.current = { mode, startX: localX(ev), startRange: [s, e] };
  };
  const localX = (ev: React.PointerEvent) =>
    ev.clientX - (ev.currentTarget as Element).closest("svg")!.getBoundingClientRect().left;

  const onPointerMove = (ev: React.PointerEvent) => {
    const d = drag.current;
    if (!d.mode) return;
    const idx = indexOf(localX(ev));
    const [rs, re] = d.startRange;
    if (d.mode === "left") onChange([clamp(Math.min(idx, re), 0, re), re]);
    else if (d.mode === "right") onChange([rs, clamp(Math.max(idx, rs), rs, n - 1)]);
    else {
      const size = re - rs;
      const deltaIdx = indexOf(localX(ev)) - indexOf(d.startX);
      const ns = clamp(rs + deltaIdx, 0, n - 1 - size);
      onChange([ns, ns + size]);
    }
  };
  const onPointerUp = () => {
    drag.current.mode = null;
  };

  return (
    <svg
      className={"ct-brush" + (props.className ? " " + props.className : "")}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      role="slider"
      aria-label="Visible range"
    >
      <path
        d={areaPath(pts, height - pad, "monotone")}
        fill={fill}
        fillOpacity={0.18}
        stroke={fill}
        strokeWidth={1}
      />
      {/* Dim the area outside the window. */}
      <rect x={0} y={0} width={left} height={height} className="ct-brush__mask" />
      <rect x={right} y={0} width={width - right} height={height} className="ct-brush__mask" />
      {/* Window + handles. */}
      <rect
        x={left}
        y={0}
        width={Math.max(0, right - left)}
        height={height}
        className="ct-brush__window"
        onPointerDown={onPointerDown("move")}
      />
      <rect
        x={left - 3}
        y={0}
        width={6}
        height={height}
        className="ct-brush__handle"
        onPointerDown={onPointerDown("left")}
      />
      <rect
        x={right - 3}
        y={0}
        width={6}
        height={height}
        className="ct-brush__handle"
        onPointerDown={onPointerDown("right")}
      />
    </svg>
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}
