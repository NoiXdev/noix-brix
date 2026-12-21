// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { moreActions, sortableListHintDrop, sortableListRemoved } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const treeNav = {
    moreActions,
    treeNavSum: 'In this folder and its sub-folders: {count}',
    treeNavSectionSum: 'In this section: {count}',
    treeNavMove: 'Move',
    treeNavPickedUpIn: '{label} picked up, in {folder}, {position} of {count}.',
    treeNavPickedUpTop: '{label} picked up, at the top, {position} of {count}.',
    treeNavMovedIn: 'In {folder}, {position} of {count}.',
    treeNavMovedTop: 'At the top, {position} of {count}.',
    treeNavDroppedIn: '{label} dropped in {folder}, {position} of {count}.',
    treeNavDroppedTop: '{label} dropped at the top, {position} of {count}.',
    treeNavCancelledIn: 'Cancelled. {label} is back in {folder}, {position} of {count}.',
    treeNavCancelledTop: 'Cancelled. {label} is back at the top, {position} of {count}.',
    treeNavRefused: '{label} was not moved: {reason}',
    treeNavHintPlace: 'place',
    treeNavHintInto: 'into the folder above',
    treeNavHintOut: 'out',
    treeNavHintCancel: 'put back',
    treeNavLoading: 'Loading {name}…',
    treeNavLoaded: 'Sub-folders of {name}: {count}',
    treeNavEmpty: '{name} has no sub-folders',
    treeNavLoadFailed: '{name} could not be loaded',
    treeNavLoadFailedReason: '{name}: {reason}',
    treeNavLoadError: 'Could not be loaded',
    treeNavRetry: 'Try again',
    sortableListHintDrop,
    sortableListRemoved,
} satisfies Partial<UiLabels>;

/** The labels the tree navigation family reads, with their English defaults. */
export const TREE_NAV_LABELS = Object.freeze(treeNav);

/** The tree navigation family's labels. */
export type TreeNavLabels = typeof TREE_NAV_LABELS;
