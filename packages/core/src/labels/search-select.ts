// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    clearSelection,
    createOption,
    loadingResults,
    noMatches,
    resultWindowCount,
    search,
    selectPlaceholder,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const searchSelect = {
    search,
    clearSelection,
    loadingResults,
    noMatches,
    resultWindowCount,
    createOption,
    createOptionEmpty: 'Create new',
    selectPlaceholder,
    selectUnavailable: 'Unavailable',
    selectNone: 'None',
} satisfies Partial<UiLabels>;

/** The labels the search select family reads, with their English defaults. */
export const SEARCH_SELECT_LABELS = Object.freeze(searchSelect);

/** The search select family's labels. */
export type SearchSelectLabels = typeof SEARCH_SELECT_LABELS;
