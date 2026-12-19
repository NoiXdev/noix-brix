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
    sortableListPickedUpIn: '{label} picked up, {list}, position {position} of {count}.',
    sortableListMovedIn: '{list}, position {position} of {count}.',
    sortableListDroppedIn: '{label} dropped in {list}, position {position} of {count}.',
    sortableListCancelledIn:
        'Cancelled. {label} is back in {list}, position {position} of {count}.',
    sortableListRefused: '{label} was not moved: {reason}',
    sortableListRefusedLine: '{label} cannot go here: {reason}',
    sortableListEmpty: 'Nothing here yet.',
    sortableListHintList: 'other list',
    sortableListGroupInstructions: 'Left and right arrows move to another list.',
} satisfies Partial<UiLabels>;

/** The labels the sortable list family reads, with their English defaults. */
export const SORTABLE_LIST_LABELS = Object.freeze(sortableList);

/** The sortable list family's labels. */
export type SortableListLabels = typeof SORTABLE_LIST_LABELS;
