// ─── Chart image export ─────────────────────────────────────────────────────
// Download a rendered chart as SVG or PNG. Complements the data export (toCSV/
// toJSON) in @cartis/core. Resolves --ct-* tokens onto the cloned SVG so it renders
// standalone (outside the document, var() has nothing to inherit from).

// Tokens the charts reference — copied inline so exported images keep their theme.
const EXPORTED_TOKENS = [
  "--ct-background",
  "--ct-foreground",
  "--ct-muted-foreground",
  "--ct-border",
  "--ct-accent",
  "--ct-destructive",
  "--ct-primary",
  "--ct-card",
  "--ct-chart-1",
  "--ct-chart-2",
  "--ct-chart-3",
  "--ct-chart-4",
  "--ct-chart-5",
  "--ct-font-sans",
  "--ct-font-mono",
];

function findSvg(container: Element): SVGSVGElement | null {
  if (container instanceof SVGSVGElement) return container;
  return container.querySelector("svg.ct-chart__svg") ?? container.querySelector("svg");
}

function findCanvas(container: Element): HTMLCanvasElement | null {
  if (container instanceof HTMLCanvasElement) return container;
  return container.querySelector("canvas.ct-chart__canvas");
}

/** Clone the chart SVG with resolved theme tokens + a solid background. */
function serializeSvg(
  svg: SVGSVGElement,
  background?: string
): { xml: string; width: number; height: number } {
  const cs = getComputedStyle(svg);
  const width = svg.viewBox.baseVal?.width || svg.clientWidth || 640;
  const height = svg.viewBox.baseVal?.height || svg.clientHeight || 280;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  // Inline the design tokens so var() resolves outside the document.
  let style = "";
  for (const t of EXPORTED_TOKENS) {
    const v = cs.getPropertyValue(t).trim();
    if (v) style += `${t}:${v};`;
  }
  if (background) style += `background:${background};`;
  clone.setAttribute("style", style);
  return { xml: new XMLSerializer().serializeToString(clone), width, height };
}

function triggerDownload(href: string, filename: string): void {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
}

/** Download the chart inside `container` as an `.svg` file. */
export function exportChartSVG(container: Element, filename = "chart.svg"): void {
  const svg = findSvg(container);
  if (!svg) throw new Error("exportChartSVG: no <svg> found (canvas charts export to PNG only)");
  const { xml } = serializeSvg(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
  triggerDownload(url, filename);
  URL.revokeObjectURL(url);
}

/**
 * Download the chart inside `container` as a `.png`. Canvas charts are captured
 * directly; SVG charts are rasterized at `scale`× (default 2 for retina) on a
 * background (default the resolved `--ct-background`).
 */
export async function exportChartPNG(
  container: Element,
  filename = "chart.png",
  options: { scale?: number; background?: string } = {}
): Promise<void> {
  const scale = options.scale ?? 2;

  const canvasEl = findCanvas(container);
  if (canvasEl) {
    triggerDownload(canvasEl.toDataURL("image/png"), filename);
    return;
  }

  const svg = findSvg(container);
  if (!svg) throw new Error("exportChartPNG: no chart surface found");
  const bg =
    options.background ??
    (getComputedStyle(svg).getPropertyValue("--ct-background").trim() || "#fff");
  const { xml, width, height } = serializeSvg(svg, bg);

  const img = new Image();
  const svgUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("exportChartPNG: failed to rasterize SVG"));
    img.src = svgUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("exportChartPNG: no 2D context");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  triggerDownload(canvas.toDataURL("image/png"), filename);
}
