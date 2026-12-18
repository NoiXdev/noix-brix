import type { CustomTone, StateTone } from '../badge';

/** One event the calendar draws; the caller's data, read and never changed. */
export interface CalendarEvent {
    id: string | number;
    /** An instant (an ISO string with an offset, or epoch ms); a plain day for an all-day event. */
    start: string | number;
    /** As `start`: an instant is exclusive, a plain day the last day, inclusive. */
    end?: string | number;
    /** Written as text, never as markup. */
    title: string;
    allDay?: boolean;
    /** A state tone, or a consumer's `{ wash, ink }` pair; neutral when not given. */
    tone?: StateTone | CustomTone;
    /** The caller's word for the event's state, read as part of its name. */
    status?: string;
}

/** The three views. */
export type CalendarViewName = 'month' | 'week' | 'agenda';

/** What `range-change` reports: the view and its first and last day. */
export interface CalendarRange {
    view: CalendarViewName;
    start: string;
    end: string;
}

/**
 * The kind of element an event is drawn as, its `data-kind`: a month's row, a bar's piece, a
 * block of the week's hours, or an agenda row. A "+n more" list's rows are `'timed'`, and the
 * week's run-on titles `'bar'`.
 */
export type CalendarEventKind = 'timed' | 'bar' | 'block' | 'agenda';

/** What `event-content` is given: the event, the view, the day it is drawn on, and its kind. */
export interface CalendarEventScope {
    /** The event as the layout holds it: the caller's own object. */
    event: CalendarEvent;
    view: CalendarViewName;
    /** The day the piece is drawn on ('YYYY-MM-DD'). */
    day: string;
    kind: CalendarEventKind;
}
