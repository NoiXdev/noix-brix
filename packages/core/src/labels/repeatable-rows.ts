// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    sortableListCancelled,
    sortableListDropped,
    sortableListInstructions,
    sortableListMoved,
    sortableListPickedUp,
    sortableListRemoved,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const repeatableRows = {
    sortableListInstructions,
    sortableListPickedUp,
    sortableListMoved,
    sortableListDropped,
    sortableListCancelled,
    sortableListRemoved,
    repeatableRowsAdd: 'Add a row',
    repeatableRowsCount: '{count} of {max}',
    repeatableRowsAtLeast: ' (at least {min})',
    repeatableRowsRemove: 'Remove row {index}',
    repeatableRowsRemoveNamed: 'Remove row {index}: {label}',
    repeatableRowsAdded: 'Row {index} added',
    repeatableRowsRemoved: 'Row {index} removed',
    repeatableRowsRow: 'Row {index} of {count}',
    repeatableRowsItemAdded: '{item} {index} added',
    repeatableRowsItemRemoved: '{item} {index} removed',
    repeatableRowsItemRow: '{item} {index} of {count}',
    repeatableRowsFieldName: '{column}, row {index}',
    repeatableRowsReorder: 'Reorder row {index}',
    repeatableRowsMoveUp: 'Move row {index} up',
    repeatableRowsMoveDown: 'Move row {index} down',
    repeatableRowsEmpty: 'No rows yet.',
    repeatableRowsViewRows: 'Rows',
    repeatableRowsViewText: 'Text',
    repeatableRowsViewLabel: 'Edit {label} as',
    repeatableRowsTextName: '{label} as text',
    keyValueRowsKey: 'Name',
    keyValueRowsValue: 'Value',
    keyValueRowsLineError: 'Line {line}: a row needs a = between the name and the value.',
} satisfies Partial<UiLabels>;

/** The labels the repeatable rows family reads, with their English defaults. */
export const REPEATABLE_ROWS_LABELS = Object.freeze(repeatableRows);

/** The repeatable rows family's labels. */
export type RepeatableRowsLabels = typeof REPEATABLE_ROWS_LABELS;
