// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { clearSelection, createOption, loadingResults, noMatches, search } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const combobox = {
    search,
    clearSelection,
    loadingResults,
    noMatches,
    createOption,
} satisfies Partial<UiLabels>;

/** The labels the combobox family reads, with their English defaults. */
export const COMBOBOX_LABELS = Object.freeze(combobox);

/** The combobox family's labels. */
export type ComboboxLabels = typeof COMBOBOX_LABELS;
