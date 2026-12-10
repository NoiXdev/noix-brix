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
