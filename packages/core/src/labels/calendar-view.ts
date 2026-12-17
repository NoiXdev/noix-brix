// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const calendarView = {
    calendarViewTodayLabel: 'Today',
    calendarViewToday: 'today',
    calendarViewPreviousMonth: 'Previous month',
    calendarViewNextMonth: 'Next month',
    calendarViewPreviousWeek: 'Previous week',
    calendarViewNextWeek: 'Next week',
    calendarViewWeekNumber: 'Week {n}',
    calendarViewViews: 'View',
    calendarViewMonth: 'Month',
    calendarViewWeek: 'Week',
    calendarViewAgenda: 'Agenda',
    calendarViewAllDay: 'All day',
    calendarViewMore: '+{count} more',
    calendarViewEvents: 'events: {count}',
    calendarViewEvent: '1 event',
    calendarViewEmptyTitle: 'Nothing planned',
    calendarViewEmptyText: 'There are no events between {start} and {end}.',
    calendarViewSpan: '{start} to {end}',
    calendarViewContinued: 'continued',
    calendarViewMoreName: '{count} more on {day}',
} satisfies Partial<UiLabels>;

/** The labels the calendar view family reads, with their English defaults. */
export const CALENDAR_VIEW_LABELS = Object.freeze(calendarView);

/** The calendar view family's labels. */
export type CalendarViewLabels = typeof CALENDAR_VIEW_LABELS;
