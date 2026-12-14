// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { reset, search, searchIn, variants } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const filterCheckMenu = {
    search,
    reset,
    searchIn,
    variants,
    revealMore: 'Show more',
    hideMore: 'Show fewer',
    nothingFound: 'Nothing found.',
} satisfies Partial<UiLabels>;

/** The labels the filter check menu family reads, with their English defaults. */
export const FILTER_CHECK_MENU_LABELS = Object.freeze(filterCheckMenu);

/** The filter check menu family's labels. */
export type FilterCheckMenuLabels = typeof FILTER_CHECK_MENU_LABELS;
