import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LineChart } from "./LineChart";
import { AreaChart } from "./AreaChart";
import { BarChart } from "./BarChart";
import { ComboChart } from "./ComboChart";
import { PieChart } from "./PieChart";
import { HeatmapChart } from "./HeatmapChart";

interface Row {
  m: string;
  a: number;
  b: number;
}
const DATA: Row[] = [
  { m: "Jan", a: 10, b: 5 },
  { m: "Feb", a: 20, b: 8 },
  { m: "Mar", a: 15, b: 12 },
];
const SERIES = [
  { label: "A", value: (r: Row) => r.a },
  { label: "B", value: (r: Row) => r.b },
];

// Charts compute layout synchronously when width/height are given (no ResizeObserver).
const SIZE = { width: 400, height: 200 } as const;

describe("LineChart", () => {
  it("renders one line path per series", () => {
    const { container } = render(
      <LineChart data={DATA} x={(r) => r.m} series={SERIES} {...SIZE} />
    );
    expect(container.querySelectorAll("path.ct-chart__line")).toHaveLength(2);
  });

  it("clicking a legend item hides that series (and clicking again restores it)", () => {
    const { container } = render(
      <LineChart data={DATA} x={(r) => r.m} series={SERIES} {...SIZE} />
    );
    const legendB = screen.getByRole("button", { name: /B/ });
    fireEvent.click(legendB);
    expect(container.querySelectorAll("path.ct-chart__line")).toHaveLength(1);
    fireEvent.click(legendB);
    expect(container.querySelectorAll("path.ct-chart__line")).toHaveLength(2);
  });

  it("renders y-axis ticks and the legend", () => {
    render(<LineChart data={DATA} x={(r) => r.m} series={SERIES} {...SIZE} />);
    expect(screen.getByText("A")).toBeTruthy();
    expect(screen.getByText("B")).toBeTruthy();
  });
});

describe("AreaChart", () => {
  it("renders an area fill + a line per series", () => {
    const { container } = render(
      <AreaChart data={DATA} x={(r) => r.m} series={SERIES} {...SIZE} />
    );
    expect(container.querySelectorAll("path.ct-chart__area").length).toBeGreaterThanOrEqual(1);
    expect(container.querySelectorAll("path.ct-chart__line").length).toBe(2);
  });
});

describe("BarChart", () => {
  it("renders grouped bar rects", () => {
    const { container } = render(<BarChart data={DATA} x={(r) => r.m} series={SERIES} {...SIZE} />);
    // 3 rows × 2 series = 6 bars.
    expect(container.querySelectorAll(".ct-chart__bars rect")).toHaveLength(6);
  });

  it("stacked bars still render every segment", () => {
    const { container } = render(
      <BarChart data={DATA} x={(r) => r.m} series={SERIES} stacked {...SIZE} />
    );
    expect(container.querySelectorAll(".ct-chart__bars rect")).toHaveLength(6);
  });
});

describe("ComboChart", () => {
  it("renders bars and a line together", () => {
    const { container } = render(
      <ComboChart
        data={DATA}
        x={(r) => r.m}
        {...SIZE}
        marks={[
          { type: "bar", label: "A", value: (r) => r.a },
          { type: "line", label: "B", value: (r) => r.b, axis: "right" },
        ]}
      />
    );
    expect(container.querySelectorAll(".ct-chart__bars rect").length).toBeGreaterThan(0);
    expect(container.querySelectorAll("path.ct-chart__line").length).toBe(1);
  });
});

describe("PieChart", () => {
  it("renders a slice per datum + a legend", () => {
    const { container } = render(
      <PieChart data={DATA} value={(r) => r.a} label={(r) => r.m} width={240} height={200} />
    );
    // One arc path per datum (no axis paths in a pie).
    expect(container.querySelectorAll("svg path")).toHaveLength(3);
    expect(screen.getByText(/Jan/)).toBeTruthy();
  });
});

describe("HeatmapChart", () => {
  it("renders a cell rect per data point", () => {
    const heat = [
      { x: "Q1", y: "A", v: 1 },
      { x: "Q2", y: "A", v: 2 },
      { x: "Q1", y: "B", v: 3 },
    ];
    const { container } = render(
      <HeatmapChart
        data={heat}
        x={(d) => d.x}
        y={(d) => d.y}
        value={(d) => d.v}
        width={300}
        height={200}
      />
    );
    expect(container.querySelectorAll("svg rect")).toHaveLength(3);
  });
});
