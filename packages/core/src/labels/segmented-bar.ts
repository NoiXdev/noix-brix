// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const segmentedBar = {
    segmentedBarPart: '{label}, {value}, {share}',
} satisfies Partial<UiLabels>;

/** The labels the segmented bar family reads, with their English defaults. */
export const SEGMENTED_BAR_LABELS = Object.freeze(segmentedBar);

/** The segmented bar family's labels. */
export type SegmentedBarLabels = typeof SEGMENTED_BAR_LABELS;
