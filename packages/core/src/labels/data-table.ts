// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    descriptionEmpty,
    moveTo,
    noMatches,
    reset,
    search,
    searchIn,
    sortableListCancelled,
    sortableListDropped,
    sortableListFixed,
    sortableListHandle,
    sortableListHintCancel,
    sortableListHintDrop,
    sortableListHintMove,
    sortableListInstructions,
    sortableListKeySpace,
    sortableListMoved,
    sortableListPickedUp,
    sortableListRemoved,
    tableActions,
    tableLoading,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const dataTable = {
    tableLoading,
    tableActions,
    descriptionEmpty,
    search,
    searchIn,
    noMatches,
    reset,
    sortableListHandle,
    sortableListInstructions,
    sortableListFixed,
    sortableListPickedUp,
    sortableListMoved,
    sortableListDropped,
    sortableListCancelled,
    sortableListRemoved,
    sortableListHintMove,
    sortableListHintDrop,
    sortableListHintCancel,
    sortableListKeySpace,
    // A documented word: the caller's own row or selection action says it; the table draws none.
    moveTo,
    tableEmpty: 'No entries',
    tableExpandRow: 'Expand',
    tableCollapseRow: 'Collapse',
    tableExpandRowNamed: 'Expand {row}',
    tableCollapseRowNamed: 'Collapse {row}',
    tableExpandGroup: 'Expand group',
    tableCollapseGroup: 'Collapse group',
    tableExpandGroupNamed: 'Expand group {group}',
    tableCollapseGroupNamed: 'Collapse group {group}',
    tableSelectRow: 'Select row',
    tableSelectRowNamed: 'Select {row}',
    tableRowActionsNamed: 'Actions for {row}',
    tableSelectAllRows: 'Select all rows on this page',
    tableColumns: 'Columns',
    tableColumnsShowAll: 'Show all',
    tableColumnsKeepOne: 'At least one column must stay visible',
    tableColumnHiddenByDefault: 'Hidden by default',
    tableColumnOff: 'off',
    tableColumnsResetOrder: 'Reset order',
    tableSortBy: 'Sort by',
    tableSortClear: 'Clear sort',
    tableSortAscending: 'A–Z',
    tableSortDescending: 'Z–A',
    tableSortNamed: 'Sort by: {column}, {direction}',
    tableSelectedCount: 'Selected: {count} of {total}',
    tableClearSelection: 'Clear selection',
    tableBackToTop: 'Back to top',
    dataTableDragCount: 'Items: {count}',
} satisfies Partial<UiLabels>;

/** The labels the data table family reads, with their English defaults. */
export const DATA_TABLE_LABELS = Object.freeze(dataTable);

/** The data table family's labels. */
export type DataTableLabels = typeof DATA_TABLE_LABELS;
