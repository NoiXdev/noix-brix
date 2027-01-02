/**
 * The maths of the timeline rows: rows of one day's time, each with a window it is open in and
 * blocks that move and resize inside it. A time travels as the time picker's `'HH:MM'` on a 24-hour
 * clock (`'24:00'` is the end of the day and is read as an end only); the maths works in minutes
 * from midnight and writes the result back as `'HH:MM'`. Nothing here reads a document, a zone or a
 * locale: a time of day is the same string in every language, as the time picker's value is.
 *
 * Every move is clamped to a row's window and snapped to the step: a block never leaves its row's
 * window, and a block moved to another row lands only in a row whose window can hold its length
 * (`timelineRowPlace`, `timelineCarryStep`).
 *
 * The lane assignment (`timelineLanes`) knows nothing of rows or time strings: it takes anything
 * with a numeric start and end, so another family that stacks overlapping spans can share it.
 *
 * OVER SEVERAL DAYS a time is an instant instead (an ISO string with an offset, or epoch ms), read
 * in a zone, as the availability grid reads one. The axis is then the grid's run of hours
 * (`timelineRunAxis`, core's `availabilityRunAxis`), and a place is in real minutes from the run's
 * start (`timelineRunSpan`), so every move, clamp and lane above works on it unchanged and a block
 * is written back with `availabilityInstant`. A component draws one form (`timelineForm`).
 */
import { availabilityRunAxis, type AvailabilityAxis } from './availabilityGrid';

/** A time as a row or a block gives it: `'HH:MM'`, or an instant (ISO with an offset, epoch ms). */
export type TimelineTime = string | number;

/** The form a component's times are in: one unnamed day's `'HH:MM'`, or instants. */
export type TimelineForm = 'clock' | 'instant';

/** A span of minutes from midnight; `end` is after `start`. */
export interface TimelineSpan {
    start: number;
    end: number;
}

/** A row as the maths reads it: its id and its window in minutes. */
export interface TimelineRowWindow {
    id: string;
    window: TimelineSpan;
}

/** A block's place: its row and its span in minutes. */
export interface TimelinePlace extends TimelineSpan {
    rowId: string;
}

/** The step a move snaps to when none is given, or the given one cannot be used: 15 minutes. */
export const TIMELINE_ROWS_STEP = 15;

/** The minutes of a day: `'24:00'`, the latest end. */
const DAY = 24 * 60;

const CLOCK = /^(\d{1,2}):(\d{2})$/;

/**
 * Minutes from midnight of an `'HH:MM'` time, or `null` for anything else. `'24:00'` is read as
 * 1440, the end of the day; any other hour past 23 and a minute past 59 are refused.
 */
export function timelineMinutes(time: unknown): number | null {
    if (typeof time !== 'string') return null;
    const match = CLOCK.exec(time.trim());
    if (!match) return null;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (minute > 59) return null;
    if (hour === 24 && minute === 0) return DAY;
    if (hour > 23) return null;
    return hour * 60 + minute;
}

/** Minutes from midnight as `'HH:MM'`; 1440 is `'24:00'`. Clamped to the day, rounded. */
export function timelineClock(minutes: number): string {
    const whole = Math.max(0, Math.min(DAY, Math.round(minutes)));
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`;
}

/**
 * A span read from two `'HH:MM'` times, or `null` when either is unreadable or the end is not after
 * the start.
 */
export function timelineSpan(start: unknown, end: unknown): TimelineSpan | null {
    const from = timelineMinutes(start);
    const to = timelineMinutes(end);
    if (from === null || to === null || to <= from) return null;
    return { start: from, end: to };
}

/** The step to snap to: a whole number of minutes from 1 to 1440, else `TIMELINE_ROWS_STEP`. */
export function timelineStep(given?: number): number {
    return Number.isInteger(given) && given! > 0 && given! <= DAY ? given! : TIMELINE_ROWS_STEP;
}

/** `minutes` snapped to the nearest multiple of `step`. */
export function timelineSnap(minutes: number, step: number): number {
    const safe = timelineStep(step);
    return Math.round(minutes / safe) * safe;
}

/** Whether a window can hold a span of `length` minutes. */
export function timelineFits(window: TimelineSpan, length: number): boolean {
    return window.end - window.start >= length;
}

/**
 * A span moved into a window, its length kept: pushed in from whichever side it overhangs. A span
 * longer than the window is cut to the window, which is the only change to a length it makes.
 */
export function timelineClamp(span: TimelineSpan, window: TimelineSpan): TimelineSpan {
    const length = span.end - span.start;
    if (length >= window.end - window.start) return { start: window.start, end: window.end };
    const start = Math.max(window.start, Math.min(window.end - length, span.start));
    return { start, end: start + length };
}

/**
 * The shown axis: `given` when it reads as a span, else the whole hours round every row's window
 * (the earliest start rounded down, the latest end rounded up), else 08:00 to 18:00 when there is
 * no row.
 */
export function timelineAxis(
    rows: readonly TimelineRowWindow[],
    given?: TimelineSpan | null,
): TimelineSpan {
    if (given && Number.isFinite(given.start) && Number.isFinite(given.end)) {
        if (given.end > given.start) return { start: given.start, end: given.end };
    }
    if (rows.length === 0) return { start: 8 * 60, end: 18 * 60 };
    let start = DAY;
    let end = 0;
    for (const row of rows) {
        start = Math.min(start, row.window.start);
        end = Math.max(end, row.window.end);
    }
    return { start: Math.floor(start / 60) * 60, end: Math.min(DAY, Math.ceil(end / 60) * 60) };
}

/** Every whole hour on the axis, its ends included, in minutes. */
export function timelineHourMarks(axis: TimelineSpan): number[] {
    const marks: number[] = [];
    for (let at = Math.ceil(axis.start / 60) * 60; at <= axis.end; at += 60) marks.push(at);
    return marks;
}

/** Where a time stands on the axis, as a share from 0 to 1 of its length. */
export function timelineShare(minutes: number, axis: TimelineSpan): number {
    const length = axis.end - axis.start;
    if (!(length > 0)) return 0;
    return Math.max(0, Math.min(1, (minutes - axis.start) / length));
}

/**
 * Lanes for spans that overlap: each span's lane (0 first) and how many lanes there are. Spans
 * are taken by start, a longer one first on a tie, then in the order given, and each goes into the
 * first lane whose last span has ended by its start, so two spans that only touch share a lane. The
 * result is the fewest lanes the spans need. `key` names a span in the result (its index by
 * default); a span whose start or end is not a finite number, or whose end is not after its start,
 * is given lane 0 and takes no room.
 */
export function timelineLanes<T extends { start: number; end: number }>(
    spans: readonly T[],
    key: (span: T, index: number) => string = (_, index) => String(index),
): { lanes: Map<string, number>; count: number } {
    const lanes = new Map<string, number>();
    const order = spans
        .map((span, index) => ({ span, index, name: key(span, index) }))
        .filter(({ span, name }) => {
            const usable =
                Number.isFinite(span.start) && Number.isFinite(span.end) && span.end > span.start;
            if (!usable) lanes.set(name, 0);
            return usable;
        })
        .sort(
            (a, b) =>
                a.span.start - b.span.start ||
                b.span.end - b.span.start - (a.span.end - a.span.start) ||
                a.index - b.index,
        );
    const ends: number[] = [];
    for (const { span, name } of order) {
        let lane = ends.findIndex((end) => end <= span.start);
        if (lane === -1) {
            lane = ends.length;
            ends.push(span.end);
        } else {
            ends[lane] = span.end;
        }
        lanes.set(name, lane);
    }
    return { lanes, count: Math.max(1, ends.length) };
}

/**
 * The lane a moving span takes among spans that keep their lanes: the lowest lane in which it
 * overlaps none of them (two spans that only touch do not overlap). A carried block takes it, so
 * the blocks around it stay where they are at rest while it moves; the lanes are worked out anew
 * with `timelineLanes` once the move is settled. A placed span that is not usable takes no room.
 */
export function timelineFreeLane(
    placed: readonly { start: number; end: number; lane: number }[],
    span: { start: number; end: number },
): number {
    const taken = new Set(
        placed
            .filter(
                (other) =>
                    Number.isFinite(other.start) &&
                    Number.isFinite(other.end) &&
                    other.end > other.start &&
                    other.start < span.end &&
                    span.start < other.end,
            )
            .map((other) => other.lane),
    );
    let lane = 0;
    while (taken.has(lane)) lane += 1;
    return lane;
}

/**
 * The stretch of time a block's hit area may take, for a hit area wider than a narrow block: the
 * block's row window, cut halfway across the gap to the nearest block before and after it in the
 * same lane, so of two neighbours the nearer one takes a press in the empty time between them, and
 * no hit area reaches a neighbour or leaves the window. It always holds the block itself. Spans in
 * other lanes, spans that are not usable and spans that overlap it are left out.
 */
export function timelineHitBounds(
    placed: readonly { start: number; end: number; lane: number }[],
    span: { start: number; end: number; lane: number },
    window: TimelineSpan,
): TimelineSpan {
    let before = window.start;
    let after = window.end;
    for (const other of placed) {
        if (other === span || other.lane !== span.lane) continue;
        if (!Number.isFinite(other.start) || !Number.isFinite(other.end)) continue;
        if (!(other.end > other.start)) continue;
        if (other.end <= span.start) before = Math.max(before, (other.end + span.start) / 2);
        else if (other.start >= span.end) after = Math.min(after, (span.end + other.start) / 2);
    }
    return { start: Math.min(before, span.start), end: Math.max(after, span.end) };
}

/** What a pointer drag changes: the whole block, its start or its end. */
export type TimelineDragKind = 'move' | 'start' | 'end';

/**
 * A span after a pointer drag of `delta` minutes, snapped to `step` and clamped to `window`. A move
 * keeps the length; an edge moves alone and never comes closer than one step to the other (or the
 * span's own length, when that is shorter). A `delta` under half a step moves nothing: the span comes
 * back as it was, neither snapped nor clamped, also where it starts off the step or reaches past the
 * window.
 */
export function timelineDrag(
    span: TimelineSpan,
    kind: TimelineDragKind,
    delta: number,
    window: TimelineSpan,
    step: number,
): TimelineSpan {
    const safe = timelineStep(step);
    const shortest = Math.min(safe, span.end - span.start);
    const shift = Number.isFinite(delta) ? delta : 0;
    if (Math.abs(shift) < safe / 2) return { start: span.start, end: span.end };
    if (kind === 'start') {
        const start = timelineSnap(span.start + shift, safe);
        return {
            start: Math.max(window.start, Math.min(span.end - shortest, start)),
            end: span.end,
        };
    }
    if (kind === 'end') {
        const end = timelineSnap(span.end + shift, safe);
        return {
            start: span.start,
            end: Math.min(window.end, Math.max(span.start + shortest, end)),
        };
    }
    const moved = timelineSnap(span.start + shift, safe);
    return timelineClamp({ start: moved, end: moved + (span.end - span.start) }, window);
}

/**
 * Where a block lands when a pointer carries it over `targetRowId`: in that row when its window can
 * hold the block's length, else in the row it is in now (`place.rowId`), clamped to that row's
 * window either way. A row it does not know is no target.
 */
export function timelineRowPlace(
    rows: readonly TimelineRowWindow[],
    place: TimelinePlace,
    targetRowId: string | null,
): TimelinePlace {
    const length = place.end - place.start;
    const target = rows.find((row) => row.id === targetRowId);
    const own = rows.find((row) => row.id === place.rowId);
    const row = target && timelineFits(target.window, length) ? target : own;
    if (!row) return place;
    return { rowId: row.id, ...timelineClamp(place, row.window) };
}

/**
 * A key of a keyboard carry: a step earlier or later (the whole block), the end a step earlier or
 * later, or a row up or down.
 */
export type TimelineCarryKey =
    'earlier' | 'later' | 'end-earlier' | 'end-later' | 'row-up' | 'row-down';

/**
 * The carry key a key press is, or `null`: ArrowLeft and ArrowRight move a step in the reading
 * direction (`rtl` turns them), with Shift they move the end, and ArrowUp and ArrowDown change the
 * row. An arrow with Alt, Ctrl or Meta, Shift with Up or Down, and every other key are `null`.
 */
export function timelineCarryKey(
    event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,
    rtl: boolean,
): TimelineCarryKey | null {
    if (event.altKey || event.ctrlKey || event.metaKey) return null;
    switch (event.key) {
        case 'ArrowUp':
            return event.shiftKey ? null : 'row-up';
        case 'ArrowDown':
            return event.shiftKey ? null : 'row-down';
        case 'ArrowLeft':
        case 'ArrowRight': {
            const later = (event.key === 'ArrowRight') !== rtl;
            if (event.shiftKey) return later ? 'end-later' : 'end-earlier';
            return later ? 'later' : 'earlier';
        }
        default:
            return null;
    }
}

/**
 * The place a carry key moves a block to, clamped. A step moves the start to the next multiple of
 * `step` either way (a block off the step snaps onto it first) and keeps the length, inside the
 * row's window; an end step moves the end the same way, never closer than one step to the start
 * (or the length the block has, when shorter) and never past the window. A row key goes to the
 * nearest row that way whose window can hold the block's length, skipping rows that cannot, the
 * span clamped into its window; with none that way the place is unchanged. The place is returned
 * as it was when nothing moves.
 */
export function timelineCarryStep(
    rows: readonly TimelineRowWindow[],
    place: TimelinePlace,
    key: TimelineCarryKey,
    step: number,
): TimelinePlace {
    const safe = timelineStep(step);
    const at = rows.findIndex((row) => row.id === place.rowId);
    if (at === -1) return place;
    const window = rows[at]!.window;
    const length = place.end - place.start;
    switch (key) {
        case 'later':
        case 'earlier': {
            const start =
                key === 'later'
                    ? Math.floor(place.start / safe) * safe + safe
                    : Math.ceil(place.start / safe) * safe - safe;
            const next = timelineClamp({ start, end: start + length }, window);
            return next.start === place.start ? place : { rowId: place.rowId, ...next };
        }
        case 'end-later':
        case 'end-earlier': {
            const shortest = Math.min(safe, length);
            const wanted =
                key === 'end-later'
                    ? Math.floor(place.end / safe) * safe + safe
                    : Math.ceil(place.end / safe) * safe - safe;
            const end = Math.min(window.end, Math.max(place.start + shortest, wanted));
            return end === place.end ? place : { ...place, end };
        }
        case 'row-up':
        case 'row-down': {
            const by = key === 'row-down' ? 1 : -1;
            for (let index = at + by; index >= 0 && index < rows.length; index += by) {
                const row = rows[index]!;
                if (timelineFits(row.window, length)) {
                    return { rowId: row.id, ...timelineClamp(place, row.window) };
                }
            }
            return place;
        }
    }
}

/** A block as the focus moves through them: its id, its row and its start. */
export interface TimelineFocusBlock {
    id: string;
    rowId: string;
    start: number;
}

/** A key that moves the focus between blocks while none is carried. */
export type TimelineFocusKey = 'previous' | 'next' | 'up' | 'down' | 'first' | 'last';

/**
 * The focus key a key press is, or `null`: ArrowLeft and ArrowRight in the reading direction,
 * ArrowUp and ArrowDown, Home and End; with Alt, Ctrl, Meta or Shift it is `null`.
 */
export function timelineFocusKey(
    event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,
    rtl: boolean,
): TimelineFocusKey | null {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
    switch (event.key) {
        case 'ArrowLeft':
            return rtl ? 'next' : 'previous';
        case 'ArrowRight':
            return rtl ? 'previous' : 'next';
        case 'ArrowUp':
            return 'up';
        case 'ArrowDown':
            return 'down';
        case 'Home':
            return 'first';
        case 'End':
            return 'last';
        default:
            return null;
    }
}

/**
 * The block the focus moves to from `id`, clamped: `previous` and `next` the block before or after
 * it in its row (by start, then in the order given), `first` and `last` its row's first and last,
 * and `up` and `down` the nearest row that way holding a block, at the block whose start is
 * closest to this one's (the earlier on a tie). `id` itself at an end, and `null` when `id` is no
 * block. `rowIds` is the rows' order.
 */
export function timelineFocusMove(
    rowIds: readonly string[],
    blocks: readonly TimelineFocusBlock[],
    id: string,
    key: TimelineFocusKey,
): string | null {
    const from = blocks.find((block) => block.id === id);
    if (!from) return null;
    const inRow = (rowId: string) =>
        blocks
            .map((block, index) => ({ block, index }))
            .filter(({ block }) => block.rowId === rowId)
            .sort((a, b) => a.block.start - b.block.start || a.index - b.index)
            .map(({ block }) => block);
    const own = inRow(from.rowId);
    const at = own.findIndex((block) => block.id === id);
    switch (key) {
        case 'previous':
            return own[Math.max(0, at - 1)]!.id;
        case 'next':
            return own[Math.min(own.length - 1, at + 1)]!.id;
        case 'first':
            return own[0]!.id;
        case 'last':
            return own[own.length - 1]!.id;
        case 'up':
        case 'down': {
            const by = key === 'down' ? 1 : -1;
            const row = rowIds.indexOf(from.rowId);
            for (let index = row + by; index >= 0 && index < rowIds.length; index += by) {
                const there = inRow(rowIds[index]!);
                if (there.length === 0) continue;
                let best = there[0]!;
                for (const block of there) {
                    if (Math.abs(block.start - from.start) < Math.abs(best.start - from.start)) {
                        best = block;
                    }
                }
                return best.id;
            }
            return id;
        }
    }
}

/** The words a block is named and announced by: its title, its row's label and its two times. */
export interface TimelineWords {
    title: string;
    row: string;
    start: string;
    end: string;
}

/** The words of a block at a place, its times as `'HH:MM'`. */
export function timelineWords(title: string, row: string, span: TimelineSpan): TimelineWords {
    return { title, row, start: timelineClock(span.start), end: timelineClock(span.end) };
}

const MINUTE = 60_000;

/** An instant as epoch ms, or `NaN`: a number as it is, a string that is no `'HH:MM'` through `Date`. */
function instantMs(value: unknown): number {
    if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
    if (typeof value !== 'string' || timelineMinutes(value) !== null) return Number.NaN;
    return new Date(value).getTime();
}

/**
 * The form a time is in, as the first time a component is given decides it for all of them: an
 * `'HH:MM'` (or nothing that reads) is `'clock'`, a number or a string `Date` reads is `'instant'`.
 */
export function timelineForm(first: unknown): TimelineForm {
    return Number.isFinite(instantMs(first)) ? 'instant' : 'clock';
}

/**
 * Whether any of `times` is in the other form than `form`: an instant among `'HH:MM'` times, or an
 * `'HH:MM'` among instants. Such a time does not read, so a component warns of it in development.
 */
export function timelineMixed(form: TimelineForm, times: readonly unknown[]): boolean {
    return times.some((time) =>
        form === 'clock' ? timelineForm(time) === 'instant' : timelineMinutes(time) !== null,
    );
}

/**
 * The run of hours the rows show over several days: `given` when both its ends read as instants
 * and it ends after it starts, else from the earliest window's start to the latest window's end,
 * out to whole hours in `timeZone` (core's `availabilityRunAxis`). A window that does not read
 * takes no part; with none that reads, the run is from 08:00 to 18:00 today.
 */
export function timelineRunAxis(
    windows: readonly { start: unknown; end: unknown }[],
    given: { start: unknown; end: unknown } | null | undefined,
    timeZone?: string,
): AvailabilityAxis {
    const from = instantMs(given?.start);
    const to = instantMs(given?.end);
    if (Number.isFinite(from) && Number.isFinite(to) && to > from) {
        return availabilityRunAxis(from, to, timeZone);
    }
    let start = Number.POSITIVE_INFINITY;
    let end = Number.NEGATIVE_INFINITY;
    for (const window of windows) {
        const a = instantMs(window.start);
        const b = instantMs(window.end);
        if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) continue;
        start = Math.min(start, a);
        end = Math.max(end, b);
    }
    return availabilityRunAxis(start, end, timeZone);
}

/**
 * A span read from two instants as real minutes from the run's start, or `null` when either does
 * not read or the end is not after the start. A span outside the run keeps its minutes (before the
 * run they are negative).
 */
export function timelineRunSpan(
    axis: AvailabilityAxis,
    start: unknown,
    end: unknown,
): TimelineSpan | null {
    const a = instantMs(start);
    const b = instantMs(end);
    const origin = axis.bounds[0]?.[0];
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a || origin === undefined) return null;
    return { start: (a - origin) / MINUTE, end: (b - origin) / MINUTE };
}
