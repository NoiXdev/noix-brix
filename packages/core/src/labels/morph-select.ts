// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const morphSelect = {
    entryLabel: 'Entry',
    entryPlaceholder: 'Find an entry…',
    typePlaceholder: 'Choose a type…',
} satisfies Partial<UiLabels>;

/** The labels the morph select family reads, with their English defaults. */
export const MORPH_SELECT_LABELS = Object.freeze(morphSelect);

/** The morph select family's labels. */
export type MorphSelectLabels = typeof MORPH_SELECT_LABELS;
