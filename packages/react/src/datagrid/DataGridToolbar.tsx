// Extracted from DataGrid — the opt-in toolbar (search, group pills + Group
// menu, Filters toggle, Columns menu, Density menu, Export menu, shortcuts).
// Presentational over the table instance; the grid decides which parts show.
import type { ResolvedColumn } from "@cartis/core";
import { Menu } from "./Menu";
import { Search } from "./icons";
import type { Density, ExportFormat } from "./gridInternal";

export interface DataGridToolbarProps<T> {
  searchable: boolean;
  searchId: string;
  query: string;
  onQuery: (q: string) => void;
  searchPlaceholder: string;

  groupBy: string[];
  allColumns: ResolvedColumn<T>[];
  onToggleGroupColumn: (id: string) => void;

  groupable: boolean;
  groupableCols: ResolvedColumn<T>[];

  filterable: boolean;
  filtersShown: boolean;
  onToggleFilters: () => void;
  activeFilters: number;

  columnMenu: boolean;
  isColumnVisible: (id: string) => boolean;
  onToggleColumnVisible: (id: string) => void;

  densityMenu: boolean;
  density: Density;
  densityLabel: string;
  onSetDensity: (d: Density) => void;

  exportable: boolean;
  onExport: (format: ExportFormat) => void;

  showShortcuts: boolean;
  onOpenHelp: () => void;
}

export function DataGridToolbar<T>({
  searchable,
  searchId,
  query,
  onQuery,
  searchPlaceholder,
  groupBy,
  allColumns,
  onToggleGroupColumn,
  groupable,
  groupableCols,
  filterable,
  filtersShown,
  onToggleFilters,
  activeFilters,
  columnMenu,
  isColumnVisible,
  onToggleColumnVisible,
  densityMenu,
  density,
  densityLabel,
  onSetDensity,
  exportable,
  onExport,
  showShortcuts,
  onOpenHelp,
}: DataGridToolbarProps<T>) {
  return (
    <div className="ct-toolbar">
      <div className="ct-toolbar__left">
        {searchable && (
          <div className="ct-search">
            <Search className="ct-search__icon" />
            <input
              id={searchId}
              className="ct-search__input"
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search all columns"
            />
          </div>
        )}
        {groupBy.map((id) => {
          const col = allColumns.find((c) => c.id === id);
          return (
            <span key={id} className="ct-pill">
              {col?.header ?? id}
              <button
                type="button"
                className="ct-pill__x"
                aria-label={`Stop grouping by ${col?.header ?? id}`}
                onClick={() => onToggleGroupColumn(id)}
              >
                ×
              </button>
            </span>
          );
        })}
      </div>

      <div className="ct-toolbar__right">
        {groupable && (
          <Menu label="Group" active={groupBy.length > 0} title="Group rows by column">
            {groupableCols.map((c) => (
              <label key={c.id} className="ct-menu__item">
                <input
                  type="checkbox"
                  checked={groupBy.includes(c.id)}
                  onChange={() => onToggleGroupColumn(c.id)}
                />
                {c.header || c.id}
              </label>
            ))}
          </Menu>
        )}
        {filterable && (
          <button
            type="button"
            className={"ct-tbtn" + (filtersShown ? " ct-tbtn--active" : "")}
            aria-pressed={filtersShown}
            onClick={onToggleFilters}
          >
            <span>Filters</span>
            {activeFilters > 0 && <span className="ct-tbtn__badge">{activeFilters}</span>}
          </button>
        )}
        {columnMenu && (
          <Menu label="Columns" title="Show/hide columns">
            {allColumns.map((c) => (
              <label key={c.id} className="ct-menu__item">
                <input
                  type="checkbox"
                  checked={isColumnVisible(c.id)}
                  onChange={() => onToggleColumnVisible(c.id)}
                />
                {c.header || c.id}
              </label>
            ))}
          </Menu>
        )}
        {densityMenu && (
          <Menu label={densityLabel} title="Row density">
            {(["compact", "normal", "comfortable"] as Density[]).map((d) => (
              <button
                key={d}
                type="button"
                className={
                  "ct-menu__item ct-menu__item--btn" + (density === d ? " ct-menu__item--on" : "")
                }
                onClick={() => onSetDensity(d)}
              >
                {d.charAt(0).toUpperCase() + d.slice(1)}
                {density === d && <span className="ct-menu__check">✓</span>}
              </button>
            ))}
          </Menu>
        )}
        {exportable && (
          <Menu label="Export" align="right" title="Export data">
            <button
              type="button"
              className="ct-menu__item ct-menu__item--btn"
              onClick={() => onExport("csv")}
            >
              CSV
            </button>
            <button
              type="button"
              className="ct-menu__item ct-menu__item--btn"
              onClick={() => onExport("json")}
            >
              JSON
            </button>
          </Menu>
        )}
        {showShortcuts && (
          <button
            type="button"
            className="ct-tbtn ct-tbtn--icon"
            aria-label="Keyboard shortcuts"
            onClick={onOpenHelp}
          >
            ?
          </button>
        )}
      </div>
    </div>
  );
}
