// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { selectPlaceholder } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const select = {
    selectPlaceholder,
} satisfies Partial<UiLabels>;

/** The labels the select family reads, with their English defaults. */
export const SELECT_LABELS = Object.freeze(select);

/** The select family's labels. */
export type SelectLabels = typeof SELECT_LABELS;
