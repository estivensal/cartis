// ─── Export ─────────────────────────────────────────────────────────────────
// Pure serializers over a row model + columns. Framework-agnostic (return
// strings, never touch the DOM), so the same functions serve a browser download,
// a Node script, or a server response. `ResolvedColumn` from the table is
// structurally a valid `ExportColumn`, so `toCSV(table.getRowModel(),
// table.getColumns())` just works — display-only columns are skipped.

/** Minimal column shape the exporters need. `ResolvedColumn<T>` satisfies it. */
export interface ExportColumn<T> {
  /** Key used in JSON output and as a header fallback. */
  id?: string;
  /** Column label; the CSV header and JSON key default to this when no id. */
  header: string;
  /** Extract the cell value for a row. */
  getValue: (row: T) => unknown;
  /** When explicitly false (a display/checkbox column), the column is omitted. */
  isAccessor?: boolean;
}

export interface CSVOptions {
  /** Field separator. Default ",". Use "\t" for TSV. */
  delimiter?: string;
  /** Emit a header row from column labels. Default true. */
  includeHeader?: boolean;
  /** Line terminator. Default "\r\n" (RFC 4180). */
  eol?: string;
  /** Prepend a UTF-8 BOM so Excel detects encoding. Default false. */
  bom?: boolean;
}

export interface JSONExportOptions {
  /** Pretty-print indent (spaces). Default 0 (compact). */
  indent?: number;
}

/** Columns that actually carry a value (display-only columns are dropped). */
function valueColumns<T>(columns: readonly ExportColumn<T>[]): ExportColumn<T>[] {
  return columns.filter((c) => c.isAccessor !== false);
}

/** Coerce a cell value to its export string form (null/undefined → ""). */
function stringify(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  return String(value);
}

/** Quote a field per RFC 4180 only when it contains a delimiter, quote, or newline. */
function escapeCSV(field: string, delimiter: string): string {
  if (field.includes(delimiter) || field.includes('"') || /[\r\n]/.test(field)) {
    return '"' + field.replace(/"/g, '""') + '"';
  }
  return field;
}

/**
 * Serialize rows to CSV. Pass the table's `getRowModel()` (filtered + sorted)
 * and `getColumns()` to export exactly what the user currently sees.
 */
export function toCSV<T>(
  rows: readonly T[],
  columns: readonly ExportColumn<T>[],
  options: CSVOptions = {},
): string {
  const { delimiter = ",", includeHeader = true, eol = "\r\n", bom = false } = options;
  const cols = valueColumns(columns);
  const lines: string[] = [];

  if (includeHeader) {
    lines.push(cols.map((c) => escapeCSV(c.header, delimiter)).join(delimiter));
  }
  for (const row of rows) {
    lines.push(
      cols.map((c) => escapeCSV(stringify(c.getValue(row)), delimiter)).join(delimiter),
    );
  }
  return (bom ? "\uFEFF" : "") + lines.join(eol);
}

/**
 * Serialize rows to a JSON array of objects keyed by each column's `id`
 * (falling back to `header`). Raw values are preserved (numbers stay numbers);
 * Dates become ISO strings via `JSON.stringify`.
 */
export function toJSON<T>(
  rows: readonly T[],
  columns: readonly ExportColumn<T>[],
  options: JSONExportOptions = {},
): string {
  const cols = valueColumns(columns);
  const out = rows.map((row) => {
    const obj: Record<string, unknown> = {};
    for (const c of cols) obj[c.id ?? c.header] = c.getValue(row);
    return obj;
  });
  return JSON.stringify(out, null, options.indent ?? 0);
}
