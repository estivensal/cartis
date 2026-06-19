import type { CSSProperties, ReactNode } from "react";
import type { ChartLayout } from "./layout";
import type { Annotation } from "./types";

/**
 * Reference marks (threshold lines, shaded bands, point callouts) drawn as an
 * SVG layer over the plot — renderer-agnostic, so they look identical on SVG
 * and Canvas charts. Pointer-events are disabled so hover still hits the body.
 */
export function AnnotationLayer<T>({
  layout,
  annotations,
}: {
  layout: ChartLayout<T>;
  annotations: Annotation[];
}): ReactNode {
  const { width, height, plot } = layout;
  const yScaleFor = (axis: "left" | "right" | undefined) =>
    axis === "right" && layout.right ? layout.right.scale : layout.left.scale;

  return (
    <svg
      className="ct-chart__annotations"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      {annotations.map((a, i) => {
        switch (a.kind) {
          case "yLine": {
            const y = yScaleFor(a.axis)(a.value);
            return (
              <g key={i}>
                <line
                  x1={plot.x}
                  x2={plot.x + plot.width}
                  y1={y}
                  y2={y}
                  className="ct-chart__ref-line"
                  style={lineStyle(a.color, a.dashed)}
                />
                {a.label && (
                  <text
                    x={plot.x + plot.width - 4}
                    y={y - 4}
                    textAnchor="end"
                    className="ct-chart__ref-label"
                    style={textStyle(a.color)}
                  >
                    {a.label}
                  </text>
                )}
              </g>
            );
          }
          case "yBand": {
            const scale = yScaleFor(a.axis);
            const y1 = scale(a.from);
            const y2 = scale(a.to);
            return (
              <g key={i}>
                <rect
                  x={plot.x}
                  y={Math.min(y1, y2)}
                  width={plot.width}
                  height={Math.abs(y2 - y1)}
                  className="ct-chart__ref-band"
                  style={a.color ? { fill: a.color } : undefined}
                />
                {a.label && (
                  <text
                    x={plot.x + 4}
                    y={Math.min(y1, y2) + 12}
                    className="ct-chart__ref-label"
                    style={textStyle(a.color)}
                  >
                    {a.label}
                  </text>
                )}
              </g>
            );
          }
          case "xLine": {
            const x = layout.xAt(a.index);
            return (
              <g key={i}>
                <line
                  x1={x}
                  x2={x}
                  y1={plot.y}
                  y2={plot.y + plot.height}
                  className="ct-chart__ref-line"
                  style={lineStyle(a.color, a.dashed)}
                />
                {a.label && (
                  <text
                    x={x + 4}
                    y={plot.y + 12}
                    className="ct-chart__ref-label"
                    style={textStyle(a.color)}
                  >
                    {a.label}
                  </text>
                )}
              </g>
            );
          }
          case "point": {
            const x = layout.xAt(a.index);
            const y = yScaleFor(a.axis)(a.value);
            return (
              <g key={i}>
                <circle
                  cx={x}
                  cy={y}
                  r={4}
                  className="ct-chart__ref-point"
                  style={a.color ? { fill: a.color } : undefined}
                />
                {a.label && (
                  <text
                    x={x + 7}
                    y={y - 6}
                    className="ct-chart__ref-label"
                    style={textStyle(a.color)}
                  >
                    {a.label}
                  </text>
                )}
              </g>
            );
          }
        }
      })}
    </svg>
  );
}

function lineStyle(color?: string, dashed?: boolean): CSSProperties | undefined {
  const style: CSSProperties = {};
  if (color) style.stroke = color;
  if (dashed) style.strokeDasharray = "4 3";
  return Object.keys(style).length ? style : undefined;
}

function textStyle(color?: string): CSSProperties | undefined {
  return color ? { fill: color } : undefined;
}
