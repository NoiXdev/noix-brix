// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const searchField = {
    searchFieldClear: 'Clear search',
} satisfies Partial<UiLabels>;

/** The labels the search field family reads, with their English defaults. */
export const SEARCH_FIELD_LABELS = Object.freeze(searchField);

/** The search field family's labels. */
export type SearchFieldLabels = typeof SEARCH_FIELD_LABELS;
