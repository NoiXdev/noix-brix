// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { TimelineBlock, TimelineRow, TimelineRowsAnswer, TimelineRowsChange } from './types';
import type { BreakpointName, TimelineTime } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface TimelineRowsProps<T extends TimelineTime = string> {
    /** The rows, top to bottom. */
    rows: TimelineRow<T>[];
    /** The blocks, each on a row by `rowId`. */
    blocks: TimelineBlock<T>[];
    /** The minutes a move snaps to: a whole number from 1 to 1440. */
    step?: number;
    /**
     * The shown time as `'HH:MM'`, or as two instants over several days; unset, the whole
     * hours round every row's window.
     */
    axis?: { start: TimelineTime; end: TimelineTime };
    /**
     * The IANA zone instants are drawn and read in; the runtime's when unset. Give it when the rows
     * are drawn on a server, whose zone is not the reader's, or the two draw different hours.
     */
    timeZone?: string;
    /** The language days, times and the zone are written in; the page's when unset. */
    locale?: string;
    /** Whether nothing can be moved; a block still selects and opens. */
    readonly?: boolean;
    /**
     * What opens a block besides Enter: `'double'`, a double click (the default), or
     * `'press'`, a single press or tap that changed nothing, or a drag that ended in the block's
     * row less than half a step from where it began. The focus never opens.
     */
    openOn?: 'double' | 'press';
    /**
     * `auto` draws each row's label as a line above its row below `compactBelow` (beside it on the
     * server and the first frame); `full` keeps the label beside its row and `compact` above it
     * always.
     */
    layout?: 'auto' | 'full' | 'compact';
    /** Where `auto` turns compact: a breakpoint name, or a media query stating the wide side. */
    compactBelow?: BreakpointName | string;
    /**
     * The least px an hour takes, at least 24: over several days (instants), and for one day below
     * `compactBelow`. A wider box is filled, and a longer run scrolls. Unset, 40 with several days
     * and 56 with one, and 40 for one day of `'HH:MM'` times.
     */
    hourWidth?: number;
    /**
     * A block was moved or resized (written `@change`): its id, its row, its new start and
     * end, how, the block and where it was. `false` puts it back; a string puts it back and
     * is said as the reason; a promise is waited for.
     */
    onChange?: (change: TimelineRowsChange<TimelineBlock<T>>) => TimelineRowsAnswer;
    class?: HTMLAttributes['class'];
}
