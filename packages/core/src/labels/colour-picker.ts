// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const colourPicker = {
    colourPickerChoose: 'Choose a colour',
    colourPickerNone: 'No colour',
    colourPickerCustom: 'Custom colour',
    colourPickerMix: 'Mix your own',
} satisfies Partial<UiLabels>;

/** The labels the colour picker family reads, with their English defaults. */
export const COLOUR_PICKER_LABELS = Object.freeze(colourPicker);

/** The colour picker family's labels. */
export type ColourPickerLabels = typeof COLOUR_PICKER_LABELS;
