// Shared internals for the DataGrid and its extracted sub-components
// (toolbar / selection bar / pagination). Pure helpers — no component state.
import type { ReactNode } from "react";
import type { ResolvedColumn } from "@cartis/core";
import type { ReactColumnDef } from "../table/useTable";

export type Density = "compact" | "normal" | "comfortable";
export type ExportFormat = "csv" | "json";

export const CHECKBOX_W = 40;
export const DEFAULT_W = 150;

export const AGG_LABELS: Record<string, string> = {
  sum: "Σ SUM",
  avg: "x̄ AVG",
  min: "MIN",
  max: "MAX",
  count: "COUNT",
  uniqueCount: "UNIQUE",
  first: "FIRST",
};

export function renderHeader<T>(col: ResolvedColumn<T>): ReactNode {
  const def = col.def as ReactColumnDef<T>;
  return def.headerCell ? def.headerCell() : col.header;
}

export function renderFooter<T>(col: ResolvedColumn<T>, value: unknown): ReactNode {
  const def = col.def as ReactColumnDef<T>;
  if (def.footer) return def.footer({ value, column: def });
  return value == null ? "" : formatAgg(value);
}

export function aggLabel<T>(col: ResolvedColumn<T>): string {
  const agg = col.aggregate;
  if (typeof agg === "function") return "AGG";
  return agg ? (AGG_LABELS[agg] ?? agg.toUpperCase()) : "";
}

export function formatAgg(value: unknown): string {
  if (typeof value === "number")
    return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
  return String(value ?? "");
}

export function formatFallback(value: unknown): ReactNode {
  if (value == null) return "";
  return String(value);
}

export function download(content: string, filename: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function dedupe(nums: number[]): number[] {
  return [...new Set(nums)].sort((a, b) => a - b);
}

/** Page buttons windowed around the current page for large page counts. */
export function pageButtons(count: number, page: number): number[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  const out = new Set<number>([0, count - 1, page, page - 1, page + 1]);
  return [...out].filter((i) => i >= 0 && i < count).sort((a, b) => a - b);
}

export { dedupe };
