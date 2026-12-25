import type { TimelineTime } from '@noix-dev/brix-core';
import type { TimelineRowsTone } from './timelineRowsClasses';

/**
 * A row of the timeline: one resource, open in a window of its own. `T` is the form of its window's
 * times: `'HH:MM'` and ISO strings by default, `number` (epoch ms) or `TimelineTime` when a caller
 * gives those.
 */
export interface TimelineRow<T extends TimelineTime = string> {
    id: string;
    /** The row's name: its label at the start, and its name in every announcement. */
    label: string;
    /**
     * The label's second line. Unset, the row's window (`"09:00–15:00"`, and over several days
     * with its weekdays, `"Fri 18:00 – Sat 08:00"`); an empty string draws none.
     */
    secondary?: string;
    /**
     * The time the row is open, as `'HH:MM'` on a 24-hour clock (`'24:00'` is the end of the day),
     * or, over several days, as two instants (ISO strings with an offset, or epoch ms) read in
     * `timeZone`; an ISO string with no offset is read in the runtime's zone, as `Date` reads it. Outside it the axis is the muted ground, and no block can stand there. A window
     * that does not read is the whole day, 00:00 to 24:00, which widens the shown axis to the whole
     * day; over several days it is the whole shown run.
     */
    window: { start: T; end: T };
}

/** A block on a row; `T` is the form of its times, as for a row. */
export interface TimelineBlock<T extends TimelineTime = string> {
    id: string;
    /** The row the block is on. */
    rowId: string;
    /**
     * Its start and end, as `'HH:MM'`, or as instants in the rows' instant form; a block whose times
     * do not read is not drawn.
     */
    start: T;
    end: T;
    /** Its title: drawn on the block and said in its name. */
    title: string;
    /** Its tone: a state tone, a consumer pair or a colour; `neutral` when unset. */
    tone?: TimelineRowsTone;
    /** A block that cannot be moved or resized; it still opens. */
    locked?: boolean;
}

/** A change a drop asks the caller to make, with the caller's own block and where it was. */
export interface TimelineRowsChange<B extends TimelineBlock<TimelineTime> = TimelineBlock> {
    id: string;
    /** The row the block was dropped in, which may be the one it was in. */
    rowId: string;
    /**
     * Its new start and end, as `'HH:MM'`, or in the instant form as ISO strings with the zone's
     * offset then, to the minute (core's `availabilityInstant`).
     */
    start: string;
    end: string;
    /** How the change was made. */
    by: 'pointer' | 'key';
    block: B;
    /** Where it was, its times written as the new ones are. */
    from: { rowId: string; start: string; end: string };
}

/**
 * The caller's answer to a change: `true` or nothing keeps it, `false` puts the block back, a
 * string puts it back and is said as the reason, and a promise is waited for.
 */
export type TimelineRowsAnswer = boolean | string | void | Promise<boolean | string | void>;

/** What the `block` prop's function is given: the block, where it is drawn, and whether it is carried. */
export interface TimelineBlockScope<
    B extends TimelineBlock<TimelineTime> = TimelineBlock,
    R extends TimelineRow<TimelineTime> = TimelineRow,
> {
    block: B;
    row: R;
    /** Its start and end where it is drawn now, as `'HH:MM'` or, in the instant form, as ISO strings. */
    start: string;
    end: string;
    /** Whether it is being moved, by the keyboard or as the pointer's copy. */
    moving: boolean;
}
