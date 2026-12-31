export { defaultVisibleKeys } from '@noix-dev/brix-core';
export { default as DataTable } from './DataTable.vue';
export type { DataTableProps } from './props';
/**
 * The parts `DataTable` is built from, published so a table of another shape — two grouping
 * levels, a group with no rows — can be assembled from `Table` and these without copying the
 * modules and leaving the package. `DataTable` composes exactly these and keeps nothing private
 * beneath them (ADR 0022). Each one's docblock says what it needs from the table around it;
 * none of them reads anything `DataTable` provides.
 */
export { default as SortableHead } from './SortableHead.vue';
export type { SortableHeadProps } from './props';
export { default as ExpandCaret } from './ExpandCaret.vue';
export type { ExpandCaretProps } from './props';
export { default as ColumnMenu } from './ColumnMenu.vue';
export type { ColumnMenuProps } from './props';
export { default as TableLoadingRow } from './TableLoadingRow.vue';
export type { TableLoadingRowProps } from './props';
export { default as TableProgressRow } from './TableProgressRow.vue';
export type { TableProgressRowProps } from './props';
export { nextSort, isRowActivationTarget, opensRowMenu, orderedColumns } from '@noix-dev/brix-core';
export { isRowActivatable } from '@noix-dev/brix-core';
export type { RowActivatable } from '@noix-dev/brix-core';
export {
    PINNED_CELL,
    PINNED_CELL_START,
    PINNED_CELL_WASH,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
} from './pinned';
export { headSelection, withPageSelected, withRowSelected } from '@noix-dev/brix-core';
export type {
    DataTableColumn,
    DataTableSortChoice,
    SelectionKey,
    SortCycle,
    TableSort,
} from '@noix-dev/brix-core';
