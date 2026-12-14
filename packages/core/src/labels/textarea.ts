// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const textarea = {
    textLimitReached: 'Limit reached.',
    textLimitOver: 'Over the limit by {excess}. It cannot be saved like this.',
} satisfies Partial<UiLabels>;

/** The labels the textarea family reads, with their English defaults. */
export const TEXTAREA_LABELS = Object.freeze(textarea);

/** The textarea family's labels. */
export type TextareaLabels = typeof TEXTAREA_LABELS;
