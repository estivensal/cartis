// Extracted from DataGrid — the bar shown when rows are selected.
// Presentational; the grid owns selection state and passes callbacks.
export interface DataGridSelectionBarProps {
  selectedCount: number;
  totalRows: number;
  exportable: boolean;
  onExportSelected: () => void;
  onClear: () => void;
}

export function DataGridSelectionBar({
  selectedCount,
  totalRows,
  exportable,
  onExportSelected,
  onClear,
}: DataGridSelectionBarProps) {
  return (
    <div className="ct-selbar">
      <span>
        <strong>{selectedCount}</strong> of {totalRows} rows selected
      </span>
      <div className="ct-selbar__actions">
        {exportable && (
          <button type="button" className="ct-link" onClick={onExportSelected}>
            Export selected
          </button>
        )}
        <button type="button" className="ct-link" onClick={onClear}>
          Clear
        </button>
      </div>
    </div>
  );
}
