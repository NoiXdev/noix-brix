// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { moreActions } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const treeNav = {
    moreActions,
    treeNavSum: 'In this folder and its sub-folders: {count}',
    treeNavSectionSum: 'In this section: {count}',
} satisfies Partial<UiLabels>;

/** The labels the tree navigation family reads, with their English defaults. */
export const TREE_NAV_LABELS = Object.freeze(treeNav);

/** The tree navigation family's labels. */
export type TreeNavLabels = typeof TREE_NAV_LABELS;
