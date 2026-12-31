// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const durationField = {
    durationFieldUnit: 'hours and minutes',
    durationFieldUnitShort: 'h',
    durationFieldReading: '= {duration} h',
    durationFieldRounded: 'Rounded up to a multiple of {step} min (typed {typed}).',
    durationFieldAtMost: 'At most {max} h.',
    durationFieldAtLeast: 'At least {min} h.',
    durationFieldUnreadable: 'Type a duration such as 1:30, 1,5 or 90m.',
    durationFieldSecondsUnit: 'hours, minutes and seconds',
    durationFieldSecondsReading: '= {duration}',
    durationFieldSecondsRounded: 'Rounded up to a multiple of {step} (typed {typed}).',
    durationFieldSecondsAtMost: 'At most {max}.',
    durationFieldSecondsAtLeast: 'At least {min}.',
    durationFieldSecondsUnreadable: 'Type a duration such as 30s, 1m 30s or 5m.',
} satisfies Partial<UiLabels>;

/** The labels the duration field family reads, with their English defaults. */
export const DURATION_FIELD_LABELS = Object.freeze(durationField);

/** The duration field family's labels. */
export type DurationFieldLabels = typeof DURATION_FIELD_LABELS;
