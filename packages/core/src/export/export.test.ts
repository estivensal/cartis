import { describe, it, expect } from "vitest";
import { toCSV, toJSON, type ExportColumn } from "./index";

interface Row {
  id: number;
  name: string;
  revenue: number;
  note: string | null;
}

const ROWS: Row[] = [
  { id: 1, name: "Meridian", revenue: 4821, note: "ok" },
  { id: 2, name: 'Vantage, "V"', revenue: 2340, note: null },
  { id: 3, name: "Multi\nline", revenue: 1890, note: "x" },
];

const COLS: ExportColumn<Row>[] = [
  { id: "name", header: "Name", getValue: (r) => r.name },
  { id: "revenue", header: "Revenue", getValue: (r) => r.revenue },
  { id: "note", header: "Note", getValue: (r) => r.note },
];

describe("toCSV", () => {
  it("emits a header row and one line per row", () => {
    const csv = toCSV(ROWS.slice(0, 1), COLS, { eol: "\n" });
    expect(csv).toBe("Name,Revenue,Note\nMeridian,4821,ok");
  });

  it("quotes fields containing the delimiter, quotes, or newlines (RFC 4180)", () => {
    const csv = toCSV(ROWS, COLS, { eol: "\n" });
    const lines = csv.split("\n");
    // Comma + embedded quotes → wrapped and quotes doubled.
    expect(lines[2]).toBe('"Vantage, ""V""",2340,');
    // Embedded newline → field is quoted (so the row spans two physical lines).
    expect(csv).toContain('"Multi\nline"');
  });

  it("renders null/undefined as empty fields", () => {
    const csv = toCSV([ROWS[1] as Row], COLS, { includeHeader: false, eol: "\n" });
    expect(csv.endsWith(",")).toBe(true); // trailing empty `note`
  });

  it("supports TSV via a tab delimiter and an optional BOM", () => {
    const tsv = toCSV(ROWS.slice(0, 1), COLS, { delimiter: "\t", eol: "\n", bom: true });
    expect(tsv.startsWith("﻿")).toBe(true);
    expect(tsv).toContain("Name\tRevenue\tNote");
  });

  it("skips display-only columns (isAccessor === false)", () => {
    const withDisplay: ExportColumn<Row>[] = [
      { id: "select", header: "", getValue: () => "", isAccessor: false },
      ...COLS,
    ];
    const csv = toCSV(ROWS.slice(0, 1), withDisplay, { eol: "\n" });
    expect(csv.split("\n")[0]).toBe("Name,Revenue,Note");
  });
});

describe("toJSON", () => {
  it("keys objects by column id and preserves raw value types", () => {
    const json = JSON.parse(toJSON(ROWS.slice(0, 1), COLS));
    expect(json).toEqual([{ name: "Meridian", revenue: 4821, note: "ok" }]);
    expect(typeof json[0].revenue).toBe("number"); // not stringified
  });

  it("pretty-prints when an indent is given", () => {
    const json = toJSON(ROWS.slice(0, 1), COLS, { indent: 2 });
    expect(json).toContain("\n  ");
  });

  it("falls back to header when a column has no id", () => {
    const cols: ExportColumn<Row>[] = [{ header: "Name", getValue: (r) => r.name }];
    expect(JSON.parse(toJSON(ROWS.slice(0, 1), cols))).toEqual([{ Name: "Meridian" }]);
  });
});
