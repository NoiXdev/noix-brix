/**
 * The availability grid's time axis and its range, framework-free, so that both component
 * packages draw, move and count alike.
 *
 * THE AXIS is the shown days laid end to end, each from its first shown hour to its last, counted
 * in minutes from the first day's first hour. Within a day it counts real minutes, both ways: a
 * span is drawn as long as it lasts, a position is written back as the instant that many real
 * minutes after the day's first shown hour, and an hour's label stands at the real minute its wall
 * hour starts (`availabilityHourMarks`). A day the clocks change on keeps its drawn length: a short
 * day ends early (nothing is drawn or placed past its real end), and a long one is cut at its last
 * drawn minute. A range may run from one day into the next only when the shown hours meet at
 * midnight (`[0, 24]`, `continuous`); otherwise every move stays inside the day the range starts
 * on.
 */
import {
    addDays,
    calendarDate,
    calendarSnap,
    zonedDay,
    zonedInstant,
    zonedMinutes,
} from './calendarView';
import { addMonths } from './monthGrid';
import { instantToWall, isTimeZone } from './zonedTime';

const MINUTE = 60_000;

/** Whose calendar a row shows: its blocks, or one of three reasons it shows none. */
export type AvailabilityAccess = 'shown' | 'no-permission' | 'loading' | 'error';

/** What a block of busy time is: busy (the default), held only tentatively, or away. */
export type AvailabilityBlockKind = 'busy' | 'tentative' | 'out-of-office';

/** A span of time as the caller gives it: ISO strings with an offset, or epoch ms. */
export interface AvailabilitySpan {
    start: string | number;
    end: string | number;
}

/** A block of a row, as the axis reads it. */
export interface AvailabilityBlockLike extends AvailabilitySpan {
    kind?: AvailabilityBlockKind;
    title?: string;
}

/**
 * A span a row is closed for: drawn as a band in the row's background, under its blocks. It is not
 * a block: it does not make the row busy over a range and is never marked as a conflict. A press
 * on it places nothing and creates nothing.
 */
export interface AvailabilityClosure extends AvailabilitySpan {
    /** Read in the row's cell and the band's tooltip, never printed on the band. */
    label?: string;
}

/** A row, as the summary and the cell's words read it. */
export interface AvailabilityRowLike {
    id: string;
    access?: AvailabilityAccess;
    blocks?: readonly AvailabilityBlockLike[];
    workingHours?: readonly AvailabilitySpan[];
    closures?: readonly AvailabilityClosure[];
}

/** The shown days and hours, laid end to end. */
export interface AvailabilityAxis {
    /** The shown days, 'YYYY-MM-DD', in order. */
    readonly days: readonly string[];
    /** The first shown minute of each day, after midnight. */
    readonly first: number;
    /** The last shown minute of each day, after midnight (1440 is the next midnight). */
    readonly last: number;
    /** The minutes one day shows. */
    readonly span: number;
    /** The minutes the axis shows. */
    readonly total: number;
    /** Whether the hours meet at midnight, so a range may run into the next day. */
    readonly continuous: boolean;
    /** The zone every time is read in; `undefined` for the runtime's own. */
    readonly timeZone: string | undefined;
}

/** A range on the axis, in minutes from its start. */
export interface AvailabilityAxisRange {
    start: number;
    end: number;
}

/** A piece of a span on the axis, in minutes from its start. */
export interface AvailabilityPiece {
    from: number;
    to: number;
}

function msOf(value: string | number): number {
    if (typeof value === 'number') return value;
    return new Date(value).getTime();
}

/** Hours read as `[start, end]`, whole hours with 0 ≤ start < end ≤ 24; else 07:00 to 19:00. */
function readHours(hours: readonly [number, number] | undefined): [number, number] {
    const [start, end] = hours ?? [];
    if (
        Number.isInteger(start) &&
        Number.isInteger(end) &&
        start! >= 0 &&
        end! <= 24 &&
        start! < end!
    ) {
        return [start!, end!];
    }
    return [7, 19];
}

/**
 * The axis of `days` days (1 to 7; anything else is read as the nearest) from `date`, each from
 * `hours[0]` to `hours[1]` (whole hours, 07:00 to 19:00 when they cannot be drawn), in `timeZone`
 * (the runtime's own when none is given). `date` is read as the calendar view reads it.
 */
export function availabilityAxis(
    date: string,
    days: number,
    hours: readonly [number, number] | undefined,
    timeZone?: string,
): AvailabilityAxis {
    const day = calendarDate(date) ?? zonedDay(Date.now(), timeZone);
    const count = Number.isFinite(days) ? Math.min(7, Math.max(1, Math.round(days))) : 1;
    const [start, end] = readHours(hours);
    const span = (end - start) * 60;
    return Object.freeze({
        days: Object.freeze(Array.from({ length: count }, (_, i) => addDays(day, i))),
        first: start * 60,
        last: end * 60,
        span,
        total: span * count,
        continuous: start === 0 && end === 24,
        timeZone,
    });
}

/** `ms` as an ISO string with the offset `zone` has at that instant, to the minute. */
function isoAt(ms: number, zone: string | undefined): string {
    const whole = Math.round(ms / MINUTE) * MINUTE;
    const wall = instantToWall(new Date(whole).toISOString(), zone);
    if (!wall) return new Date(whole).toISOString();
    const [year = 0, month = 1, day = 1] = wall.date.split('-').map(Number);
    const [hour = 0, minute = 0] = wall.time.split(':').map(Number);
    const offset = Math.round((Date.UTC(year, month - 1, day, hour, minute) - whole) / MINUTE);
    const abs = Math.abs(offset);
    const two = (n: number) => String(n).padStart(2, '0');
    return `${wall.date}T${wall.time}:00${offset < 0 ? '-' : '+'}${two(Math.floor(abs / 60))}:${two(abs % 60)}`;
}

/** The instants (epoch ms) a day's shown hours start and end at. */
function dayBounds(axis: AvailabilityAxis, index: number): [number, number] {
    const day = axis.days[index]!;
    return [
        msOf(zonedInstant(day, axis.first, axis.timeZone)),
        msOf(zonedInstant(day, axis.last, axis.timeZone)),
    ];
}

/** The minutes of a day the axis draws: its shown hours, or fewer on a day the clocks skip an hour. */
function dayLength(axis: AvailabilityAxis, index: number): number {
    const [dayStart, dayEnd] = dayBounds(axis, index);
    return Math.min(axis.span, (dayEnd - dayStart) / MINUTE);
}

/** An hour's label in the head: the shown day it stands in, its place on the axis, its wall hour. */
export interface AvailabilityHourMark {
    day: number;
    at: number;
    hour: number;
}

/**
 * The hour labels of the axis: one for each wall hour of each shown day, at the real minute that
 * hour starts. An hour the clocks skip has none; on a day an hour comes twice, the label stands at
 * its first, and an hour past the day's last drawn minute has none.
 */
export function availabilityHourMarks(axis: AvailabilityAxis): AvailabilityHourMark[] {
    const marks: AvailabilityHourMark[] = [];
    axis.days.forEach((day, index) => {
        const [dayStart] = dayBounds(axis, index);
        const length = dayLength(axis, index);
        for (let hour = axis.first / 60; hour < axis.last / 60; hour += 1) {
            const instant = zonedInstant(day, hour * 60, axis.timeZone);
            if (zonedMinutes(instant, axis.timeZone) !== hour * 60) continue;
            const offset = (msOf(instant) - dayStart) / MINUTE;
            if (offset < 0 || offset >= length) continue;
            marks.push({ day: index, at: index * axis.span + offset, hour });
        }
    });
    return marks;
}

/**
 * A span's pieces on the axis: one per shown day it reaches, clipped to that day's shown hours.
 * Nothing for a span that cannot be read, that ends before it starts or that misses every day.
 */
export function availabilityPieces(
    axis: AvailabilityAxis,
    start: string | number,
    end: string | number,
): AvailabilityPiece[] {
    const from = msOf(start);
    const to = msOf(end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return [];
    const pieces: AvailabilityPiece[] = [];
    axis.days.forEach((_, index) => {
        const [dayStart, dayEnd] = dayBounds(axis, index);
        const a = Math.max(from, dayStart);
        const b = Math.min(to, dayEnd);
        if (b <= a) return;
        const offset = index * axis.span;
        const length = Math.min(axis.span, (dayEnd - dayStart) / MINUTE);
        const pieceFrom = Math.min(length, (a - dayStart) / MINUTE);
        const pieceTo = Math.min(length, (b - dayStart) / MINUTE);
        // A long day is cut at its last drawn minute: what falls past it is not drawn.
        if (pieceTo <= pieceFrom) return;
        pieces.push({ from: offset + pieceFrom, to: offset + pieceTo });
    });
    return pieces;
}

/**
 * The instant at a position on the axis, as an ISO string with the zone's offset then: that many
 * real minutes after its day's first shown hour, and no later than the day's real end. A `start`
 * on a day's boundary is the next day's first hour; an `end` there is the day before's last.
 */
export function availabilityInstant(
    axis: AvailabilityAxis,
    position: number,
    side: 'start' | 'end',
): string {
    return isoAt(instantAt(axis, position, side), axis.timeZone);
}

/** The instant (epoch ms) at a position on the axis: `availabilityInstant` before formatting. */
function instantAt(axis: AvailabilityAxis, position: number, side: 'start' | 'end'): number {
    const clamped = Math.min(axis.total, Math.max(0, position));
    let index = Math.floor(clamped / axis.span);
    if (side === 'end' && clamped > 0 && clamped % axis.span === 0) index -= 1;
    index = Math.min(axis.days.length - 1, Math.max(0, index));
    const [dayStart, dayEnd] = dayBounds(axis, index);
    return Math.min(dayEnd, dayStart + (clamped - index * axis.span) * MINUTE);
}

/**
 * The position of an instant on the axis, through the shown day it falls in (a `start` in
 * `[dayStart, dayEnd)`, an `end` in `(dayStart, dayEnd]`), as `availabilityPieces` places it: that
 * many real minutes into the day, no further than the day's last drawn minute. With the day's index
 * and whether it was cut there; `null` for an instant outside every shown day.
 */
function positionAt(
    axis: AvailabilityAxis,
    ms: number,
    side: 'start' | 'end',
): { position: number; index: number; cut: boolean } | null {
    for (let index = 0; index < axis.days.length; index += 1) {
        const [dayStart, dayEnd] = dayBounds(axis, index);
        const inside =
            side === 'start' ? ms >= dayStart && ms < dayEnd : ms > dayStart && ms <= dayEnd;
        if (!inside) continue;
        const offset = (ms - dayStart) / MINUTE;
        const length = dayLength(axis, index);
        return {
            position: index * axis.span + Math.min(length, offset),
            index,
            cut: offset > length,
        };
    }
    return null;
}

/**
 * A range on the axis: `null` when there is none, when it cannot be read, when it lies outside the
 * shown hours in part or whole, and, unless the axis is continuous, when it runs over two days.
 */
export function availabilityRange(
    axis: AvailabilityAxis,
    range: AvailabilitySpan | null | undefined,
): AvailabilityAxisRange | null {
    if (!range) return null;
    const from = msOf(range.start);
    const to = msOf(range.end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;
    // Each end through its own day, as the pieces are placed, so the range and the blocks agree.
    const start = positionAt(axis, from, 'start');
    const end = positionAt(axis, to, 'end');
    if (!start || !end || end.position <= start.position) return null;
    if (!axis.continuous && (start.index !== end.index || start.cut || end.cut)) return null;
    return { start: start.position, end: end.position };
}

/** The snap step: a divisor of 60 from 5 to 60, else 15 (the calendar's step rule). */
export function availabilitySnap(snap: number): number {
    return Number.isInteger(snap) && snap >= 5 && snap <= 60 && 60 % snap === 0 ? snap : 15;
}

/**
 * The part of the axis a range starting at `start` may use: the whole axis, or its day, each up to
 * the last day's real end.
 */
function segmentOf(axis: AvailabilityAxis, start: number): [number, number] {
    const lastDay = axis.days.length - 1;
    if (axis.continuous) return [0, lastDay * axis.span + dayLength(axis, lastDay)];
    const index = Math.min(lastDay, Math.max(0, Math.floor(start / axis.span)));
    return [index * axis.span, index * axis.span + dayLength(axis, index)];
}

/** An hour on from `value`, or back, onto the `snap` grid (an off-grid value goes no further). */
function paged(value: number, by: number, snap: number): number {
    return by > 0 ? Math.floor((value + 60) / snap) * snap : Math.ceil((value - 60) / snap) * snap;
}

/** The next point of the `snap` grid from `value` in direction `by` (an off-grid value goes to its neighbour). */
function stepped(value: number, by: number, snap: number): number {
    return by > 0 ? Math.floor(value / snap) * snap + snap : Math.ceil(value / snap) * snap - snap;
}

/** A key a handle takes, as a move: a snap or an hour either way, or an end. */
export type AvailabilityKey = 'step-back' | 'step-on' | 'page-back' | 'page-on' | 'first' | 'last';

/**
 * A range after a key on one of its handles. `time` moves the whole range and keeps its length;
 * `length` moves its end, never under one `snap` from the start. Both clamp at the shown hours (at
 * the range's day unless the axis is continuous): at an end nothing moves.
 */
export function availabilityKeyMove(
    axis: AvailabilityAxis,
    range: AvailabilityAxisRange,
    handle: 'time' | 'length',
    key: AvailabilityKey,
    givenSnap: number,
): AvailabilityAxisRange {
    const snap = availabilitySnap(givenSnap);
    const direction = key === 'step-back' || key === 'page-back' || key === 'first' ? -1 : 1;
    if (axis.continuous) {
        return inRealTime(axis, range, direction, handle === 'time', snap, (real, high) =>
            keyMoveIn(real, 0, high, handle, key, snap),
        );
    }
    const [low, high] = segmentOf(axis, range.start);
    return keyMoveIn(range, low, high, handle, key, snap);
}

function keyMoveIn(
    range: AvailabilityAxisRange,
    low: number,
    high: number,
    handle: 'time' | 'length',
    key: AvailabilityKey,
    snap: number,
): AvailabilityAxisRange {
    if (handle === 'time') {
        const length = Math.min(range.end - range.start, high - low);
        const latest = high - length;
        const wanted =
            key === 'first'
                ? low
                : key === 'last'
                  ? latest
                  : key === 'page-on' || key === 'page-back'
                    ? paged(range.start, key === 'page-on' ? 1 : -1, snap)
                    : stepped(range.start, key === 'step-on' ? 1 : -1, snap);
        const start = Math.min(latest, Math.max(low, wanted));
        return { start, end: start + length };
    }
    const shortest = range.start + snap;
    const wanted =
        key === 'first'
            ? shortest
            : key === 'last'
              ? high
              : key === 'page-on' || key === 'page-back'
                ? paged(range.end, key === 'page-on' ? 1 : -1, snap)
                : stepped(range.end, key === 'step-on' ? 1 : -1, snap);
    return { start: range.start, end: Math.min(high, Math.max(shortest, wanted)) };
}

/**
 * A range dragged `by` minutes: `move` takes the whole range, `start` and `end` one edge alone.
 * The moved edge lands on the `snap` grid, never past the other edge less a snap, and the range
 * stays inside the shown hours (inside its day unless the axis is continuous).
 */
export function availabilityDrag(
    axis: AvailabilityAxis,
    range: AvailabilityAxisRange,
    kind: 'move' | 'start' | 'end',
    by: number,
    givenSnap: number,
): AvailabilityAxisRange {
    const snap = availabilitySnap(givenSnap);
    if (axis.continuous) {
        // The pointer moves over drawn minutes: the edge it holds goes where the pointer is.
        const edge = kind === 'end' ? range.end : range.start;
        const side = kind === 'end' ? 'end' : 'start';
        const realBy = toReal(axis, edge + by, side) - toReal(axis, edge, side);
        return inRealTime(axis, range, Math.sign(by), kind === 'move', snap, (real, high) =>
            dragIn(real, 0, high, kind, realBy, snap),
        );
    }
    const [low, high] = segmentOf(axis, range.start);
    return dragIn(range, low, high, kind, by, snap);
}

function dragIn(
    range: AvailabilityAxisRange,
    low: number,
    high: number,
    kind: 'move' | 'start' | 'end',
    by: number,
    snap: number,
): AvailabilityAxisRange {
    if (kind === 'move') {
        const length = Math.min(range.end - range.start, high - low);
        const start = Math.min(high - length, Math.max(low, calendarSnap(range.start + by, snap)));
        return { start, end: start + length };
    }
    if (kind === 'start') {
        const start = Math.min(
            range.end - snap,
            Math.max(low, calendarSnap(range.start + by, snap)),
        );
        return { start, end: range.end };
    }
    const end = Math.min(high, Math.max(range.start + snap, calendarSnap(range.end + by, snap)));
    return { start: range.start, end };
}

/**
 * A range of `length` minutes placed where a press landed (`at`, minutes on the axis): it starts at
 * the grid point at or before the press, in the day pressed unless the axis is continuous, and is
 * moved back to fit before the hours end. A length longer than the part it may use is cut to it.
 */
export function availabilityPlace(
    axis: AvailabilityAxis,
    at: number,
    length: number,
    givenSnap: number,
): AvailabilityAxisRange {
    const snap = availabilitySnap(givenSnap);
    const point = Math.min(axis.total - 1e-9, Math.max(0, at));
    if (axis.continuous) {
        const realPoint = toReal(axis, point, 'start');
        return inRealTime(axis, { start: point, end: point }, 1, true, snap, (_, high) =>
            placeIn(realPoint, length, 0, high, snap),
        );
    }
    const [low, high] = segmentOf(axis, point);
    return placeIn(point, length, low, high, snap);
}

function placeIn(
    point: number,
    length: number,
    low: number,
    high: number,
    snap: number,
): AvailabilityAxisRange {
    const kept = Math.min(Math.max(snap, length), high - low);
    const start = Math.min(high - kept, Math.max(low, Math.floor(point / snap) * snap));
    return { start, end: start + kept };
}

/** Real minutes from the axis's first instant to a position on it. */
function toReal(axis: AvailabilityAxis, position: number, side: 'start' | 'end'): number {
    return (instantAt(axis, position, side) - dayBounds(axis, 0)[0]) / MINUTE;
}

/**
 * A move on a continuous axis, worked in real minutes: the range is read as the instants it stands
 * for, `move` works on them between 0 and the axis's real end, and the result is placed back
 * through each end's own day. So a move keeps the range's real length across a day the clocks
 * change on, and a short day's empty tail is never reached. The hour a long day does not draw is
 * stepped over in the move's `direction`, the whole range with it when it keeps its length.
 */
function inRealTime(
    axis: AvailabilityAxis,
    range: AvailabilityAxisRange,
    direction: number,
    keepsLength: boolean,
    snap: number,
    move: (real: AvailabilityAxisRange, high: number) => AvailabilityAxisRange,
): AvailabilityAxisRange {
    const origin = dayBounds(axis, 0)[0];
    const lastDay = axis.days.length - 1;
    // The last drawn real minute: a long last day's undrawn hour is not reachable.
    const high = (dayBounds(axis, lastDay)[0] - origin) / MINUTE + dayLength(axis, lastDay);
    const real = move(
        { start: toReal(axis, range.start, 'start'), end: toReal(axis, range.end, 'end') },
        high,
    );
    // The undrawn hours of long days, in real minutes: [from, to), `to` the next day's start.
    const hidden: [number, number][] = [];
    axis.days.forEach((_, index) => {
        const [dayStart, dayEnd] = dayBounds(axis, index);
        const from = (dayStart - origin) / MINUTE + axis.span;
        const to = (dayEnd - origin) / MINUTE;
        if (to > from) hidden.push([from, to]);
    });
    // A start on the hour's first minute is in it, and so is an end on its last.
    const startIn = (at: number, [from, to]: [number, number]) => at >= from && at < to;
    const endIn = (at: number, [from, to]: [number, number]) => at > from && at <= to;
    const clear = (start: number, end: number) =>
        start >= 0 &&
        end <= high &&
        hidden.every((hour) => !startIn(start, hour) && !endIn(end, hour));
    let { start, end } = real;
    const forward = direction >= 0;
    for (const hour of hidden) {
        const [from, to] = hour;
        const inStart = startIn(start, hour);
        const inEnd = endIn(end, hour);
        if (!inStart && !inEnd) continue;
        if (keepsLength) {
            // The whole range steps over the hour, in the direction it moves, else the other way.
            const on = to - start;
            const back = from - end;
            const [first, second] = forward ? [on, back] : [back, on];
            const shift = clear(start + first, end + first) ? first : second;
            start += shift;
            end += shift;
        } else {
            // A lone edge goes to the nearest drawn place past the hour in its direction: a start
            // may stand on the next day's first minute and an end on the hour's first, while an end
            // on the next day's first minute would read back as the hour's first, so it goes one
            // snap further; a start one snap before the hour.
            if (inStart) start = forward ? to : from - snap;
            if (inEnd) end = forward ? (to + snap <= high ? to + snap : from) : from;
        }
    }
    if (!clear(start, end) || end <= start) return range;
    const place = (at: number, side: 'start' | 'end') =>
        positionAt(axis, origin + at * MINUTE, side)?.position ??
        (side === 'start' ? 0 : axis.total);
    const placed = { start: place(start, 'start'), end: place(end, 'end') };
    // Never a range whose end is not after its start: then nothing moves.
    return placed.end > placed.start ? placed : range;
}

/** A row's state over the range: free, busy, only tentatively held, or not shown. */
export type AvailabilityState = 'free' | 'busy' | 'tentative' | 'hidden';

/** The counts the summary prints and says, with each row's state. */
export interface AvailabilitySummary {
    free: number;
    busy: number;
    tentative: number;
    hidden: number;
    /** Each row's state by its id; without a range, only the rows that are not shown. */
    states: Record<string, AvailabilityState>;
}

function overlaps(span: AvailabilitySpan, from: number, to: number): boolean {
    const start = msOf(span.start);
    const end = msOf(span.end);
    return Number.isFinite(start) && Number.isFinite(end) && start < to && end > from;
}

/**
 * Who is free over `draft`: a row that does not show its calendar (`access` other than `shown`) is
 * not shown; a row with a busy or out-of-office block or a closure overlapping the range is busy (a
 * closed row is not free); a row whose
 * every overlapping block is tentative is tentative; every other row is free. Time outside a row's
 * working hours does not make it busy. A block that only touches the range does not overlap it.
 */
export function availabilitySummary(
    rows: readonly AvailabilityRowLike[],
    draft: AvailabilitySpan | null | undefined,
): AvailabilitySummary {
    const summary: AvailabilitySummary = { free: 0, busy: 0, tentative: 0, hidden: 0, states: {} };
    const from = draft ? msOf(draft.start) : Number.NaN;
    const to = draft ? msOf(draft.end) : Number.NaN;
    const ranged = Number.isFinite(from) && Number.isFinite(to) && to > from;
    for (const row of rows) {
        let state: AvailabilityState;
        if ((row.access ?? 'shown') !== 'shown') state = 'hidden';
        else if (!ranged) continue;
        else {
            const over = (row.blocks ?? []).filter((block) => overlaps(block, from, to));
            const closed = (row.closures ?? []).some((closure) => overlaps(closure, from, to));
            state = closed
                ? 'busy'
                : over.length === 0
                  ? 'free'
                  : over.every((block) => block.kind === 'tentative')
                    ? 'tentative'
                    : 'busy';
        }
        summary.states[row.id] = state;
        summary[state] += 1;
    }
    return summary;
}

/** One line of a row's cell: a block, a closure, or a span of its working hours. */
export interface AvailabilityEntry {
    kind: AvailabilityBlockKind | 'closure' | 'working-hours';
    start: string | number;
    end: string | number;
    title?: string;
    /** With an axis: the shown day it is first drawn on, 'YYYY-MM-DD'. */
    day?: string;
}

const ENTRY_ORDER: Record<AvailabilityEntry['kind'], number> = {
    busy: 0,
    tentative: 0,
    'out-of-office': 0,
    closure: 1,
    'working-hours': 2,
};

/**
 * What a row's cell says, in time order: its blocks, its closures (a closure's `label` as its
 * `title`) and its working hours, a block before a closure and a closure before the hours that
 * start with it. Nothing for a row that does not show its calendar, or for a span that
 * cannot be read. Given the `axis`, only what it draws, each with the shown day it is first drawn
 * on (`day`).
 */
export function availabilityRowEntries(
    row: AvailabilityRowLike,
    axis?: AvailabilityAxis,
): AvailabilityEntry[] {
    if ((row.access ?? 'shown') !== 'shown') return [];
    const readable = (span: AvailabilitySpan) =>
        Number.isFinite(msOf(span.start)) && Number.isFinite(msOf(span.end));
    const entries: AvailabilityEntry[] = [
        ...(row.blocks ?? []).filter(readable).map((block) => ({
            kind: block.kind ?? 'busy',
            start: block.start,
            end: block.end,
            ...(block.title ? { title: block.title } : {}),
        })),
        ...(row.closures ?? []).filter(readable).map((span) => ({
            kind: 'closure' as const,
            start: span.start,
            end: span.end,
            ...(span.label?.trim() ? { title: span.label } : {}),
        })),
        ...(row.workingHours ?? []).filter(readable).map((span) => ({
            kind: 'working-hours' as const,
            start: span.start,
            end: span.end,
        })),
    ];
    return entries
        .map((entry, order) => ({ entry, order }))
        .sort(
            (a, b) =>
                msOf(a.entry.start) - msOf(b.entry.start) ||
                ENTRY_ORDER[a.entry.kind] - ENTRY_ORDER[b.entry.kind] ||
                a.order - b.order,
        )
        .flatMap(({ entry }) => {
            if (!axis) return [entry];
            const first = availabilityPieces(axis, entry.start, entry.end)[0];
            if (!first) return [];
            const index = Math.min(axis.days.length - 1, Math.floor(first.from / axis.span));
            return [{ ...entry, day: axis.days[index]! }];
        });
}

/**
 * A range moved by `days` whole days in `timeZone`, each end keeping its wall time (a day the clocks
 * change on keeps 15:00 at 15:00): ISO strings with the zone's offset. A range that cannot be read
 * is returned as it is.
 */
export function availabilityShift<T extends AvailabilitySpan>(
    range: T,
    days: number,
    timeZone?: string,
): T | { start: string; end: string } {
    const from = msOf(range.start);
    const to = msOf(range.end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isInteger(days)) return range;
    const moved = (ms: number) =>
        zonedInstant(addDays(zonedDay(ms, timeZone), days), zonedMinutes(ms, timeZone), timeZone);
    return { start: moved(from), end: moved(to) };
}

/**
 * The long name of `timeZone` in `locale` at an instant ("Central European Time"), the
 * zone's id when `Intl` gives no name, and `''` with no zone (a server cannot know the reader's).
 */
export function availabilityZoneName(
    locale: string,
    timeZone: string | undefined,
    at: string | number,
): string {
    if (timeZone === undefined) return '';
    if (!isTimeZone(timeZone)) return timeZone;
    const ms = msOf(at);
    try {
        const part = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'longGeneric' })
            .formatToParts(Number.isFinite(ms) ? ms : 0)
            .find((piece) => piece.type === 'timeZoneName');
        return part?.value ?? timeZone;
    } catch {
        return timeZone;
    }
}

/** The kinds of block that make a row busy over a range, and so conflict with it. */
const BUSY_KINDS: ReadonlySet<AvailabilityBlockKind> = new Set(['busy', 'out-of-office']);

/** Whether an instant (epoch ms) falls inside a span: from its start, up to and not at its end. */
function holds(span: AvailabilitySpan, ms: number): boolean {
    const start = msOf(span.start);
    const end = msOf(span.end);
    return Number.isFinite(start) && Number.isFinite(end) && start <= ms && ms < end;
}

/** A press on a row's empty time, as the grid says it: the row, the snapped instant, its day. */
export interface AvailabilitySlot {
    /** The row pressed. */
    rowId: string;
    /** The instant pressed, on the snap grid at or before the press: an ISO string with the offset. */
    start: string;
    /** The shown day it falls on, 'YYYY-MM-DD'. */
    day: string;
}

/**
 * The slot a press at `at` (minutes on the axis) on `row` stands for: the `snap` grid point at or
 * before it, as `availabilityPlace` starts a range there, written as the instant and the day it
 * falls on, and never earlier than the end of a block or closure that grid point falls in (a press
 * at 09:25 just after a block that ends at 09:20 is 09:20 on a 15-minute grid). `null` where nothing
 * may be created: a row that does not show its calendar, and a press on an instant inside a block of
 * any kind or a closure. Time outside the working hours is empty time.
 */
export function availabilitySlot(
    axis: AvailabilityAxis,
    row: AvailabilityRowLike,
    at: number,
    givenSnap: number,
): AvailabilitySlot | null {
    if ((row.access ?? 'shown') !== 'shown' || !Number.isFinite(at)) return null;
    const snap = availabilitySnap(givenSnap);
    const point = Math.min(axis.total - 1e-9, Math.max(0, at));
    const index = Math.min(axis.days.length - 1, Math.floor(point / axis.span));
    const low = index * axis.span;
    const high = low + dayLength(axis, index);
    if (point >= high) return null;
    const spans = [...(row.blocks ?? []), ...(row.closures ?? [])];
    const pressed = instantAt(axis, point, 'start');
    if (spans.some((span) => holds(span, pressed))) return null;
    const position = Math.min(high - 1e-9, Math.max(low, Math.floor(point / snap) * snap));
    let ms = instantAt(axis, position, 'start');
    // A grid point inside the span just before the press starts at that span's end instead.
    for (const span of spans) {
        const end = msOf(span.end);
        if (holds(span, ms) && end <= pressed) ms = Math.max(ms, end);
    }
    return { rowId: row.id, start: isoAt(ms, axis.timeZone), day: axis.days[index]! };
}

/** What overlaps the range: its row, and its place in the row's `blocks` or `closures`. */
export interface AvailabilityConflict {
    rowId: string;
    index: number;
    /** `block` for an entry of `blocks`, `closure` for one of `closures`. */
    of: 'block' | 'closure';
}

/**
 * What `draft` overlaps that makes its row busy, in row order and within a row the blocks before
 * the closures: a `busy` or `out-of-office` block (the grid rings it) and a closure (the grid rings
 * only the range), as `availabilitySummary` counts them. A tentative block, time outside the
 * working hours and a row that does not show its calendar are none, and a span that only touches
 * the range does not overlap it.
 */
export function availabilityConflicts(
    rows: readonly AvailabilityRowLike[],
    draft: AvailabilitySpan | null | undefined,
): AvailabilityConflict[] {
    if (!draft) return [];
    const from = msOf(draft.start);
    const to = msOf(draft.end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return [];
    const conflicts: AvailabilityConflict[] = [];
    for (const row of rows) {
        if ((row.access ?? 'shown') !== 'shown') continue;
        (row.blocks ?? []).forEach((block, index) => {
            if (BUSY_KINDS.has(block.kind ?? 'busy') && overlaps(block, from, to)) {
                conflicts.push({ rowId: row.id, index, of: 'block' });
            }
        });
        (row.closures ?? []).forEach((closure, index) => {
            if (overlaps(closure, from, to))
                conflicts.push({ rowId: row.id, index, of: 'closure' });
        });
    }
    return conflicts;
}

/**
 * The days a day-columns grid shows: every day of the month `date` falls in for `'month'`, else
 * `count` days from `date` (a whole number from 1 to 62; anything else is read as the nearest, and
 * a value that is no number as the month).
 */
export function availabilityDayColumns(date: string, count: 'month' | number): string[] {
    const day = calendarDate(date) ?? zonedDay(Date.now());
    if (count === 'month' || !Number.isFinite(count)) {
        const first = `${day.slice(0, 7)}-01`;
        const next = `${addMonths(day.slice(0, 7), 1)}-01`;
        const days: string[] = [];
        for (let at = first; at < next; at = addDays(at, 1)) days.push(at);
        return days;
    }
    const length = Math.min(62, Math.max(1, Math.round(count)));
    return Array.from({ length }, (_, i) => addDays(day, i));
}

/**
 * How a row stands on one day of a day-columns grid: `off` with no working time that day, `closed`
 * when its closures cover all of it, `busy` when its busy blocks and closures do, `partial` when
 * they take some of it, else `free`.
 */
export type AvailabilityDayState = 'free' | 'partial' | 'busy' | 'closed' | 'off';

/** A row's day in a day-columns grid. */
export interface AvailabilityDay {
    /** 'YYYY-MM-DD'. */
    day: string;
    state: AvailabilityDayState;
    /** The minutes of the day's working window: its working hours inside the shown hours. */
    window: number;
    /** The minutes of the window that busy blocks and closures take. */
    taken: number;
    /** `taken / window`, from 0 to 1; 0 for a day with no window. */
    share: number;
    /** The share of the window busy blocks take outside the closures, from 0 to 1. */
    busyShare: number;
    /**
     * The share closures take, from 0 to 1: of the window, or of the shown hours on a day with no
     * window, so a closure on such a day is still drawn.
     */
    closedShare: number;
    /** The labels of the closures that reach the window (the shown hours on an `off` day), in time order. */
    closures: string[];
    /**
     * The first instant of the window that no busy block or closure takes, an ISO string with the
     * offset; `null` when there is none (a busy, closed or `off` day): the instant a press on the day
     * creates at.
     */
    firstFree: string | null;
}

type Interval = [number, number];

/** Intervals merged and sorted. */
function merged(intervals: Interval[]): Interval[] {
    const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
    const out: Interval[] = [];
    for (const [a, b] of sorted) {
        const last = out.at(-1);
        if (last && a <= last[1]) last[1] = Math.max(last[1], b);
        else out.push([a, b]);
    }
    return out;
}

/** The part of `intervals` inside `within`, merged. */
function within(intervals: Interval[], bounds: Interval[]): Interval[] {
    const out: Interval[] = [];
    for (const [a, b] of merged(intervals)) {
        for (const [c, d] of bounds) {
            const from = Math.max(a, c);
            const to = Math.min(b, d);
            if (to > from) out.push([from, to]);
        }
    }
    return merged(out);
}

/** The milliseconds a list of merged intervals covers. */
const covered = (intervals: Interval[]) => intervals.reduce((sum, [a, b]) => sum + (b - a), 0);

/**
 * A row's days in a day-columns grid, one per `days` entry. A day's working window is the part of
 * its shown `hours` (whole hours, 07:00 to 19:00 when they cannot be drawn) that the row's
 * working hours cover, or all of it when the row gives none; its taken time is what its busy and
 * out-of-office blocks and its closures cover of that window. A tentative block takes nothing. A
 * row that does not show its calendar has no days.
 */
export function availabilityDays(
    row: AvailabilityRowLike,
    days: readonly string[],
    hours: readonly [number, number] | undefined,
    timeZone?: string,
): AvailabilityDay[] {
    if ((row.access ?? 'shown') !== 'shown') return [];
    const [first, last] = readHours(hours);
    const span = (value: AvailabilitySpan): Interval => [msOf(value.start), msOf(value.end)];
    const readable = ([a, b]: Interval) => Number.isFinite(a) && Number.isFinite(b);
    const working = (row.workingHours ?? []).map(span).filter(readable);
    const busy = (row.blocks ?? [])
        .filter((block) => BUSY_KINDS.has(block.kind ?? 'busy'))
        .map(span)
        .filter(readable);
    const closures = (row.closures ?? [])
        .filter((closure) => readable(span(closure)))
        .sort((a, b) => msOf(a.start) - msOf(b.start));
    return days.map((day) => {
        const shown: Interval = [
            msOf(zonedInstant(day, first * 60, timeZone)),
            msOf(zonedInstant(day, last * 60, timeZone)),
        ];
        const window = (row.workingHours ?? []).length > 0 ? within(working, [shown]) : [shown];
        const windowMinutes = covered(window) / MINUTE;
        // A day with no window still draws and names its closures over the shown hours.
        const ground = windowMinutes > 0 ? window : [shown];
        const closed = within(closures.map(span), ground);
        const takenSpans = within([...busy, ...closures.map(span)], window);
        const taken = covered(takenSpans) / MINUTE;
        const reaching = closures
            .filter((closure) => within([span(closure)], ground).length > 0)
            .flatMap((closure) => (closure.label?.trim() ? [closure.label] : []));
        const groundMinutes = covered(ground) / MINUTE;
        const closedMinutes = covered(closed) / MINUTE;
        let firstFree: number | null = null;
        for (const [a, b] of window) {
            let at = a;
            for (const [c, d] of takenSpans) if (c <= at && d > at) at = d;
            if (at < b) {
                firstFree = at;
                break;
            }
        }
        const state: AvailabilityDayState =
            windowMinutes === 0
                ? 'off'
                : closedMinutes >= windowMinutes
                  ? 'closed'
                  : taken >= windowMinutes
                    ? 'busy'
                    : taken > 0
                      ? 'partial'
                      : 'free';
        return {
            day,
            state,
            window: windowMinutes,
            taken,
            share: windowMinutes > 0 ? Math.min(1, taken / windowMinutes) : 0,
            busyShare:
                windowMinutes > 0
                    ? Math.min(1, Math.max(0, (taken - closedMinutes) / windowMinutes))
                    : 0,
            closedShare: groundMinutes > 0 ? Math.min(1, closedMinutes / groundMinutes) : 0,
            closures: reaching,
            firstFree: firstFree === null ? null : isoAt(firstFree, timeZone),
        };
    });
}

/** A key a day-columns grid takes, as a move between its cells. */
export type AvailabilityCellKey = 'back' | 'on' | 'up' | 'down' | 'first' | 'last';

/**
 * A cell after a key in a day-columns grid of `rows` by `columns`: `back` and `on` move a day (the
 * caller maps ArrowLeft and ArrowRight in the reading direction), `up` and `down` a row, `first`
 * and `last` to the row's first and last day. Every move clamps at the grid's edges: at an edge
 * nothing moves.
 */
export function availabilityCellMove(
    cell: { row: number; column: number },
    key: AvailabilityCellKey,
    rows: number,
    columns: number,
): { row: number; column: number } {
    const clamp = (value: number, size: number) =>
        Math.min(Math.max(0, size - 1), Math.max(0, value));
    const row = clamp(cell.row, rows);
    const column = clamp(cell.column, columns);
    switch (key) {
        case 'back':
            return { row, column: clamp(column - 1, columns) };
        case 'on':
            return { row, column: clamp(column + 1, columns) };
        case 'up':
            return { row: clamp(row - 1, rows), column };
        case 'down':
            return { row: clamp(row + 1, rows), column };
        case 'first':
            return { row, column: 0 };
        case 'last':
            return { row, column: clamp(columns - 1, columns) };
    }
}
