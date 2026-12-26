// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    locationMapZoomIn,
    locationMapZoomOut,
    sortableListHintDrop,
    sortableListKeySpace,
    sortableListRemoved,
    treeDiagramFit,
    treeDiagramZoom,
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

// Declared first, so its values are typed `string` rather than their literal wording. The zoom
// buttons' names are the location map's, and the carry's sentences the tree navigation's, shared
// through `common.ts` as the sortable tree reads them.
const treeDiagram = {
    treeDiagramMenu: 'Actions for {label}',
    treeDiagramMore: '{count} more',
    treeDiagramFit,
    treeDiagramFitBranch: 'Fit the branch',
    treeDiagramZoom,
    treeDiagramEmpty: 'Nothing to show',
    treeDiagramFind: 'Find in the tree',
    treeDiagramMatch: '{index} of {count}',
    treeDiagramNoMatch: 'No match',
    treeDiagramPrevious: 'Previous match',
    treeDiagramNext: 'Next match',
    treeDiagramLevels: 'Levels',
    treeDiagramOpenAll: 'Open everything',
    treeDiagramShutAll: 'Shut everything',
    treeDiagramToLevel: 'Open to level {level}',
    treeDiagramShowFrom: 'Show from here',
    treeDiagramShownFrom: 'Shown from',
    treeDiagramOpenBranch: 'Open the branch fully',
    treeDiagramShutBranch: 'Shut the branch',
    treeDiagramOpen: 'Open',
    treeDiagramMoving: 'Moving {label}\u2026',
    treeDiagramOwnBranch: 'It is in its own branch',
    treeDiagramLockedNode: 'Locked',
    treeDiagramLoadFailed: 'Could not load this branch',
    treeDiagramRetry: 'Try again',
    treeDiagramKeyInto: 'into the one before',
    locationMapZoomIn,
    locationMapZoomOut,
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

/** The labels the tree diagram family reads, with their English defaults. */
export const TREE_DIAGRAM_LABELS = Object.freeze(treeDiagram);

/** The tree diagram family's labels. */
export type TreeDiagramLabels = typeof TREE_DIAGRAM_LABELS;
