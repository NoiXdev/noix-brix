// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { CalendarEvent, CalendarLayout, CalendarViewName } from './calendarEvent';
import type { BreakpointName, WeekStart } from '@noix-dev/brix-core';

export interface CalendarViewProps {
    /** The caller's events, in any order; equal starts keep the order given. Give a new array to change them, or one of them. */
    events: CalendarEvent[];
    /** The view, as `v-model:view`; the month when not given. */
    view?: CalendarViewName;
    /** The views the switch offers, drawn in the order Day, Days, Work week, Week, Month, Agenda; one view hides the switch. */
    views?: CalendarViewName[];
    /** How far the agenda reaches: the week of `date`, or with `'month'` its month, day by day, with Previous and Next a month back or on. */
    agendaRange?: 'week' | 'month';
    /** How many days the `days` view shows from `date`, whatever the week start: 1 to 14, a whole number; 3 when not given. */
    days?: number;
    /** The work week's days, ISO weekdays from 1 (Monday) to 7 (Sunday), in the week's order; Monday to Friday when not given or when none is valid. */
    workDays?: number[];
    /** Any day of the range ('YYYY-MM-DD'), as `v-model:date`; today when not given. */
    date?: string;
    /** The zone every day is decided in (an IANA name); the runtime's own when not given. */
    timeZone?: string;
    /** The language of headings, weekdays and times; see above for the order it is read in. */
    locale?: string;
    /** The first column of a week; the date defaults' (Monday) when not given, `'locale'` for the language's. */
    weekStart?: WeekStart;
    /** Draws ISO week numbers in the month and beside a week's title. */
    weekNumbers?: boolean;
    /** The week's first and last hour, 0 to 24. Events outside sit at the box's top or foot. */
    hours?: [number, number];
    /** Px an hour of the views drawn in hours (`day`, `days`, `workweek`, `week`), at least 40, which is also the default; at 56 a one-hour block holds its title, its time and its `detail`. The other views and the compact presentation ignore it. */
    hourHeight?: number;
    /** The instant that is now, for tests and demos; the clock when not given. */
    now?: number | string;
    /** The level of the range title; day headings are one level below. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** Lists every event of a month day in its cell, with no '+n more'; the week row grows to its fullest day. */
    showAllEvents?: boolean;
    /** The lines of a month's timed row: `2` draws the time range and the `detail` under the title, in six lanes of a day (a bar and "+n more" take one); `3` adds a third line `event-content` fills, to rows and hour blocks, and the month's cells grow to every row. */
    eventLines?: 1 | 2 | 3;
    /** The name of an event's button or link. `name` is the one the calendar builds (time, title, `status`, its days, 'continued' on a later piece); return it with the words `event-content` adds, so the name holds what is seen (WCAG 2.5.3). An empty or non-string result keeps the built name. */
    eventLabel?: (scope: { event: CalendarEvent; day: string; name: string }) => string;
    /** How the view is drawn: `auto` turns compact below `compactBelow` and is full above it, `full` is always the month, the week or the agenda, `compact` is always the week strip over the chosen day's list, and `wall` is the view's days as read-only columns for a screen across a room. Under `auto` the server and the first client frame draw full, and the view turns compact on mount where the viewport asks. */
    layout?: CalendarLayout;
    /** Where `auto` turns compact: a breakpoint name, compact when the viewport is narrower than it, or a media query stating the wide side, compact when it does not match (`'(min-width: 500px)'` is compact under 500px). A name that is not a breakpoint throws. */
    compactBelow?: BreakpointName | string;
    /** Lets the reader move a timed block of the hours views and change its end, by pointer (and by keyboard); `event-change` says where. An event's own `editable: false`, and `state: 'cancelled'`, keep it still. */
    editable?: boolean;
    /** The minutes a move, a resize, a mark or a pressed slot snaps to: a divisor of 60 from 5 to 60, else 15. */
    step?: number;
    /** Lets the reader mark a range of empty time in the hours views by dragging, or press one step of it; `range-select` says which. */
    selectable?: boolean;
    /** Makes an event a link: an in-app path (one leading `/`) goes to the application's link door, else its `RouterLink`, anything else is a plain anchor. A linked event emits no `event-open`; Enter follows it, Space does not, and a modified or middle press is the browser's. Its look, its place in the Tab order and Escape are the button's. `''` and `undefined` are no link. */
    eventHref?: (event: CalendarEvent) => string | undefined;
}
