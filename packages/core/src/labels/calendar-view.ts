// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    calendarViewEvent,
    calendarViewEvents,
    calendarViewNextDay,
    calendarViewNextMonth,
    calendarViewNextWeek,
    calendarViewPreviousDay,
    calendarViewPreviousMonth,
    calendarViewPreviousWeek,
    calendarViewToday,
    calendarViewTodayLabel,
    calendarViewWeek,
    calendarViewWeekNumber,
    sortableListHintCancel,
    sortableListHintDrop,
    sortableListHintMove,
    sortableListKeySpace,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const calendarView = {
    calendarViewTodayLabel,
    calendarViewToday,
    calendarViewPreviousMonth,
    calendarViewNextMonth,
    calendarViewPreviousWeek,
    calendarViewNextWeek,
    calendarViewWeekNumber,
    calendarViewViews: 'View',
    calendarViewMonth: 'Month',
    calendarViewWeek,
    calendarViewAgenda: 'Agenda',
    calendarViewAllDay: 'All day',
    calendarViewMore: '+{count} more',
    calendarViewEvents,
    calendarViewEvent,
    calendarViewEmptyTitle: 'Nothing planned',
    calendarViewEmptyText: 'There are no events between {start} and {end}.',
    calendarViewEmptyDay: 'There are no events on {day}.',
    calendarViewSpan: '{start} to {end}',
    calendarViewContinued: 'continued',
    calendarViewMoreName: '{count} more on {day}',
    calendarViewDay: 'Day',
    calendarViewWorkWeek: 'Work week',
    calendarViewDays: 'Days',
    calendarViewPreviousDays: 'Previous days',
    calendarViewNextDays: 'Next days',
    calendarViewPreviousDay,
    calendarViewNextDay,
    calendarViewTentative: 'tentative',
    calendarViewCancelled: 'cancelled',
    calendarViewInstructions:
        'Press Space to pick up. Arrow keys move, Shift with Up or Down changes the end. Space drops. Escape cancels. Enter opens.',
    calendarViewPickedUp: '{event} picked up, {day}, {time}.',
    calendarViewMoved: '{day}, {time}.',
    calendarViewDropped: '{event} dropped on {day}, {time}.',
    calendarViewCarryCancelled: 'Cancelled. {event} is back on {day}, {time}.',
    calendarViewHintDay: 'day',
    calendarViewHintEnd: 'end',
    calendarViewNewEvent: 'New event',
    calendarViewNow: 'Now',
    sortableListHintMove,
    sortableListHintDrop,
    sortableListHintCancel,
    sortableListKeySpace,
} satisfies Partial<UiLabels>;

/** The labels the calendar view family reads, with their English defaults. */
export const CALENDAR_VIEW_LABELS = Object.freeze(calendarView);

/** The calendar view family's labels. */
export type CalendarViewLabels = typeof CALENDAR_VIEW_LABELS;
