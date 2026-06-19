import { Fragment, useId, useState, type CSSProperties, type ReactNode } from "react";
import { useEffect, useRef } from "react";
import {
  buildTreeModel,
  toCSV,
  toJSON,
  type ResolvedColumn,
  type RowId,
  type TableInstance,
} from "@cartis/core";
import { useTable, useRowData, type ReactColumnDef, type CellContext } from "../table/useTable";
import { FlashValue } from "./FlashValue";
import { useColumnResize } from "./useColumnResize";
import { useColumnReorder } from "./useColumnReorder";
import { ColumnFilterInput } from "./ColumnFilter";
import { EditableCell } from "./EditableCell";
import { copyRowsToClipboard } from "./clipboard";
import { useGridNavigation } from "./useGridNavigation";
import { ShortcutsModal, type Shortcut } from "./ShortcutsModal";
import { Table, THead, TBody } from "../headless/primitives";
import { ChevronUp, ChevronDown, ChevronsUpDown } from "./icons";
import { DataGridToolbar } from "./DataGridToolbar";
import { DataGridSelectionBar } from "./DataGridSelectionBar";
import { DataGridPagination } from "./DataGridPagination";
import {
  CHECKBOX_W,
  DEFAULT_W,
  type Density,
  type ExportFormat,
  renderHeader,
  renderFooter,
  aggLabel,
  formatAgg,
  formatFallback,
  download,
} from "./gridInternal";

export type { Density, ExportFormat };

export interface CellEditContext<T> {
  row: T;
  rowId: RowId;
  column: ReactColumnDef<T>;
  value: unknown;
}

export interface DataGridProps<T> {
  data: T[];
  columns: ReactColumnDef<T>[];
  pageSize?: number;
  getRowId?: (row: T) => RowId;
  /** Leading checkbox column + row selection (shows a selection bar when active). */
  selectable?: boolean;
  /** Global search box in the toolbar. Opt-in (default false). */
  searchable?: boolean;
  /** Per-column filtering: a "Filters" toggle + the filter row. */
  filterable?: boolean;
  /** Open the filter row initially. Default false. */
  filtersOpen?: boolean;
  /** Drag-resize columns. */
  resizable?: boolean;
  /** Drag column headers to reorder. */
  reorderable?: boolean;
  /** Initial row density. */
  density?: Density;
  /** Show a Density menu in the toolbar. */
  densityMenu?: boolean;
  /** Footer row of column aggregates (with aggregate-type labels). */
  showFooter?: boolean;
  /** "Columns" menu to toggle visibility. */
  columnMenu?: boolean;
  /** "Group" menu (pick columns to group by) + group pills. */
  groupable?: boolean;
  /** Initial grouping column ids. */
  groupBy?: string[];
  /** "Export" menu (CSV / JSON) over the current view + selection. */
  exportable?: boolean;
  /** "?" keyboard-shortcuts help button + modal. */
  shortcuts?: boolean | Shortcut[];
  /** Copy selected (or all) rows as TSV on Ctrl/Cmd+C. */
  copyable?: boolean;
  /** High-frequency mode: each row subscribes to its own id, so a "silent"
   *  transaction (price tick) re-renders only the changed rows. */
  live?: boolean;
  /** Flash cells green/red when their value changes (pairs with `live`). */
  flashOnChange?: boolean;
  /** Keyboard cell navigation (arrows / Home / End / PageUp-Down) + ARIA grid roles. */
  keyboardNav?: boolean;
  /** Rectangular cell-range selection (click-drag, shift+arrows) + Ctrl/Cmd-C copy. */
  rangeSelect?: boolean;
  /** Per-page selector options. When set, shows a "Per page" dropdown. */
  pageSizeOptions?: number[];
  onCellEdit?: (ctx: CellEditContext<T>) => void;
  onRowClick?: (row: T) => void;
  /** Render an expandable detail panel under a row (e.g. a chart). Adds an expander column. */
  renderRowDetail?: (row: T) => ReactNode;
  /** Hierarchical (tree) data: return a row's children. Renders indented, expandable rows. */
  getSubRows?: (row: T) => T[] | undefined;
  /** Right-click context menu items for a row. */
  rowContextMenu?: (row: T) => { label: string; onSelect: () => void; danger?: boolean }[];
  /** Enable drag-to-reorder rows; called with the moved row id and target index. */
  onRowReorder?: (movedId: RowId, toIndex: number) => void;
  /** Receive the underlying table instance (e.g. to stream `enqueue` updates). */
  onTableReady?: (table: TableInstance<T>) => void;
  searchPlaceholder?: string;
  emptyMessage?: ReactNode;
  className?: string;
}

interface TreeControl {
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * Batteries-included styled grid. A unified toolbar (search, Group, Filters,
 * Columns, Density, Export, shortcuts) over the headless engine: per-column
 * filtering, multi-sort, selection, pinning, resize, reorder, grouping +
 * aggregates, inline editing, conditional formatting, and pagination. Every
 * feature is opt-in via props and composable from the headless pieces.
 *
 * Requires `import "@cartis/react/styles.css"` once in your app.
 */
export function DataGrid<T>({
  data,
  columns,
  pageSize = 10,
  getRowId,
  selectable = false,
  searchable = false,
  filterable = false,
  filtersOpen = false,
  resizable = false,
  reorderable = false,
  density: densityProp = "normal",
  densityMenu = false,
  showFooter = false,
  columnMenu = false,
  groupable = false,
  groupBy,
  exportable = false,
  shortcuts = false,
  copyable = false,
  pageSizeOptions,
  live = false,
  flashOnChange = false,
  keyboardNav = false,
  rangeSelect = false,
  onCellEdit,
  onRowClick,
  renderRowDetail,
  getSubRows,
  rowContextMenu,
  onRowReorder,
  onTableReady,
  searchPlaceholder = "Search all columns…",
  emptyMessage = "No matching rows",
  className,
}: DataGridProps<T>) {
  const table = useTable<T>({
    data,
    columns,
    pageSize,
    getRowId,
    initialState: groupBy ? { groupBy } : undefined,
  });
  const searchId = useId();
  const resize = useColumnResize(table);
  const reorder = useColumnReorder(table);
  const [density, setDensity] = useState<Density>(densityProp);
  const [filtersShown, setFiltersShown] = useState(filtersOpen);
  const [helpOpen, setHelpOpen] = useState(false);
  const [openDetail, setOpenDetail] = useState<Set<string>>(() => new Set());
  const [treeExpanded, setTreeExpanded] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; row: T } | null>(null);
  const dragRow = useRef<RowId | null>(null);
  const treeMode = !!getSubRows;
  const toggleTree = (id: RowId) =>
    setTreeExpanded((prev) => ({ ...prev, [String(id)]: !(prev[String(id)] ?? false) }));

  const hasDetail = !!renderRowDetail;
  const leading = (hasDetail ? 1 : 0) + (selectable ? 1 : 0);
  const toggleDetail = (id: RowId) =>
    setOpenDetail((prev) => {
      const next = new Set(prev);
      const k = String(id);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  useEffect(() => {
    onTableReady?.(table);
    // Expose once on mount; the instance is stable for the grid's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table]);

  const state = table.getState();
  const visible = table.getVisibleColumns();
  const allColumns = table.getColumns();
  const gridRows = table.getGridRows();
  const totalRows = table.getTotalRows();
  const pageCount = table.getPageCount();
  const page = state.page;
  const sort = state.sort;
  const selectedCount = table.getSelectedCount();
  const activeFilters = state.columnFilters.length;
  const hasFooter = showFooter && visible.some((c) => c.aggregate != null);
  const footer = hasFooter ? table.getFooterAggregates() : null;
  // Header (toolbar) is opt-in: it renders only when a toolbar feature is on.
  const showToolbar =
    searchable || filterable || columnMenu || groupable || exportable || densityMenu || !!shortcuts;
  const groupableCols = allColumns.filter((c) => c.isAccessor);

  // Keyboard nav + range selection over the rendered leaf rows.
  const navEnabled = keyboardNav || rangeSelect;
  const leafRows = gridRows.filter((r) => r.kind === "leaf").map((r) => (r as { row: T }).row);
  const nav = useGridNavigation({
    rowCount: leafRows.length,
    colCount: visible.length,
    range: rangeSelect,
    onCopyRange: ({ r1, c1, r2, c2 }) => {
      const lines: string[] = [];
      for (let r = r1; r <= r2; r++) {
        const row = leafRows[r];
        if (!row) continue;
        lines.push(
          visible
            .slice(c1, c2 + 1)
            .map((col) => String(col.getValue(row) ?? ""))
            .join("\t")
        );
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        void navigator.clipboard.writeText(lines.join("\n"));
      }
    },
  });

  const colSpan = visible.length + leading;
  const from = totalRows === 0 ? 0 : page * state.pageSize + 1;
  const to = Math.min((page + 1) * state.pageSize, totalRows);
  const showPager = totalRows > 0 && (pageCount > 1 || !!pageSizeOptions);

  // ── Sticky pinning offsets ──
  const widthOf = (c: ResolvedColumn<T>) => table.getColumnWidth(c.id) ?? c.width ?? DEFAULT_W;
  const stickyStyle = (c: ResolvedColumn<T>, raised: boolean): CSSProperties | undefined => {
    const pin = table.getColumnPin(c.id);
    if (!pin) return undefined;
    const sameSide = visible.filter((v) => table.getColumnPin(v.id) === pin);
    const idx = sameSide.indexOf(c);
    let offset = pin === "left" && selectable ? CHECKBOX_W : 0;
    if (pin === "left") for (let i = 0; i < idx; i++) offset += widthOf(sameSide[i]!);
    else for (let i = sameSide.length - 1; i > idx; i--) offset += widthOf(sameSide[i]!);
    return { position: "sticky", [pin]: offset, zIndex: raised ? 3 : 2 } as CSSProperties;
  };
  const pinClass = (c: ResolvedColumn<T>) => {
    const pin = table.getColumnPin(c.id);
    return pin ? ` ct-cell--pin-${pin}` : "";
  };

  // ── Export ──
  const exportRows = (format: ExportFormat, onlySelected: boolean) => {
    const rows = onlySelected ? table.getSelectedRowModel() : table.getRowModel();
    const cols = table.getVisibleColumns();
    const isCsv = format === "csv";
    const content = isCsv ? toCSV(rows, cols) : toJSON(rows, cols, { indent: 2 });
    download(content, `grid.${format}`, isCsv ? "text/csv" : "application/json");
  };

  const onCopy = (e: React.KeyboardEvent) => {
    if (copyable && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
      void copyRowsToClipboard(table);
    }
  };

  // ── Cell / row renderers ──
  function renderCell(
    col: ResolvedColumn<T>,
    row: T,
    id: RowId,
    rowIndex: number,
    colIndex: number,
    tree?: TreeControl | null
  ): ReactNode {
    const def = col.def as ReactColumnDef<T>;
    const value = col.getValue(row);
    const ctx: CellContext<T> = { value, row, column: def };
    const style = { ...def.cellStyle?.(ctx), ...stickyStyle(col, false) };
    const navProps = navEnabled ? nav.cellProps(rowIndex, colIndex) : null;
    const cls =
      "ct-td" +
      pinClass(col) +
      (def.cellClassName ? " " + (def.cellClassName(ctx) ?? "") : "") +
      (navEnabled && nav.isActive(rowIndex, colIndex) ? " ct-cell--active" : "") +
      (navEnabled && nav.inRange(rowIndex, colIndex) ? " ct-cell--range" : "");
    const inner =
      col.editable && onCellEdit ? (
        <EditableCell
          ctx={ctx}
          onCommit={(v) => onCellEdit({ row, rowId: id, column: def, value: v })}
        />
      ) : def.cell ? (
        def.cell(ctx)
      ) : (
        formatFallback(value)
      );
    const content = tree ? (
      <span className="ct-tree-cell" style={{ paddingLeft: `${tree.depth * 1.1}rem` }}>
        {tree.hasChildren ? (
          <button
            type="button"
            className="ct-tree-toggle"
            aria-label={tree.expanded ? "Collapse" : "Expand"}
            onClick={(e) => {
              e.stopPropagation();
              tree.onToggle();
            }}
          >
            {tree.expanded ? "▾" : "▸"}
          </button>
        ) : (
          <span className="ct-tree-spacer" />
        )}
        {inner}
      </span>
    ) : (
      inner
    );
    return (
      <td
        key={col.id}
        className={cls}
        data-col={col.id}
        data-align={col.align}
        style={style}
        {...navProps}
      >
        {flashOnChange ? <FlashValue value={value}>{content}</FlashValue> : content}
      </td>
    );
  }

  // In live mode, each row subscribes to its own id so a silent tick repaints
  // only the changed rows (not the whole grid).
  function LiveRow({ id, rowIndex }: { id: RowId; rowIndex: number }): ReactNode {
    const row = useRowData(table, id);
    return row ? renderRow(row, rowIndex) : null;
  }

  function renderRow(row: T, rowIndex: number, tree?: TreeControl): ReactNode {
    const id = table.getRowId(row);
    const selected = table.isRowSelected(id);
    const detailOpen = hasDetail && openDetail.has(String(id));
    return (
      <Fragment key={String(id)}>
        <tr
          className={"ct-tr" + (selected ? " ct-tr--selected" : "")}
          onClick={onRowClick ? () => onRowClick(row) : undefined}
          style={onRowClick ? { cursor: "pointer" } : undefined}
          draggable={!!onRowReorder}
          onDragStart={onRowReorder ? () => (dragRow.current = id) : undefined}
          onDragOver={onRowReorder ? (e) => e.preventDefault() : undefined}
          onDrop={
            onRowReorder
              ? (e) => {
                  e.preventDefault();
                  const from = dragRow.current;
                  if (from != null && from !== id) {
                    onRowReorder(
                      from,
                      table.getRowModel().findIndex((r) => table.getRowId(r) === id)
                    );
                  }
                  dragRow.current = null;
                }
              : undefined
          }
          onContextMenu={
            rowContextMenu
              ? (e) => {
                  e.preventDefault();
                  setMenu({ x: e.clientX, y: e.clientY, row });
                }
              : undefined
          }
        >
          {hasDetail && (
            <td className="ct-td ct-td--expander">
              <button
                type="button"
                className="ct-expander"
                aria-label={detailOpen ? "Collapse row" : "Expand row"}
                aria-expanded={detailOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleDetail(id);
                }}
              >
                {detailOpen ? "▾" : "▸"}
              </button>
            </td>
          )}
          {selectable && (
            <td
              className="ct-td ct-td--checkbox ct-cell--pin-left"
              style={{ position: "sticky", left: 0, zIndex: 2 }}
            >
              <input
                type="checkbox"
                className="ct-checkbox"
                checked={selected}
                onChange={() => table.toggleRow(id)}
                onClick={(e) => e.stopPropagation()}
                aria-label="Select row"
              />
            </td>
          )}
          {visible.map((col, colIndex) =>
            renderCell(col, row, id, rowIndex, colIndex, colIndex === 0 ? tree : null)
          )}
        </tr>
        {detailOpen && (
          <tr className="ct-detail-row">
            <td className="ct-detail-cell" colSpan={visible.length + leading}>
              {renderRowDetail!(row)}
            </td>
          </tr>
        )}
      </Fragment>
    );
  }

  function groupAggregates(aggregates: Record<string, unknown>): ReactNode {
    const parts = visible
      .filter((c) => c.aggregate != null && aggregates[c.id] != null)
      .map((c) => `${aggLabel(c)} ${formatAgg(aggregates[c.id])}`);
    return parts.length ? <span className="ct-group-aggs">{parts.join("   ")}</span> : null;
  }

  const densityLabel = density.charAt(0).toUpperCase() + density.slice(1);

  return (
    <div
      className={["ct-datagrid", `ct-datagrid--${density}`, className].filter(Boolean).join(" ")}
      tabIndex={copyable ? 0 : undefined}
      onKeyDown={copyable ? onCopy : undefined}
    >
      {/* ── Toolbar (opt-in: only renders when a feature is enabled) ── */}
      {showToolbar && (
        <DataGridToolbar
          searchable={searchable}
          searchId={searchId}
          query={state.query}
          onQuery={(q) => table.setQuery(q)}
          searchPlaceholder={searchPlaceholder}
          groupBy={state.groupBy}
          allColumns={allColumns}
          onToggleGroupColumn={(id) => table.toggleGroupColumn(id)}
          groupable={groupable}
          groupableCols={groupableCols}
          filterable={filterable}
          filtersShown={filtersShown}
          onToggleFilters={() => setFiltersShown((s) => !s)}
          activeFilters={activeFilters}
          columnMenu={columnMenu}
          isColumnVisible={(id) => table.isColumnVisible(id)}
          onToggleColumnVisible={(id) => table.toggleColumnVisible(id)}
          densityMenu={densityMenu}
          density={density}
          densityLabel={densityLabel}
          onSetDensity={setDensity}
          exportable={exportable}
          onExport={(format) => exportRows(format, false)}
          showShortcuts={!!shortcuts}
          onOpenHelp={() => setHelpOpen(true)}
        />
      )}

      {/* ── Selection bar ── */}
      {selectable && selectedCount > 0 && (
        <DataGridSelectionBar
          selectedCount={selectedCount}
          totalRows={totalRows}
          exportable={exportable}
          onExportSelected={() => exportRows("csv", true)}
          onClear={() => table.clearSelection()}
        />
      )}

      <div className="ct-table__scroll" {...(navEnabled ? nav.containerProps : {})}>
        <Table className="ct-table">
          <THead className="ct-thead">
            <tr>
              {hasDetail && (
                <th className="ct-th ct-th--expander" scope="col" aria-label="Expand" />
              )}
              {selectable && (
                <th
                  className="ct-th ct-th--checkbox ct-cell--pin-left"
                  scope="col"
                  style={{ position: "sticky", left: 0, zIndex: 3 }}
                >
                  <input
                    type="checkbox"
                    className="ct-checkbox"
                    checked={table.isAllOnPageSelected()}
                    onChange={() => table.toggleAllOnPage()}
                    aria-label="Select all rows on this page"
                  />
                </th>
              )}
              {visible.map((col) => {
                const active = sort?.id === col.id ? sort.dir : null;
                const w = table.getColumnWidth(col.id) ?? col.width;
                const canReorder = reorderable && !table.getColumnPin(col.id);
                const dragProps = canReorder ? reorder.props(col) : null;
                const isOver = reorder.overId === col.id;
                return (
                  <th
                    key={col.id}
                    scope="col"
                    className={
                      "ct-th" +
                      pinClass(col) +
                      (col.sortable ? " ct-th--sortable" : "") +
                      (canReorder ? " ct-th--draggable" : "") +
                      (isOver ? " ct-th--drop" : "")
                    }
                    style={{ ...(w ? { width: w, minWidth: w } : null), ...stickyStyle(col, true) }}
                    data-col={col.id}
                    data-align={col.align}
                    aria-sort={
                      active === "asc" ? "ascending" : active === "desc" ? "descending" : undefined
                    }
                    {...dragProps}
                  >
                    <span
                      className="ct-th__label"
                      onClick={
                        col.sortable ? (e) => table.toggleSort(col.id, e.shiftKey) : undefined
                      }
                    >
                      <span>{renderHeader(col)}</span>
                      {col.sortable && (
                        <span className="ct-th__sort" aria-hidden>
                          {active === "asc" ? (
                            <ChevronUp className="ct-th__sort--active" />
                          ) : active === "desc" ? (
                            <ChevronDown className="ct-th__sort--active" />
                          ) : (
                            <ChevronsUpDown />
                          )}
                        </span>
                      )}
                    </span>
                    {resizable && <span className="ct-resize-handle" {...resize(col)} />}
                  </th>
                );
              })}
            </tr>
            {filterable && filtersShown && (
              <tr className="ct-filter-row">
                {hasDetail && <th className="ct-th--expander" />}
                {selectable && <th className="ct-th--checkbox" />}
                {visible.map((col) => {
                  const fv = table.getColumnFilter(col.id);
                  return (
                    <th
                      key={col.id}
                      className={"ct-filter-cell" + pinClass(col)}
                      style={stickyStyle(col, true)}
                    >
                      {col.filter != null && (
                        <div className="ct-filter-wrap">
                          <ColumnFilterInput
                            kind={typeof col.filter === "function" ? "text" : col.filter}
                            value={fv}
                            options={() => table.getFacetValues(col.id)}
                            onChange={(v) => table.setColumnFilter(col.id, v)}
                          />
                          {fv != null && fv !== "" && (
                            <button
                              type="button"
                              className="ct-filter-clear"
                              aria-label="Clear filter"
                              onClick={() => table.setColumnFilter(col.id, null)}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            )}
          </THead>

          <TBody className="ct-tbody">
            {treeMode ? (
              buildTreeModel(table.getPageRows(), getSubRows!, table.getRowId, treeExpanded).map(
                (tr, idx) =>
                  renderRow(tr.row, idx, {
                    depth: tr.depth,
                    hasChildren: tr.hasChildren,
                    expanded: tr.expanded,
                    onToggle: () => toggleTree(tr.id),
                  })
              )
            ) : gridRows.length === 0 ? (
              <tr>
                <td className="ct-empty" colSpan={colSpan}>
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              (() => {
                let leaf = -1;
                return gridRows.map((r, i) =>
                  r.kind === "leaf" ? (
                    ((rowIndex) =>
                      live ? (
                        <LiveRow
                          key={String(table.getRowId(r.row))}
                          id={table.getRowId(r.row)}
                          rowIndex={rowIndex}
                        />
                      ) : (
                        renderRow(r.row, rowIndex)
                      ))(++leaf)
                  ) : (
                    <tr key={"g" + i} className="ct-group-row">
                      <td className="ct-group-cell" colSpan={colSpan}>
                        <button
                          type="button"
                          className="ct-group-toggle"
                          style={{ paddingLeft: `${0.5 + r.depth * 1.25}rem` }}
                          onClick={() => table.toggleExpanded(r.key)}
                        >
                          <span className="ct-group-chevron">{r.expanded ? "▾" : "▸"}</span>
                          <strong>{String(r.value)}</strong>
                          <span className="ct-muted">({r.count})</span>
                          {groupAggregates(r.aggregates)}
                        </button>
                      </td>
                    </tr>
                  )
                );
              })()
            )}
          </TBody>

          {hasFooter && (
            <tfoot className="ct-tfoot">
              <tr>
                {hasDetail && <td className="ct-td--expander" />}
                {selectable && (
                  <td
                    className="ct-td--checkbox ct-cell--pin-left"
                    style={{ position: "sticky", left: 0, zIndex: 3 }}
                  />
                )}
                {visible.map((col) => (
                  <td
                    key={col.id}
                    className={"ct-td ct-tfoot__cell" + pinClass(col)}
                    data-align={col.align}
                    style={stickyStyle(col, true)}
                  >
                    {col.aggregate != null && footer![col.id] != null && (
                      <>
                        <span className="ct-tfoot__label">{aggLabel(col)}</span>
                        <span className="ct-tfoot__value">
                          {renderFooter(col, footer![col.id])}
                        </span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </Table>
      </div>

      {/* ── Pagination ── */}
      {showPager && (
        <DataGridPagination
          page={page}
          pageCount={pageCount}
          totalRows={totalRows}
          from={from}
          to={to}
          pageSize={state.pageSize}
          pageSizeOptions={pageSizeOptions}
          onSetPage={(p) => table.setPage(p)}
          onSetPageSize={(n) => table.setPageSize(n)}
        />
      )}

      {shortcuts && helpOpen && (
        <ShortcutsModal
          onClose={() => setHelpOpen(false)}
          shortcuts={Array.isArray(shortcuts) ? shortcuts : undefined}
        />
      )}

      {menu && rowContextMenu && (
        <>
          <div
            className="ct-ctx__backdrop"
            onClick={() => setMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu(null);
            }}
          />
          <div className="ct-ctx" role="menu" style={{ left: menu.x, top: menu.y }}>
            {rowContextMenu(menu.row).map((item, i) => (
              <button
                key={i}
                type="button"
                className={"ct-ctx__item" + (item.danger ? " ct-ctx__item--danger" : "")}
                onClick={() => {
                  item.onSelect();
                  setMenu(null);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
