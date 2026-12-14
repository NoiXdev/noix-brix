// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const filterBar = {
    filterBarFold: 'Filter',
    filterBarFoldCount: 'Filter, {count} active',
    filterRemove: 'Remove filter {label}',
    filterReset: 'Reset filters',
    resultCount: '{shown} of {total} {noun}',
} satisfies Partial<UiLabels>;

/** The labels the filter bar family reads, with their English defaults. */
export const FILTER_BAR_LABELS = Object.freeze(filterBar);

/** The filter bar family's labels. */
export type FilterBarLabels = typeof FILTER_BAR_LABELS;
