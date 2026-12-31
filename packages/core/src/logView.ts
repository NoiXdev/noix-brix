import { stripAnsi, type AnsiSegment } from './ansi';

/**
 * The arithmetic of a long log, framework-free, for the log viewer of both component packages:
 * which rows of a fixed-height list are in view, and where a plain-text search hits.
 */

const prefixSums = new WeakMap<readonly number[], Float64Array>();

/** The running sums of `heights`, computed once per array: a new array is a new list. */
function sumsOf(heights: readonly number[]): Float64Array {
    let sums = prefixSums.get(heights);
    if (!sums) {
        sums = new Float64Array(heights.length + 1);
        for (let i = 0; i < heights.length; i++) sums[i + 1] = sums[i]! + heights[i]!;
        prefixSums.set(heights, sums);
    }
    return sums;
}

/** The first index whose row ends below `offset`. */
function rowAt(sums: Float64Array, offset: number): number {
    let low = 0;
    let high = sums.length - 2;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (sums[mid + 1]! <= offset) low = mid + 1;
        else high = mid;
    }
    return low;
}

/**
 * The rows of a list of fixed row heights to mount for a scroll position: from `first` to `last`
 * (inclusive), the rows that meet the viewport plus `overscan` on either side, with `before` and
 * `after` the heights of the spacers that stand for the rows left out. The running sums are kept
 * per `heights` array, so pass the same array while the list is unchanged and a new one when it
 * changes (an appended list is a new array). An empty list answers `last` -1 and no spacers.
 */
export function logWindow(options: {
    heights: readonly number[];
    scrollTop: number;
    viewport: number;
    overscan: number;
}): { first: number; last: number; before: number; after: number } {
    const { heights, overscan } = options;
    if (heights.length === 0) return { first: 0, last: -1, before: 0, after: 0 };
    const sums = sumsOf(heights);
    const total = sums[heights.length]!;
    const top = Math.min(Math.max(0, options.scrollTop), total);
    const bottom = Math.min(total, top + Math.max(0, options.viewport));
    const first = Math.max(0, rowAt(sums, top) - overscan);
    const last = Math.min(heights.length - 1, rowAt(sums, Math.max(top, bottom - 1)) + overscan);
    return { first, last, before: sums[first]!, after: total - sums[last + 1]! };
}

/** Where row `index` starts in a list of fixed row heights, from the same running sums. */
export function logRowOffset(heights: readonly number[], index: number): number {
    const sums = sumsOf(heights);
    return sums[Math.min(Math.max(0, index), heights.length)]!;
}

/**
 * Lower case that keeps every offset: the whole text at once where that keeps its length (nearly
 * always), else unit by unit, a unit whose lower case is longer (`İ`) kept as it is. Not the
 * runtime's locale: a search reads the same on every machine.
 */
function fold(text: string): string {
    const lower = text.toLowerCase();
    if (lower.length === text.length) return lower;
    let out = '';
    for (const unit of text.split('')) {
        const folded = unit.toLowerCase();
        out += folded.length === 1 ? folded : unit;
    }
    return out;
}

/**
 * Every place `query` occurs in `texts`, case-insensitively and as plain text (no pattern
 * syntax), in reading order: the line's index and the hit's start and end in that line. An empty
 * query hits nothing; hits in one line do not overlap. The fold is locale-free, so a line that
 * holds `İ` is still searched without case. At most `limit` hits are returned, the first ones:
 * a list that holds exactly `limit` may have been cut there.
 */
export function logSearch(
    texts: readonly string[],
    query: string,
    limit = Infinity,
): { line: number; start: number; end: number }[] {
    const hits: { line: number; start: number; end: number }[] = [];
    if (query === '') return hits;
    const target = fold(query);
    for (let line = 0; line < texts.length && hits.length < limit; line++) {
        const source = fold(texts[line]!);
        let from = 0;
        while (hits.length < limit) {
            const start = source.indexOf(target, from);
            if (start < 0) break;
            hits.push({ line, start, end: start + target.length });
            from = start + target.length;
        }
    }
    return hits;
}

/** A piece of a log line as it is drawn: a run of one look, inside a search hit or not. */
export interface LogPiece {
    text: string;
    role?: AnsiSegment['role'];
    bold?: boolean;
    underline?: boolean;
    /** Inside a search hit. A hit's text takes the code ink, so a piece in a hit carries no role. */
    hit?: boolean;
    /** Inside the current hit; set on every piece of it. */
    current?: boolean;
    /** The first piece of a hit, which the hit's element is keyed on. */
    start?: number;
}

/**
 * Cuts a line's segments (one plain segment for a line without ANSI) at its search hits, given as
 * `[start, end]` offsets into the plain text, in order and not overlapping. `current` is the start
 * offset of the current hit in this line, or -1. A piece inside a hit drops its role, never its
 * weight or underline.
 */
export function logPieces(
    segments: readonly AnsiSegment[],
    hits: readonly (readonly [number, number])[],
    current = -1,
): LogPiece[] {
    const pieces: LogPiece[] = [];
    let offset = 0;
    let h = 0;
    for (const segment of segments) {
        let at = 0;
        while (at < segment.text.length) {
            const position = offset + at;
            while (h < hits.length && hits[h]![1] <= position) h++;
            const hit = hits[h];
            const inside = hit !== undefined && hit[0] <= position;
            const stop = inside
                ? Math.min(segment.text.length, hit[1] - offset)
                : Math.min(segment.text.length, hit ? hit[0] - offset : segment.text.length);
            const piece: LogPiece = { text: segment.text.slice(at, stop) };
            if (segment.role && !inside) piece.role = segment.role;
            if (segment.bold) piece.bold = true;
            if (segment.underline) piece.underline = true;
            if (inside) {
                piece.hit = true;
                piece.start = hit[0];
                if (hit[0] === current) piece.current = true;
            }
            pieces.push(piece);
            at = stop;
        }
        offset += segment.text.length;
    }
    return pieces;
}

/**
 * A log line's tone, drawn as a syntax role on the code surface. `info` is for a line that is
 * neither good nor bad news, such as one that says something changed. The level word is the
 * caller's.
 */
export type LogTone = 'info' | 'success' | 'warning' | 'danger' | 'muted';

/** When a line happened: a `Date`, epoch milliseconds or a string `Date` can read. */
export type LogTime = Date | number | string;

/** One entry of a log: plain text, a line with a tone and a time, or a heading. */
export type LogLine =
    | string
    | { text: string; tone?: LogTone; timestamp?: LogTime }
    | { kind: 'heading'; text: string; timestamp?: LogTime };

/** A line's text as written, ANSI codes included. */
export function logLineText(line: LogLine): string {
    return typeof line === 'string' ? line : line.text;
}

/** Whether an entry is a heading. */
export function isLogHeading(
    line: LogLine,
): line is { kind: 'heading'; text: string; timestamp?: LogTime } {
    return typeof line === 'object' && 'kind' in line && line.kind === 'heading';
}

/** A line's time, or `undefined`. */
export function logLineTime(line: LogLine): LogTime | undefined {
    return typeof line === 'string' ? undefined : line.timestamp;
}

const timeFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * A time as `HH:mm:ss` in 24 hours, in `locale` and `timeZone` (the runtime's when not given, and
 * when the runtime does not know the one given). A string `Date` cannot read is printed as it was
 * given.
 */
export function formatLogTime(
    value: LogTime,
    options: { locale?: string; timeZone?: string } = {},
): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const key = `${options.locale ?? ''}|${options.timeZone ?? ''}`;
    let format = timeFormats.get(key);
    if (!format) {
        const make = (timeZone: string | undefined) =>
            new Intl.DateTimeFormat(options.locale, {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
                timeZone,
            });
        try {
            format = make(options.timeZone);
        } catch (error) {
            // An unknown zone is a prop's mistake, not a reason to draw nothing.
            if (!(error instanceof RangeError) || options.timeZone === undefined) throw error;
            format = make(undefined);
        }
        timeFormats.set(key, format);
    }
    return format.format(date);
}

/**
 * Every line's plain text joined with `\n`, ANSI codes and stray controls removed (`stripAnsi`):
 * what copy all and download write. Neither line numbers nor times are written.
 */
export function logPlainText(lines: readonly LogLine[]): string {
    return lines.map((line) => stripAnsi(logLineText(line))).join('\n');
}
