// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { DATE_FORMAT_LABELS } from './date-format';

// Declared first, so its values are typed `string` rather than their literal wording.
const dateRangePicker = {
    ...DATE_FORMAT_LABELS,
    dateRangePlaceholder: 'Select a period',
    dateRangeFrom: 'from {date}',
    dateRangeTo: 'to {date}',
    dateRangePickEnd: 'Now pick the end date',
    datePresetToday: 'Today',
    datePresetThisWeek: 'This week',
    datePresetThisMonth: 'This month',
    datePresetLastMonth: 'Last month',
    datePresetLast30Days: 'Last 30 days',
    datePresetThisYear: 'This year',
    datePresetLastYear: 'Last year',
} satisfies Partial<UiLabels>;

/** The labels the date range picker family reads, with their English defaults. */
export const DATE_RANGE_PICKER_LABELS = Object.freeze(dateRangePicker);

/** The date range picker family's labels. */
export type DateRangePickerLabels = typeof DATE_RANGE_PICKER_LABELS;
