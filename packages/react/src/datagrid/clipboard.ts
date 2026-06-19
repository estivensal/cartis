import { toCSV, type TableInstance } from "@cartis/core";

export interface CopyOptions {
  /** Copy only selected rows (else the full filtered+sorted model). Default true. */
  onlySelected?: boolean;
  /** Include a header row. Default true. */
  includeHeader?: boolean;
}

/**
 * Copy grid rows to the clipboard as TSV (paste-ready into Excel/Sheets). Uses
 * the visible columns and the same `toCSV` serializer as data export. Falls back
 * to returning the text if the Clipboard API is unavailable.
 */
export async function copyRowsToClipboard<T>(
  table: TableInstance<T>,
  options: CopyOptions = {},
): Promise<string> {
  const { onlySelected = true, includeHeader = true } = options;
  const selectedCount = table.getSelectedCount();
  const rows =
    onlySelected && selectedCount > 0 ? table.getSelectedRowModel() : table.getRowModel();
  const tsv = toCSV(rows, table.getVisibleColumns(), { delimiter: "\t", includeHeader });
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(tsv);
  }
  return tsv;
}
