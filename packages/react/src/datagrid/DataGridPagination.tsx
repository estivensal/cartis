// Extracted from DataGrid — the pager row. Purely presentational; the grid
// computes the window/range and passes callbacks. Behavior is unchanged.
import { ChevronLeft, ChevronRight } from "./icons";
import { dedupe, pageButtons } from "./gridInternal";

export interface DataGridPaginationProps {
  page: number;
  pageCount: number;
  totalRows: number;
  from: number;
  to: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onSetPage: (page: number) => void;
  onSetPageSize: (size: number) => void;
}

export function DataGridPagination({
  page,
  pageCount,
  totalRows,
  from,
  to,
  pageSize,
  pageSizeOptions,
  onSetPage,
  onSetPageSize,
}: DataGridPaginationProps) {
  return (
    <div className="ct-pagination">
      <span className="ct-muted ct-pagination__count">
        {from}–{to} of {totalRows}
      </span>
      <div className="ct-pagination__pages">
        <button
          type="button"
          className="ct-pagination__btn"
          onClick={() => onSetPage(page - 1)}
          disabled={page === 0}
          aria-label="Previous page"
        >
          <ChevronLeft />
        </button>
        {pageButtons(pageCount, page).map((i) => (
          <button
            key={i}
            type="button"
            className={"ct-pagination__page" + (page === i ? " ct-pagination__page--active" : "")}
            onClick={() => onSetPage(i)}
            aria-current={page === i ? "page" : undefined}
          >
            {i + 1}
          </button>
        ))}
        <button
          type="button"
          className="ct-pagination__btn"
          onClick={() => onSetPage(page + 1)}
          disabled={page >= pageCount - 1}
          aria-label="Next page"
        >
          <ChevronRight />
        </button>
      </div>
      {pageSizeOptions ? (
        <label className="ct-pagination__perpage">
          Per page
          <select value={pageSize} onChange={(e) => onSetPageSize(Number(e.target.value))}>
            {dedupe([...pageSizeOptions, pageSize]).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <span className="ct-pagination__spacer" />
      )}
    </div>
  );
}
