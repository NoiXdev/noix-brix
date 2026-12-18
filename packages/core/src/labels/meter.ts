// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const meter = {
    meterValueText: '{value}, {share}',
    meterLeading: 'Leading',
} satisfies Partial<UiLabels>;

/** The labels the meter family reads, with their English defaults. */
export const METER_LABELS = Object.freeze(meter);

/** The meter family's labels. */
export type MeterLabels = typeof METER_LABELS;
