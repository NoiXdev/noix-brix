// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    calendarViewEvent,
    calendarViewEvents,
    calendarViewNextMonth,
    calendarViewPreviousMonth,
    calendarViewToday,
    calendarViewWeek,
    calendarViewWeekNumber,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const monthNavigator = {
    calendarViewPreviousMonth,
    calendarViewNextMonth,
    calendarViewToday,
    calendarViewWeek,
    calendarViewWeekNumber,
    calendarViewEvent,
    calendarViewEvents,
    monthNavigatorMarked: 'has events',
} satisfies Partial<UiLabels>;

/** The labels the month navigator family reads, with their English defaults. */
export const MONTH_NAVIGATOR_LABELS = Object.freeze(monthNavigator);

/** The month navigator family's labels. */
export type MonthNavigatorLabels = typeof MONTH_NAVIGATOR_LABELS;
