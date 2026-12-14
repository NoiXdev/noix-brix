// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { moreActions } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const rowActions = {
    moreActions,
} satisfies Partial<UiLabels>;

/** The labels the row actions family reads, with their English defaults. */
export const ROW_ACTIONS_LABELS = Object.freeze(rowActions);

/** The row actions family's labels. */
export type RowActionsLabels = typeof ROW_ACTIONS_LABELS;
