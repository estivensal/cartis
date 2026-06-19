// @cartis/react/virtual — headless fixed-height row virtualization.
// No markup, no CSS; windows any large array (typically `table.getRowModel()`).

export { useVirtualRows } from "./useVirtualRows";
export type {
  UseVirtualRowsOptions,
  VirtualItem,
  VirtualRows,
} from "./useVirtualRows";

export { useColumnVirtualizer } from "./useColumnVirtualizer";
export type {
  UseColumnVirtualizerOptions,
  VirtualColumn,
  VirtualColumns,
} from "./useColumnVirtualizer";
