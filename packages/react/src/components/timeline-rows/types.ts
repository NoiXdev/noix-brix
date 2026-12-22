import type { TimelineRowsTone } from './timelineRowsClasses';

/** A row of the timeline: one resource, open in a window of its own. */
export interface TimelineRow {
    id: string;
    /** The row's name: its label at the start, and its name in every announcement. */
    label: string;
    /**
     * The label's second line. Unset, the row's window (`"09:00–15:00"`); an empty string draws
     * none.
     */
    secondary?: string;
    /**
     * The time the row is open, as `'HH:MM'` on a 24-hour clock (`'24:00'` is the end of the day).
     * Outside it the axis is the muted ground, and no block can stand there. A window that does
     * not read is the whole day, 00:00 to 24:00, which widens the shown axis to the whole day.
     */
    window: { start: string; end: string };
}

/** A block on a row. */
export interface TimelineBlock {
    id: string;
    /** The row the block is on. */
    rowId: string;
    /** Its start and end, as `'HH:MM'`; a block whose times do not read is not drawn. */
    start: string;
    end: string;
    /** Its title: drawn on the block and said in its name. */
    title: string;
    /** Its tone: a state tone, a consumer pair or a colour; `neutral` when unset. */
    tone?: TimelineRowsTone;
    /** A block that cannot be moved or resized; it still opens. */
    locked?: boolean;
}

/** A change a drop asks the caller to make, with the caller's own block and where it was. */
export interface TimelineRowsChange<B extends TimelineBlock = TimelineBlock> {
    id: string;
    /** The row the block was dropped in, which may be the one it was in. */
    rowId: string;
    /** Its new start and end, as `'HH:MM'`. */
    start: string;
    end: string;
    /** How the change was made. */
    by: 'pointer' | 'key';
    block: B;
    /** Where it was. */
    from: { rowId: string; start: string; end: string };
}

/**
 * The caller's answer to a change: `true` or nothing keeps it, `false` puts the block back, a
 * string puts it back and is said as the reason, and a promise is waited for.
 */
export type TimelineRowsAnswer = boolean | string | void | Promise<boolean | string | void>;

/** What the `block` prop's function is given: the block, where it is drawn, and whether it is carried. */
export interface TimelineBlockScope<B extends TimelineBlock = TimelineBlock> {
    block: B;
    row: TimelineRow;
    /** Its start and end where it is drawn now, as `'HH:MM'`. */
    start: string;
    end: string;
    /** Whether it is being moved, by the keyboard or as the pointer's copy. */
    moving: boolean;
}
