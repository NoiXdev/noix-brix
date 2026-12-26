// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    sortableListHintDrop,
    sortableListKeySpace,
    sortableListRemoved,
    sortableTreeHintInto,
    treeNavCancelledIn,
    treeNavCancelledTop,
    treeNavDroppedIn,
    treeNavDroppedTop,
    treeNavHintCancel,
    treeNavHintOut,
    treeNavHintPlace,
    treeNavMove,
    treeNavMovedIn,
    treeNavMovedTop,
    treeNavPickedUpIn,
    treeNavPickedUpTop,
    treeNavRefused,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording. The carry's
// sentences are the tree navigation's, shared through `common.ts` rather than restated.
const sortableTree = {
    sortableTree: 'Actions for {label}',
    sortableTreeMoving: 'Moving {label}…',
    sortableTreeHintInto,
    sortableTreeEmpty: 'Nothing here yet.',
    treeNavMove,
    treeNavPickedUpIn,
    treeNavPickedUpTop,
    treeNavMovedIn,
    treeNavMovedTop,
    treeNavDroppedIn,
    treeNavDroppedTop,
    treeNavCancelledIn,
    treeNavCancelledTop,
    treeNavRefused,
    treeNavHintPlace,
    treeNavHintOut,
    treeNavHintCancel,
    sortableListHintDrop,
    sortableListKeySpace,
    sortableListRemoved,
} satisfies Partial<UiLabels>;

/** The labels the sortable tree family reads, with their English defaults. */
export const SORTABLE_TREE_LABELS = Object.freeze(sortableTree);

/** The sortable tree family's labels. */
export type SortableTreeLabels = typeof SORTABLE_TREE_LABELS;
