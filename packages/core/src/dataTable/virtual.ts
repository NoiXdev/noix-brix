/**
 * The arithmetic of a windowed table: which rows are drawn for a scroll position, the gaps that
 * keep the scroll height of the whole list, where to scroll to bring a row into view, how far a
 * page key moves, when the end of the list is near and how many rows are announced. Published
 * beside the other parts (ADR 0022), so a table built by hand windows its rows by the same rules
 * `DataTable` does with `virtual`. Pure: every size is passed in, nothing is read from a document.
 *
 * ONE ROW HEIGHT. Every row is taken to be as tall as the one measured: a windowed table draws
 * one line per row. Rows of mixed heights drift, and a table that needs them is not windowed.
 */

/** How many rows a windowed table draws beyond each edge of its view. */
export const VIRTUAL_OVERSCAN = 8;

/** The rows a windowed table draws before anything is measured (the server and the first client render). */
export const VIRTUAL_INITIAL_ROWS = 30;

/** The row height assumed before one is measured: the normal density's text row, rounded up. */
export const VIRTUAL_ESTIMATED_ROW_HEIGHT = 32;

/** A stretch of a windowed body: a gap of a height in pixels, or a run of drawn rows. */
export type VirtualSegment =
    | {
          type: 'gap';
          /** The gap's height in pixels, always above 0. */
          height: number;
      }
    | {
          type: 'rows';
          /** The first row's index. */
          start: number;
          /** The index after the last row: `start < end`. */
          end: number;
      };

/** What `virtualWindow` reads: the list's length, the measured sizes and the scroll position. */
export interface VirtualWindowInput {
    /** The rows in the data. */
    count: number;
    /** The height of one row in pixels, above 0. */
    rowHeight: number;
    /** The scroll box's `scrollTop`. */
    scrollTop: number;
    /** The scroll box's `clientHeight`. */
    viewportHeight: number;
    /** The pixels from the box's scroll origin to the first body row (the header, the ring room). */
    offset: number;
    /** The rows drawn beyond each edge of the view; `VIRTUAL_OVERSCAN` when not given. */
    overscan?: number;
    /** Indices drawn wherever they are: the tab stop, a row whose menu is open, a pending focus. */
    keep?: readonly number[];
}

/** The rows a windowed table draws: its main run and the segments, gaps included, in order. */
export interface VirtualWindow {
    /** The first index of the main run, the rows in view and the overscan. */
    start: number;
    /** The index after the main run's last row. */
    end: number;
    /** The body from top to bottom: gaps and runs of rows, kept rows included. */
    segments: VirtualSegment[];
}

/**
 * The rows a windowed table draws for a scroll position: every row whose box meets the view,
 * extended by the overscan on each side, plus every kept index, with a gap for each stretch that
 * is not drawn. A scroll position past the end is read as the furthest one the list allows. The
 * gaps and the rows together are always `count * rowHeight` tall, and no gap is 0 high.
 */
export function virtualWindow(input: VirtualWindowInput): VirtualWindow {
    const count = Math.max(0, Math.floor(input.count));
    if (count === 0) {
        return { start: 0, end: 0, segments: [] };
    }
    const height = input.rowHeight > 0 ? input.rowHeight : VIRTUAL_ESTIMATED_ROW_HEIGHT;
    const overscan = Math.max(0, Math.floor(input.overscan ?? VIRTUAL_OVERSCAN));
    const viewport = Math.max(0, input.viewportHeight);
    const furthest = Math.max(0, input.offset + count * height - viewport);
    const top = Math.min(Math.max(0, input.scrollTop), furthest);
    const first = Math.floor((top - input.offset) / height);
    const after = Math.ceil((top + viewport - input.offset) / height);
    const start = clamp(first - overscan, 0, count);
    const end = clamp(Math.max(after, first) + overscan, start, count);

    const runs: Array<[number, number]> = [];
    if (end > start) {
        runs.push([start, end]);
    }
    for (const index of input.keep ?? []) {
        if (Number.isInteger(index) && index >= 0 && index < count) {
            runs.push([index, index + 1]);
        }
    }
    runs.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const run of runs) {
        const last = merged[merged.length - 1];
        if (last !== undefined && run[0] <= last[1]) {
            last[1] = Math.max(last[1], run[1]);
        } else {
            merged.push([run[0], run[1]]);
        }
    }

    const segments: VirtualSegment[] = [];
    let at = 0;
    for (const [from, to] of merged) {
        if (from > at) {
            segments.push({ type: 'gap', height: (from - at) * height });
        }
        segments.push({ type: 'rows', start: from, end: to });
        at = to;
    }
    if (count > at) {
        segments.push({ type: 'gap', height: (count - at) * height });
    }
    return { start, end, segments };
}

/** The scrollTop that shows row `index` whole below a sticky header, moving as little as possible. */
export function scrollTopFor(input: {
    index: number;
    rowHeight: number;
    scrollTop: number;
    viewportHeight: number;
    offset: number;
    stickyHeight: number;
}): number {
    const top = input.offset + input.index * input.rowHeight;
    const bottom = top + input.rowHeight;
    if (top < input.scrollTop + input.stickyHeight) {
        return Math.max(0, top - input.stickyHeight);
    }
    if (bottom > input.scrollTop + input.viewportHeight) {
        return Math.max(0, bottom - input.viewportHeight);
    }
    return Math.max(0, input.scrollTop);
}

/** How many rows PageUp and PageDown move: the rows that fit under the sticky header, at least 1. */
export function pageRows(viewportHeight: number, stickyHeight: number, rowHeight: number): number {
    if (!(rowHeight > 0)) {
        return 1;
    }
    return Math.max(1, Math.floor((viewportHeight - stickyHeight) / rowHeight));
}

/** Whether a window reaches within `threshold` rows of the last row. */
export function reachesEnd(end: number, count: number, threshold: number): boolean {
    return count > 0 && end >= count - threshold;
}

/**
 * The `aria-rowcount` of a windowed table: the header row, the body rows (`rowCount` when the
 * caller knows the whole list is longer than the rows it has), the loading row while more are
 * loading, the totals row (`totals`, the row of one cell per column) and the footer row. Never
 * fewer than the rows that carry an index. The totals row's own index is the count less the
 * footer row, so it comes after every body row and before the footer.
 */
export function virtualRowCount(input: {
    rows: number;
    rowCount?: number;
    loadingMore: boolean;
    footer: boolean;
    totals?: boolean;
}): number {
    const indexed = input.rows + (input.loadingMore ? 1 : 0);
    const body = Math.max(input.rowCount ?? 0, indexed);
    return 1 + body + (input.totals ? 1 : 0) + (input.footer ? 1 : 0);
}

/** Whether measured head widths may be frozen: every width is a finite number above 0. */
export function frozenWidthsReady(widths: readonly number[]): boolean {
    return widths.length > 0 && widths.every((width) => Number.isFinite(width) && width > 0);
}

/**
 * The stop that takes a row's place when it leaves a windowed table's stops: the stop now at the
 * position it held among the previous stops (the number of previous stops drawn before it), else
 * the last. `leaving` is matched as text, so a key read back from an attribute finds a number key.
 * A row that was no stop counts the stops before it. `undefined` when no stop is left.
 */
export function refocusKeyAfterLeave<K extends string | number>(
    previousStops: readonly K[],
    previousDrawn: readonly K[],
    leaving: string | number,
    stops: readonly K[],
): K | undefined {
    if (stops.length === 0) {
        return undefined;
    }
    const text = String(leaving);
    const wereStops = new Set<K>(previousStops);
    let before = 0;
    for (const key of previousDrawn) {
        if (String(key) === text) {
            break;
        }
        if (wereStops.has(key)) {
            before++;
        }
    }
    return stops[Math.min(before, stops.length - 1)];
}

/**
 * The reserved indices a window draws: for a table whose window is computed over a `rowCount`
 * larger than the rows it has, the parts of the window's runs at or beyond `loaded`, the indices
 * that have no row yet and are drawn as placeholders. In order, each `start < end`.
 */
export function placeholderSpan(
    window: VirtualWindow,
    loaded: number,
): Array<{ start: number; end: number }> {
    const from = Math.max(0, Math.floor(loaded));
    const out: Array<{ start: number; end: number }> = [];
    for (const segment of window.segments) {
        if (segment.type === 'rows' && segment.end > from) {
            out.push({ start: Math.max(segment.start, from), end: segment.end });
        }
    }
    return out;
}

function clamp(value: number, low: number, high: number): number {
    return Math.min(Math.max(value, low), high);
}
