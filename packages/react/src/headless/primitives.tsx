import type {
  ReactNode,
  TableHTMLAttributes,
  HTMLAttributes,
  ThHTMLAttributes,
  TdHTMLAttributes,
} from "react";
import type { Align, SortDir } from "@cartis/core";

// ─── Headless table primitives ──────────────────────────────────────────────
// These render semantic elements with correct ARIA and data-* hooks, but ship
// NO styles of their own. Compose your own markup, or let the styled DataGrid
// (which imports styles.css) wire these up for you. Every prop is forwarded.

export function Table(props: TableHTMLAttributes<HTMLTableElement>) {
  return <table role="table" {...props} />;
}

export function THead(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead {...props} />;
}

export function TBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody {...props} />;
}

export interface TRProps extends HTMLAttributes<HTMLTableRowElement> {
  selected?: boolean;
}

export function TR({ selected, ...props }: TRProps) {
  return (
    <tr
      {...props}
      aria-selected={selected || undefined}
      data-selected={selected ? "" : undefined}
    />
  );
}

const ariaSort: Record<SortDir | "none", "ascending" | "descending" | "none"> = {
  asc: "ascending",
  desc: "descending",
  none: "none",
};

export interface THProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "align"> {
  align?: Align;
  sortable?: boolean;
  /** Current sort direction for this column, or null/undefined if not sorted. */
  sortDir?: SortDir | null;
  children?: ReactNode;
}

export function TH({ align = "left", sortable, sortDir, children, ...props }: THProps) {
  return (
    <th
      scope="col"
      {...props}
      aria-sort={sortable ? ariaSort[sortDir ?? "none"] : undefined}
      data-align={align}
      data-sortable={sortable ? "" : undefined}
    >
      {children}
    </th>
  );
}

export interface TDProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, "align"> {
  align?: Align;
  /** Hints tabular-nums + right-alignment intent for numeric data. */
  numeric?: boolean;
  children?: ReactNode;
}

export function TD({ align, numeric, children, ...props }: TDProps) {
  const resolved: Align = align ?? (numeric ? "right" : "left");
  return (
    <td
      {...props}
      data-align={resolved}
      data-numeric={numeric ? "" : undefined}
    >
      {children}
    </td>
  );
}
