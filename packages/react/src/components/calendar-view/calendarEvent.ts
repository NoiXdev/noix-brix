import type { ColourTone, CustomTone, StateTone } from '../badge';

/** One event the calendar draws; the caller's data, read and never changed. */
export interface CalendarEvent {
    id: string | number;
    /** An instant (an ISO string with an offset, or epoch ms); a plain day for an all-day event. */
    start: string | number;
    /** As `start`: an instant is exclusive, a plain day the last day, inclusive. */
    end?: string | number;
    /** Written as text, never as markup. */
    title: string;
    /**
     * A second piece of text, a place or a note ("Bench 2"): read in the event's name after the
     * title, drawn under a two-line month row (`eventLines` 2), in a week block that has room, in
     * the agenda under the title and after the time in the compact day list. Written as text.
     */
    detail?: string;
    /**
     * `tentative` drops the wash and dashes the edge (a hollow dot on a month row); `cancelled`
     * strikes the title, and a block's time. Written as `data-state` and read in the name.
     */
    state?: 'tentative' | 'cancelled';
    /** `false` keeps this event still under the calendar's `editable`. */
    editable?: boolean;
    allDay?: boolean;
    /**
     * A state tone, a consumer's `{ wash, ink }` pair, or a colour, `{ colour: '#00c737' }` (hex,
     * `rgb()`, `oklch()` or `oklab()`), or a tone derived from one ahead; neutral when not given.
     * A colour is drawn as its 10% wash under an ink derived from it, with a dot and a start edge
     * in its derived mark, in light and in dark (`@noix-dev/brix-tokens/tone`). The category's word
     * belongs in `status`, which is read as part of the event's name; the colour is never
     * announced. A near-black or blue wash is invisible on a dark ground (1.00–1.03), so such a bar
     * is drawn there by its ink and its edge. The inset focus ring on a colour's wash over a card
     * reads 3.34 at worst for the playground's colours (noix light, the blue and the near-black),
     * measured by hand: no contract entry can hold a consumer's colour. A tone that cannot be used draws neutral and is said once in development.
     */
    tone?: StateTone | CustomTone | ColourTone;
    /** The caller's word for the event's state, read as part of its name. */
    status?: string;
}

/**
 * What `event-change` reports: the event, its new start and end as ISO strings with the zone's
 * offset, whether it was moved or its end changed, and by what.
 */
export interface CalendarEventChange {
    /** The caller's own event object. */
    event: CalendarEvent;
    start: string;
    end: string;
    kind: 'move' | 'resize';
    by: 'pointer' | 'key';
}

/** A range of empty time marked by a drag, or the one step a press on empty time names. */
export interface CalendarRangeSelect {
    /** The range's start and end, as ISO strings with the zone's offset. */
    start: string;
    end: string;
    /** The day the range is on. */
    day: string;
    by: 'drag' | 'click';
}

/** The views: a month, a week, its work days, one day, a span of `days` days, and the agenda. */
export type CalendarViewName = 'month' | 'week' | 'workweek' | 'day' | 'days' | 'agenda';

/**
 * How the view is drawn: by itself (`auto`), always as month, week or agenda, always compact, or
 * as a read-only wall of the view's days.
 */
export type CalendarLayout = 'auto' | 'full' | 'compact' | 'wall';

/** The layout drawn, as `range-change` reports it. */
export type CalendarLayoutName = 'full' | 'compact' | 'wall';

/** What `range-change` reports: the view, its first and last day, and the layout drawn. */
export interface CalendarRange {
    view: CalendarViewName;
    start: string;
    end: string;
    /**
     * The layout drawn; the component always sets it. `compact`: `start` and `end` are the
     * strip's week; `wall`: the wall's days. Optional in the type only, so a value a caller builds without it still checks.
     */
    layout?: CalendarLayoutName;
}

/**
 * The kind of element an event is drawn as, its `data-kind`: a month's row, a bar's piece, a
 * block of the week's hours, an agenda row, a row of the compact presentation's day list, or an entry of the wall. A "+n more" list's rows are `'timed'`, and the
 * week's run-on titles `'bar'`.
 */
export type CalendarEventKind = 'timed' | 'bar' | 'block' | 'agenda' | 'day' | 'wall';

/** What `event-content` is given: the event, the view, the day it is drawn on, and its kind. */
export interface CalendarEventScope {
    /** The event as the layout holds it: the caller's own object. */
    event: CalendarEvent;
    view: CalendarViewName;
    /** The day the piece is drawn on ('YYYY-MM-DD'). */
    day: string;
    kind: CalendarEventKind;
    /**
     * `'note'` with `eventLines` 3 on a month row or a block, where the content fills the third
     * line under the title and the time, which the component draws itself; absent elsewhere, where
     * the content is drawn in place of the title.
     */
    area?: 'note';
}

/** Where a day header is drawn: beside a month cell's number, under a week column's weekday, or in a heading. */
export type CalendarDayKind = 'cell' | 'column' | 'heading';

/** What `day-header` is given: the day, the view, where it is drawn, and whether it is today or outside the month. */
export interface CalendarDayScope {
    /** The day, 'YYYY-MM-DD'. */
    day: string;
    view: CalendarViewName;
    kind: CalendarDayKind;
    /** The day is today in the calendar's zone. */
    today: boolean;
    /** The day is of another month in a month view. */
    outside: boolean;
}

/** One day of the compact presentation's strip, as the calendar hands it to its private strip. */
export interface CalendarStripDay {
    day: string;
    /** The short weekday: "Wed". */
    weekday: string;
    /** The day's number in the language's digits. */
    number: string;
    /** The day's accessible name: its date, today, and how many events it holds. */
    name: string;
    today: boolean;
    chosen: boolean;
    /** Up to three dots, in list order: the tone's dot class and, for a tone that owns one, its style. */
    dots: { key: string; dot: string; style?: Record<string, string> }[];
}

/** One row of the compact presentation's day list: an event's part of the chosen day. */
export interface CalendarDayListRow {
    key: string;
    /** The caller's own event object. */
    event: CalendarEvent;
    /** The row's accessible name: the part's time, the title, the days and the status. */
    name: string;
    /** The part's time, as `calendarPieceTime` prints it. */
    time: string;
    /** The event's detail, drawn after the time. */
    detail?: string;
    /** The event's address from `eventHref`, when the row is a link. */
    href?: string;
    /** The tone's name (`data-tone`), its dot class and, for a tone that owns one, its style. */
    tone: string;
    dot: string;
    style?: Record<string, string>;
}
