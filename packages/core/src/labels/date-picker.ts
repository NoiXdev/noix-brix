// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { DATE_FORMAT_LABELS } from './date-format';

// Declared first, so its values are typed `string` rather than their literal wording.
const datePicker = {
    ...DATE_FORMAT_LABELS,
    dateOpen: 'Open calendar',
    dateCalendar: 'Calendar',
    dateClear: 'Clear',
    dateToday: 'Today',
    dateOpenEnd: 'until today',
    datePrevMonth: 'Previous month',
    dateNextMonth: 'Next month',
    dateMonth: 'Month',
    dateYear: 'Year',
    dateBeforeMin: 'Choose a date on or after {date}.',
    dateAfterMax: 'Choose a date on or before {date}.',
} satisfies Partial<UiLabels>;

/** The labels the date picker family reads, with their English defaults. */
export const DATE_PICKER_LABELS = Object.freeze(datePicker);

/** The date picker family's labels. */
export type DatePickerLabels = typeof DATE_PICKER_LABELS;
