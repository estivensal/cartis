import type { ReactNode } from "react";
import type { ColumnFilterKind } from "@cartis/core";

export interface ColumnFilterInputProps {
  kind: ColumnFilterKind;
  value: unknown;
  /** Lazily resolves distinct values for faceted "select" filters. */
  options: () => unknown[];
  onChange: (value: unknown) => void;
}

/**
 * The input(s) for one column's filter, switched on its kind. Writes plain
 * filter values back to the store (`setColumnFilter`); the core does the
 * filtering. Intentionally minimal markup — restyle via the `ct-filter-*` classes.
 */
export function ColumnFilterInput({
  kind,
  value,
  options,
  onChange,
}: ColumnFilterInputProps): ReactNode {
  switch (kind) {
    case "number":
    case "date": {
      const [min, max] = (value as [unknown, unknown] | undefined) ?? [null, null];
      const t = kind === "number" ? "number" : "date";
      const parse = (s: string) => (s === "" ? null : kind === "number" ? Number(s) : s);
      const toInput = (v: unknown) => (v == null ? "" : String(v));
      const set = (lo: unknown, hi: unknown) =>
        onChange(lo == null && hi == null ? null : [lo, hi]);
      return (
        <span className="ct-filter-range">
          <input
            className="ct-filter-input"
            type={t}
            value={toInput(min)}
            placeholder="min"
            onChange={(e) => set(parse(e.target.value), max)}
          />
          <input
            className="ct-filter-input"
            type={t}
            value={toInput(max)}
            placeholder="max"
            onChange={(e) => set(min, parse(e.target.value))}
          />
        </span>
      );
    }
    case "select": {
      const selected = Array.isArray(value) ? (value[0] as unknown) : undefined;
      return (
        <select
          className="ct-filter-input"
          value={selected == null ? "" : String(selected)}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") return onChange(null);
            // Match back to the original value (could be number/boolean).
            const match = options().find((o) => String(o) === raw);
            onChange([match ?? raw]);
          }}
        >
          <option value="">All</option>
          {options().map((o, i) => (
            <option key={i} value={String(o)}>
              {String(o)}
            </option>
          ))}
        </select>
      );
    }
    case "boolean": {
      const v = value === true ? "true" : value === false ? "false" : "";
      return (
        <select
          className="ct-filter-input"
          value={v}
          onChange={(e) => onChange(e.target.value === "" ? null : e.target.value === "true")}
        >
          <option value="">All</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      );
    }
    case "text":
    default:
      return (
        <input
          className="ct-filter-input"
          type="search"
          value={(value as string) ?? ""}
          placeholder="filter…"
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}
