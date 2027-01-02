// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type {
    AvailabilityBlock,
    AvailabilityBlockPress,
    AvailabilityRow,
    AvailabilitySuggestion,
} from './types';
import type { AvailabilitySlot, BreakpointName } from '@noix-dev/brix-core';

export interface AvailabilityGridProps {
    /** One per person or resource, in the order drawn. */
    rows: readonly AvailabilityRow[];
    /** The first day shown, 'YYYY-MM-DD'; today in `timeZone` when not given. */
    date?: string;
    /** How many days the timeline shows, 1 to 7. */
    days?: number;
    /** The hours of each day the timeline shows, `[start, end]` in whole hours. */
    hours?: readonly [number, number];
    /** The hours the phone's bars show. */
    compactHours?: readonly [number, number];
    /** The IANA zone every time is drawn and read in, and printed; the runtime's when not given. */
    timeZone?: string;
    /** The minutes every move snaps to: a divisor of 60 from 5 to 60, else 15. */
    snap?: number;
    /** The caller's computed suggestion, drawn dashed with "Use this time". */
    suggestion?: AvailabilitySuggestion | null;
    /** Where the now line is drawn, an instant; the clock when not given. */
    now?: string | number;
    /** The handles and buttons fade and take nothing. */
    disabled?: boolean;
    /** The range cannot be booked: the handles draw the slider's invalid edge, and both sliders carry `aria-invalid`. */
    invalid?: boolean;
    /** `auto` turns compact below `compactBelow` (full on the server and the first frame); `full` and `compact` always. */
    layout?: 'auto' | 'full' | 'compact';
    /** Where `auto` turns compact: a breakpoint name, or a media query stating the wide side. */
    compactBelow?: BreakpointName | string;
    /**
     * What the compact layout draws: `bars`, one bar per row over `compactHours` of one day, or
     * `stacked`, the full layout's hours or day columns with each name on a line above its row,
     * which stays in view while they scroll.
     */
    compactLayout?: 'bars' | 'stacked';
    /** The language days and times are written in; the provided one, else the document's. */
    locale?: string;
    /**
     * Draws the toolbar: Today, Previous, Next, the title and the zone. `false` draws none, and the
     * caller moves the grid through `date` and draws its own heading; the table's caption still
     * names the days and the zone.
     */
    toolbar?: boolean;
    /** The toolbar title's element; nothing without the toolbar. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /**
     * Px an hour of the full layout's hours, the same for one day and for several, at least 24;
     * unset, 56 for one day and 40 for several. The phone's bars and the day columns keep theirs.
     */
    hourWidth?: number;
    /** `hours` draws the hours of `days` days; `days` one column per day (full layout only). */
    scale?: 'hours' | 'days';
    /** With `scale="days"`: the month `date` falls in, or this many days from `date` (1 to 62). */
    dayColumns?: 'month' | number;
    /**
     * With `scale="days"`: what a day's entries print. `start` is the block's start time as the
     * grid writes it (a block that began on an earlier day prints "cont."), `title` its title or
     * its kind's word, and a function the string it returns, which also leads the entry's name. A
     * label draws the entries whether or not `onBlockPress` is given, and is printed only where
     * the column is 42px or wider. Unset, entries print nothing.
     */
    dayLabel?: 'start' | 'title' | ((block: AvailabilityBlock) => string);
    /**
     * With `scale="days"`: px a day column at the 16px root size, at least 36; unset, 36, and while
     * `dayLabel` is set 56 where the grid's time is written on a 24-hour clock and 72 where it is a
     * 12-hour one. The grid writes it in rem, so it grows with a reader's larger default text, and
     * without a language given (`locale`, or a provided one) a server renders 56 and the 12-hour
     * width follows once mounted.
     */
    dayWidth?: number;
    /**
     * With `scale="days"`: the places a day has for entries and "+n", 2 to 6 (2 by default),
     * rounded down; a value that is not finite gives 2. A row is 16px and 16px a place, so every
     * row grows alike; a day with more blocks than places draws one less and "+n" in the last.
     */
    dayEntries?: number;
    /**
     * With `scale="days"`: makes a row only as tall as its fullest shown day needs, from two places
     * to `dayEntries`, so a quiet row stays low; a row's height then changes with its days. Off,
     * every row has `dayEntries` places.
     */
    fitDayRows?: boolean;
    /**
     * With `scale="days"`: lets a day its bookings cover call `onSlotPress` too, with the first
     * instant of its working window outside its closures, for a caller that warns about an overlap
     * instead of refusing it. A closed day and one with no working hours still take no press.
     */
    pressCoveredDays?: boolean;
    /**
     * What the full and the stacked layout open at, next to the names, where the range is wider than
     * the box: `'now'`, a day ('YYYY-MM-DD') or an instant. The day columns open on its day; the
     * hours on that day's start, or on the hour before the instant where it would be out of view.
     * Applied once the days shown are drawn, which takes a row: on mount, or when the first rows
     * arrive. Applied again when the days shown, the scale or the layout change, and when rows come
     * back after there were none; never while the reader scrolls the same days, for other rows, or
     * when this value alone changes. A target the grid does not show moves nothing. Only the grid's
     * own scroller moves.
     */
    initialScroll?: 'now' | (string & {}) | number;
    /**
     * A press on a row's empty time, or on a day (written `@slot-press`): the row, the instant
     * (on the snap grid, or the day's first free working instant) and its day. Giving it turns
     * a press from placing the range into this.
     */
    onSlotPress?: (slot: AvailabilitySlot) => void;
    /**
     * A press on a block (written `@block-press`): its row and the block as given. Giving it
     * draws every block of the hours and of a phone's bars as a button, the blocks one tab
     * stop, and in the day columns each day's blocks as entries.
     */
    onBlockPress?: (press: AvailabilityBlockPress) => void;
}
