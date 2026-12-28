// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AvailabilityBlockPress, AvailabilityRow, AvailabilitySuggestion } from './types';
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
