// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { changeTo } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const changeDiff = {
    changeTo,
    changeFrom: 'from',
    changeEmpty: 'empty',
    changeRemoved: 'removed',
    changeAdded: 'added',
    changeShowMore: 'Show more',
    changeShowLess: 'Show less',
    changeRest: 'and {count} more',
} satisfies Partial<UiLabels>;

/** The labels the change diff family reads, with their English defaults. */
export const CHANGE_DIFF_LABELS = Object.freeze(changeDiff);

/** The change diff family's labels. */
export type ChangeDiffLabels = typeof CHANGE_DIFF_LABELS;
