// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { moreActions, tableClearSelection, tableSelectedCount } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const selectionBar = {
    tableSelectedCount,
    tableClearSelection,
    moreActions,
    selectionBarLabel: 'Selection',
    selectionBarCount: 'Selected: {count}',
    selectionBarSelectAll: 'Select all {total}',
} satisfies Partial<UiLabels>;

/** The labels the selection bar reads, with their English defaults. */
export const SELECTION_BAR_LABELS = Object.freeze(selectionBar);

/** The selection bar's labels. */
export type SelectionBarLabels = typeof SELECTION_BAR_LABELS;
