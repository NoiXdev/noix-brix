// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { DATE_FORMAT_LABELS } from './date-format';

// Declared first, so its values are typed `string` rather than their literal wording.
const dateTimePicker = {
    ...DATE_FORMAT_LABELS,
    dateTimePlaceholder: 'DD.MM.YYYY HH:MM',
    datePlaceholderTime: 'HH:MM',
    dateTime: 'Time',
    dateTimeZone: 'Times in {city}, {offset}',
} satisfies Partial<UiLabels>;

/** The labels the date and time picker family reads, with their English defaults. */
export const DATE_TIME_PICKER_LABELS = Object.freeze(dateTimePicker);

/** The date and time picker family's labels. */
export type DateTimePickerLabels = typeof DATE_TIME_PICKER_LABELS;
