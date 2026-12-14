// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { moreActions } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const splitButton = {
    moreActions,
} satisfies Partial<UiLabels>;

/** The labels the split button family reads, with their English defaults. */
export const SPLIT_BUTTON_LABELS = Object.freeze(splitButton);

/** The split button family's labels. */
export type SplitButtonLabels = typeof SPLIT_BUTTON_LABELS;
