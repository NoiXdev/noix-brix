// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { createOption, loadingResults, multiSelectListName, noMatches, search } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const multiSelect = {
    search,
    loadingResults,
    noMatches,
    createOption,
    multiSelectListName,
    multiSelectListLabel: 'Chosen',
    multiSelectMore: '+{count} more',
    multiSelectShowMore: 'Show {count} more chosen',
    multiSelectShowFewer: 'Show fewer',
    multiSelectMaxReason: 'Up to {max}. Remove one to choose another.',
    multiSelectLimitReached: 'Limit reached',
    multiSelectAdded: '{label} added. {count} chosen.',
    multiSelectRemoved: '{label} removed. {count} chosen.',
    multiSelectUnfolded: 'All chosen are shown: {count}. Backspace again removes {label}.',
} satisfies Partial<UiLabels>;

/** The labels the multi select family reads, with their English defaults. */
export const MULTI_SELECT_LABELS = Object.freeze(multiSelect);

/** The multi select family's labels. */
export type MultiSelectLabels = typeof MULTI_SELECT_LABELS;
