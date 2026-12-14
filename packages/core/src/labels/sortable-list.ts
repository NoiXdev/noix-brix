// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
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
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const sortableList = {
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
    sortableListMoveUp: 'Move {label} up',
    sortableListMoveDown: 'Move {label} down',
} satisfies Partial<UiLabels>;

/** The labels the sortable list family reads, with their English defaults. */
export const SORTABLE_LIST_LABELS = Object.freeze(sortableList);

/** The sortable list family's labels. */
export type SortableListLabels = typeof SORTABLE_LIST_LABELS;
