// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    moreActions,
    sortableListHintDrop,
    sortableListRemoved,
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

// Declared first, so its values are typed `string` rather than their literal wording.
const treeNav = {
    moreActions,
    treeNavSum: 'In this folder and its sub-folders: {count}',
    treeNavSectionSum: 'In this section: {count}',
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
    treeNavHintInto: 'into the folder above',
    treeNavHintOut,
    treeNavHintCancel,
    treeNavLoading: 'Loading {name}…',
    treeNavLoaded: 'Sub-folders of {name}: {count}',
    treeNavEmpty: '{name} has no sub-folders',
    treeNavLoadFailed: '{name} could not be loaded',
    treeNavLoadFailedReason: '{name}: {reason}',
    treeNavLoadError: 'Could not be loaded',
    treeNavRetry: 'Try again',
    treeNavExpand: 'Expand {name}',
    treeNavCollapse: 'Collapse {name}',
    sortableListHintDrop,
    sortableListRemoved,
} satisfies Partial<UiLabels>;

/** The labels the tree navigation family reads, with their English defaults. */
export const TREE_NAV_LABELS = Object.freeze(treeNav);

/** The tree navigation family's labels. */
export type TreeNavLabels = typeof TREE_NAV_LABELS;
