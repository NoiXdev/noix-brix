// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const timePicker = {
    timePickerHour: 'Hour',
    timePickerMinute: 'Minute',
    timePickerChoose: 'Choose a time',
    timePickerClear: 'Clear',
    timePickerDone: 'Done',
} satisfies Partial<UiLabels>;

/** The labels the time picker family reads, with their English defaults. */
export const TIME_PICKER_LABELS = Object.freeze(timePicker);

/** The time picker family's labels. */
export type TimePickerLabels = typeof TIME_PICKER_LABELS;
