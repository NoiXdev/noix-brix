// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const sparkline = {
    sparklineRangeText: '{min} to {max}',
    sparklineFlatText: '{value} throughout',
    sparklineEmpty: 'no data',
} satisfies Partial<UiLabels>;

/** The labels the sparkline family reads, with their English defaults. */
export const SPARKLINE_LABELS = Object.freeze(sparkline);

/** The sparkline family's labels. */
export type SparklineLabels = typeof SPARKLINE_LABELS;
