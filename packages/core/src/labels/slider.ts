// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const slider = {
    sliderFrom: 'From',
    sliderTo: 'To',
    sliderNotANumber: 'Enter a number from {min} to {max}.',
} satisfies Partial<UiLabels>;

/** The labels the slider family reads, with their English defaults. */
export const SLIDER_LABELS = Object.freeze(slider);

/** The slider family's labels. */
export type SliderLabels = typeof SLIDER_LABELS;
