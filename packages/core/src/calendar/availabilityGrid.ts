/**
 * The availability grid's time axis and its range, framework-free, so that both component
 * packages draw, move and count alike.
 *
 * THE AXIS is the shown days laid end to end, each from its first shown hour to its last, counted
 * in real minutes from the first day's first hour. Each day is as long as it really is: a day an
 * hour comes twice in its shown hours is an hour longer, and a day an hour is skipped in them an
 * hour shorter, and every later day moves by that much (`starts`, each day's place on the axis,
 * and `bounds`, the instants it is drawn from and to). So a span is drawn as long as it lasts, a
 * position is written back as the instant that many real minutes after its day's first shown hour,
 * and an hour's label stands at the real minute its wall hour starts (`availabilityHourMarks`), an
 * hour that comes twice labelled at both of its starts. A range may run from one day into the next
 * only when the shown hours meet at midnight (`[0, 24]`, `continuous`); otherwise every move stays
 * inside the day the range starts on.
 *
 * A RUN of hours across days (`availabilityRunAxis`) is the same type: one continuous run of real
 * minutes from a start to an end, out to whole hours, with the days it touches. Its first day
 * starts at the run's start and its last ends at the run's end.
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
    /** A second line under the title. */
    detail?: string;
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
    /**
     * The first shown minute of each day, after midnight on the clock; on a run, the first day's
     * (the run's start).
     */
    readonly first: number;
    /**
     * The last shown minute of each day, after midnight on the clock (1440 is the next midnight);
     * on a run, the last day's (the run's end).
     */
    readonly last: number;
    /**
     * The minutes the shown hours span on the clock (`last - first`); on a run, the run's minutes.
     * A day the clocks change on is drawn longer or shorter than this: place by `starts`.
     */
    readonly span: number;
    /** The real minutes the axis shows: every day's real length, added. */
    readonly total: number;
    /** Each shown day's place on the axis, in minutes from its start. */
    readonly starts: readonly number[];
    /** The instants (epoch ms) each shown day is drawn from and to. */
    readonly bounds: readonly (readonly [number, number])[];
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
    const shown = Array.from({ length: count }, (_, i) => addDays(day, i));
    // Each day from its first shown hour to its last, as long as that really is.
    const bounds = shown.map(
        (one) =>
            Object.freeze([
                msOf(zonedInstant(one, start * 60, timeZone)),
                msOf(zonedInstant(one, end * 60, timeZone)),
            ]) as readonly [number, number],
    );
    return laidOut(
        shown,
        bounds,
        start * 60,
        end * 60,
        (end - start) * 60,
        start === 0 && end === 24,
        timeZone,
    );
}

/** An axis from its days and the instants each is drawn between, laid end to end. */
function laidOut(
    days: readonly string[],
    bounds: readonly (readonly [number, number])[],
    first: number,
    last: number,
    span: number,
    continuous: boolean,
    timeZone: string | undefined,
): AvailabilityAxis {
    const starts: number[] = [];
    let at = 0;
    for (const [from, to] of bounds) {
        starts.push(at);
        at += Math.max(0, (to - from) / MINUTE);
    }
    return Object.freeze({
        days: Object.freeze([...days]),
        first,
        last,
        span,
        total: at,
        starts: Object.freeze(starts),
        bounds: Object.freeze([...bounds]),
        continuous,
        timeZone,
    });
}

/** An instant (epoch ms) moved to its wall hour's start in `zone`, or on to the next one. */
function wholeHour(ms: number, zone: string | undefined, up: boolean): number {
    const minute = up ? Math.ceil(ms / MINUTE) * MINUTE : Math.floor(ms / MINUTE) * MINUTE;
    const past = zonedMinutes(minute, zone) % 60;
    if (!Number.isFinite(past) || past === 0) return minute;
    return up ? minute + (60 - past) * MINUTE : minute - past * MINUTE;
}

/**
 * A run of hours from `start` to `end` (ISO strings with an offset, or epoch ms), out to whole hours
 * in `timeZone` (the runtime's own when none is given): one continuous run of real minutes, with
 * the days it touches, its first day from the run's start and its last to the run's end. A run that
 * cannot be read, or that ends before it starts, is the hour from `start` (from 08:00 to 18:00 today
 * when `start` cannot be read either).
 */
export function availabilityRunAxis(
    start: string | number,
    end: string | number,
    timeZone?: string,
): AvailabilityAxis {
    let from = msOf(start);
    let to = msOf(end);
    if (!Number.isFinite(from)) {
        const today = zonedDay(Date.now(), timeZone);
        from = msOf(zonedInstant(today, 8 * 60, timeZone));
        to = msOf(zonedInstant(today, 18 * 60, timeZone));
    } else if (!Number.isFinite(to) || to <= from) {
        to = from + 60 * MINUTE;
    }
    from = wholeHour(from, timeZone, false);
    to = Math.max(from + 60 * MINUTE, wholeHour(to, timeZone, true));
    const days: string[] = [];
    const bounds: (readonly [number, number])[] = [];
    // At most 400 days, a guard against a run nobody could draw (an end years after the start, or
    // a typo in its year): a longer run is cut at its 400th day, which ends the axis there.
    for (let day = zonedDay(from, timeZone); days.length < 400; day = addDays(day, 1)) {
        const midnight = msOf(zonedInstant(day, 0, timeZone));
        if (days.length > 0 && midnight >= to) break;
        const next = msOf(zonedInstant(addDays(day, 1), 0, timeZone));
        days.push(day);
        bounds.push(
            Object.freeze([Math.max(from, midnight), Math.min(to, next)]) as readonly [
                number,
                number,
            ],
        );
    }
    const last = bounds.at(-1)!;
    const lastMinute =
        last[1] >= msOf(zonedInstant(addDays(days.at(-1)!, 1), 0, timeZone))
            ? 24 * 60
            : zonedMinutes(last[1], timeZone);
    const total = (to - from) / MINUTE;
    return laidOut(days, bounds, zonedMinutes(from, timeZone), lastMinute, total, true, timeZone);
}

/**
 * The shown day a position on the axis falls in: a `start` (the default) in the day it begins, an
 * `end` on a day's boundary in the day before. Clamped to the first and the last day.
 */
export function availabilityDayAt(
    axis: AvailabilityAxis,
    position: number,
    side: 'start' | 'end' = 'start',
): number {
    const lastDay = axis.days.length - 1;
    for (let index = lastDay; index > 0; index -= 1) {
        const start = axis.starts[index]!;
        if (side === 'start' ? position >= start : position > start) return index;
    }
    return 0;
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

/** The instants (epoch ms) a day is drawn from and to. */
function dayBounds(axis: AvailabilityAxis, index: number): readonly [number, number] {
    return axis.bounds[index]!;
}

/** The real minutes a day is drawn for. */
function dayLength(axis: AvailabilityAxis, index: number): number {
    const [dayStart, dayEnd] = dayBounds(axis, index);
    return Math.max(0, (dayEnd - dayStart) / MINUTE);
}

/**
 * An hour's label in the head: the shown day it stands in, its place on the axis, its wall hour,
 * and, for an hour that comes twice, which of its two starts it is.
 */
export interface AvailabilityHourMark {
    day: number;
    at: number;
    hour: number;
    /** On the day the clocks go back: `1` for the hour's first start, `2` for its second. */
    repeat?: 1 | 2;
}

/**
 * The hour labels of the axis: one for each wall hour of each shown day, at the real minute that
 * hour starts. An hour the clocks skip has none; an hour that comes twice has one at each of its
 * starts, which carry `repeat` (1, then 2), so a family can tell the two apart.
 */
export function availabilityHourMarks(axis: AvailabilityAxis): AvailabilityHourMark[] {
    const marks: AvailabilityHourMark[] = [];
    const zone = axis.timeZone;
    axis.days.forEach((day, index) => {
        const [dayStart, dayEnd] = dayBounds(axis, index);
        for (let hour = 0; hour < 24; hour += 1) {
            const found = msOf(zonedInstant(day, hour * 60, zone));
            // The wall hour's starts: the one found, and, where the clocks go back round it, the
            // same wall time as far either side as they go back (an hour in Europe, half an hour
            // on Lord Howe Island), which the filter keeps only where it is that hour again.
            const back = backBy(found, zone);
            const starts = (
                back > 0 ? [found - back * MINUTE, found, found + back * MINUTE] : [found]
            ).filter(
                (ms) =>
                    ms >= dayStart &&
                    ms < dayEnd &&
                    zonedMinutes(ms, zone) === hour * 60 &&
                    zonedDay(ms, zone) === day,
            );
            starts.forEach((ms, which) => {
                const at = axis.starts[index]! + (ms - dayStart) / MINUTE;
                marks.push(
                    starts.length > 1
                        ? { day: index, at, hour, repeat: which === 0 ? 1 : 2 }
                        : { day: index, at, hour },
                );
            });
        }
    });
    return marks.sort((a, b) => a.at - b.at);
}

/** The zone's offset from UTC at an instant, in minutes, read from the wall time it shows. */
function offsetAt(ms: number, zone: string | undefined): number {
    const wall = Date.parse(`${zonedDay(ms, zone)}T00:00:00Z`) + zonedMinutes(ms, zone) * MINUTE;
    return Math.round((wall - ms) / MINUTE);
}

/**
 * The minutes the clocks go back by within twelve hours of an instant, or 0 where they do not: the
 * offset before less the offset after, so a 30-minute change is 30 and never taken for an hour.
 */
function backBy(ms: number, zone: string | undefined): number {
    const back = offsetAt(ms - 12 * 60 * MINUTE, zone) - offsetAt(ms + 12 * 60 * MINUTE, zone);
    return back > 0 ? back : 0;
}

/**
 * Whether the wall time `timeZone` shows at an instant comes twice that day: an instant in the hour
 * the clocks go back, at its first or its second start. A time printed there needs the zone's
 * short name to be told apart (`availabilityZoneShortName`).
 */
export function availabilityRepeats(instant: string | number, timeZone?: string): boolean {
    const ms = msOf(instant);
    if (!Number.isFinite(ms)) return false;
    const back = backBy(ms, timeZone);
    if (back === 0) return false;
    const wall = zonedMinutes(ms, timeZone);
    const day = zonedDay(ms, timeZone);
    return [ms - back * MINUTE, ms + back * MINUTE].some(
        (other) => zonedMinutes(other, timeZone) === wall && zonedDay(other, timeZone) === day,
    );
}

/**
 * The short name of `timeZone` in `locale` at an instant ("GMT+2" in English for Berlin in summer
 * time), as `Intl` gives it with `timeZoneName: 'short'`; `''` when it gives none. With no zone,
 * the runtime's own.
 */
export function availabilityZoneShortName(
    locale: string,
    timeZone: string | undefined,
    at: string | number,
): string {
    const ms = msOf(at);
    try {
        const part = new Intl.DateTimeFormat(locale, {
            ...(timeZone !== undefined && isTimeZone(timeZone) ? { timeZone } : {}),
            timeZoneName: 'short',
        })
            .formatToParts(Number.isFinite(ms) ? ms : 0)
            .find((piece) => piece.type === 'timeZoneName');
        return part?.value ?? '';
    } catch {
        return '';
    }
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
        const offset = axis.starts[index]!;
        pieces.push({
            from: offset + (a - dayStart) / MINUTE,
            to: offset + (b - dayStart) / MINUTE,
        });
    });
    return pieces;
}

/**
 * The instant at a position on the axis, as an ISO string with the zone's offset then: that many
 * real minutes after its day's first shown hour. A `start` on a day's boundary is the next day's
 * first hour; an `end` there is the day before's last.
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
    const index = availabilityDayAt(axis, clamped, side);
    const [dayStart, dayEnd] = dayBounds(axis, index);
    return Math.min(dayEnd, dayStart + (clamped - axis.starts[index]!) * MINUTE);
}

/**
 * The position of an instant on the axis, through the shown day it falls in (a `start` in
 * `[dayStart, dayEnd)`, an `end` in `(dayStart, dayEnd]`), as `availabilityPieces` places it: that
 * many real minutes into the day. With the day's index; `null` for an instant outside every shown
 * day.
 */
function positionAt(
    axis: AvailabilityAxis,
    ms: number,
    side: 'start' | 'end',
): { position: number; index: number } | null {
    for (let index = 0; index < axis.days.length; index += 1) {
        const [dayStart, dayEnd] = dayBounds(axis, index);
        const inside =
            side === 'start' ? ms >= dayStart && ms < dayEnd : ms > dayStart && ms <= dayEnd;
        if (!inside) continue;
        return { position: axis.starts[index]! + (ms - dayStart) / MINUTE, index };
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
    if (!axis.continuous && start.index !== end.index) return null;
    return { start: start.position, end: end.position };
}

/** The snap step: a divisor of 60 from 5 to 60, else 15 (the calendar's step rule). */
export function availabilitySnap(snap: number): number {
    return Number.isInteger(snap) && snap >= 5 && snap <= 60 && 60 % snap === 0 ? snap : 15;
}

/**
 * The part of the axis a range starting at `start` may use: the whole axis, or its day.
 */
function segmentOf(axis: AvailabilityAxis, start: number): [number, number] {
    if (axis.continuous) return [0, axis.total];
    const index = availabilityDayAt(axis, start);
    return [axis.starts[index]!, axis.starts[index]! + dayLength(axis, index)];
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
    const [low, high] = segmentOf(axis, range.start);
    return settled(range, keyMoveIn(range, low, high, handle, key, snap));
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
    const [low, high] = segmentOf(axis, range.start);
    return settled(range, dragIn(range, low, high, kind, by, snap));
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

/** A moved range, or the range as it was when the move leaves its end not after its start. */
function settled(
    range: AvailabilityAxisRange,
    moved: AvailabilityAxisRange,
): AvailabilityAxisRange {
    return moved.end > moved.start ? moved : range;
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
    /** A block's second line. */
    detail?: string;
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
            ...(block.detail?.trim() ? { detail: block.detail } : {}),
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
            return [{ ...entry, day: axis.days[availabilityDayAt(axis, first.from)]! }];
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
    const index = availabilityDayAt(axis, point);
    const low = axis.starts[index]!;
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
    /**
     * The first instant of the window that no closure takes, whether or not a busy block does;
     * `null` on a `closed` or `off` day: where a press on a day its bookings cover can create.
     */
    firstOpen: string | null;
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
        const firstOutside = (spans: Interval[]): string | null => {
            for (const [a, b] of window) {
                let at = a;
                for (const [c, d] of spans) if (c <= at && d > at) at = d;
                if (at < b) return isoAt(at, timeZone);
            }
            return null;
        };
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
            firstFree: firstOutside(takenSpans),
            firstOpen: firstOutside(closed),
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

/** The places a day cell has for entries and "+n" (`dayEntries`): 2 by default, from 2 to 6. */
export const AVAILABILITY_DAY_ENTRIES = 2;
/** The fewest places a day cell has for entries and "+n". */
export const AVAILABILITY_DAY_ENTRIES_MIN = 2;
/** The most places a day cell has for entries and "+n". */
export const AVAILABILITY_DAY_ENTRIES_MAX = 6;

/**
 * The places a day cell has for entries and "+n", for a caller's `dayEntries`: a whole number from
 * 2 to 6, rounded down and clamped; 2 where none is given or it is not a number.
 */
export function availabilityDayEntryCap(entries: number | undefined): number {
    if (entries === undefined || !Number.isFinite(entries)) return AVAILABILITY_DAY_ENTRIES;
    return Math.min(
        AVAILABILITY_DAY_ENTRIES_MAX,
        Math.max(AVAILABILITY_DAY_ENTRIES_MIN, Math.floor(entries)),
    );
}

/**
 * A day column's width in px (#264, 1-2 A): 36 where nothing is printed in its entries; with a
 * label, 56 where the grid's time is written on a 24-hour clock and 72 where it is written on a
 * 12-hour one, so "08:00" and "08:00 AM" print whole. A caller's `dayWidth` wins, held to 36 or
 * more.
 */
export const AVAILABILITY_DAY_WIDTH = 36;
/** A day column's px while it prints labels on a 24-hour clock. */
export const AVAILABILITY_DAY_WIDTH_LABEL = 56;
/** A day column's px while it prints labels on a 12-hour clock. */
export const AVAILABILITY_DAY_WIDTH_LABEL_TWELVE = 72;

/**
 * An entry prints its label from 28px of text room (the hours' floor, #256): the column less 14px,
 * its 4px inset and its 3px padding on each side. A column under 42px prints no label.
 */
export const AVAILABILITY_DAY_LABEL_ROOM = 28;
/** The px of a day column an entry's label cannot use: its 4px inset and 3px padding, each side. */
export const AVAILABILITY_DAY_LABEL_PAD = 14;

/** Whether `locale` writes the grid's time (`hour` and `minute`, two digits) on a 12-hour clock. */
export function availabilityTwelveHour(locale: string): boolean {
    try {
        const cycle = new Intl.DateTimeFormat(locale, {
            hour: '2-digit',
            minute: '2-digit',
        }).resolvedOptions().hourCycle;
        return cycle === 'h11' || cycle === 'h12';
    } catch {
        return false;
    }
}

/** A day column's width in px, for a caller's `dayWidth`, whether a label is on and the clock. */
export function availabilityDayWidth(
    dayWidth: number | undefined,
    labelled: boolean,
    twelveHour: boolean,
): number {
    if (dayWidth !== undefined && Number.isFinite(dayWidth)) {
        return Math.max(AVAILABILITY_DAY_WIDTH, dayWidth);
    }
    if (!labelled) return AVAILABILITY_DAY_WIDTH;
    return twelveHour ? AVAILABILITY_DAY_WIDTH_LABEL_TWELVE : AVAILABILITY_DAY_WIDTH_LABEL;
}

/** Whether a day column `width` px wide prints its entries' labels. */
export function availabilityDayLabelFits(width: number): boolean {
    return width - AVAILABILITY_DAY_LABEL_PAD >= AVAILABILITY_DAY_LABEL_ROOM;
}

/** A day mark's tone: one of the five state tones. */
export type AvailabilityDayMarkTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** A mark on one row's day (`AvailabilityRow.dayMarks`), the caller's data. */
export interface AvailabilityDayMarkLike {
    /** 'YYYY-MM-DD', in the grid's zone. */
    day: string;
    /** What the mark says. */
    label: string;
    /** `info` when not given. */
    tone?: AvailabilityDayMarkTone;
}

/** The tones from the most urgent: a day with several marks draws the first of theirs here. */
const MARK_URGENCY: readonly AvailabilityDayMarkTone[] = [
    'danger',
    'warning',
    'info',
    'success',
    'neutral',
];

/**
 * A row's marks on `day`, in the order given (a mark whose label is empty is left out), and the
 * tone its one dot draws: the most urgent of theirs (danger, warning, info, success, neutral), an
 * unknown tone read as `info`. `null` where the day has none.
 */
export function availabilityDayMarks<Mark extends AvailabilityDayMarkLike>(
    marks: readonly Mark[] | undefined,
    day: string,
): { marks: Mark[]; tone: AvailabilityDayMarkTone } | null {
    const on = (marks ?? []).filter((mark) => mark.day === day && mark.label?.trim());
    if (on.length === 0) return null;
    const tones = on.map((mark) => availabilityDayMarkTone(mark.tone));
    const tone = MARK_URGENCY.find((each) => tones.includes(each)) ?? 'info';
    return { marks: on, tone };
}

/** A mark's tone as drawn: its own where it is one of the five, else `info`. */
export function availabilityDayMarkTone(tone: unknown): AvailabilityDayMarkTone {
    return typeof tone === 'string' && (MARK_URGENCY as readonly string[]).includes(tone)
        ? (tone as AvailabilityDayMarkTone)
        : 'info';
}

/** A row's blocks on one day of a day-columns grid, as its cell draws them. */
export interface AvailabilityDayBlocks {
    /** 'YYYY-MM-DD'. */
    day: string;
    /** The indexes in `row.blocks` of every block on the day's shown hours, in time order. */
    all: number[];
    /** The entries the cell draws: all of them up to the cap, else the first cap less one. */
    entries: number[];
    /** How many the cell leaves to its "+n" (`all.length` less the entries drawn), else 0. */
    more: number;
}

/**
 * A row's blocks per day of a day-columns grid, one per `days` entry: each block that lies on the
 * day's shown `hours` (whole hours, 07:00 to 19:00 when they cannot be drawn), of any kind, in time
 * order (a tie by its end, then by its index). A block over several days is on each of them. A
 * cell has `cap` places (`availabilityDayEntryCap`, 2 by default): a day with as many blocks as
 * places or fewer draws them all, and a day with more draws the first `cap - 1` and leaves the rest
 * to its "+n" in the last place. A row that does not show its calendar has none.
 */
export function availabilityDayBlocks(
    row: AvailabilityRowLike,
    days: readonly string[],
    hours: readonly [number, number] | undefined,
    timeZone?: string,
    cap?: number,
): AvailabilityDayBlocks[] {
    const [first, last] = readHours(hours);
    const places = availabilityDayEntryCap(cap);
    const shown = (row.access ?? 'shown') === 'shown';
    const blocks = (row.blocks ?? [])
        .map((block, index) => ({ index, from: msOf(block.start), to: msOf(block.end) }))
        .filter((block) => Number.isFinite(block.from) && Number.isFinite(block.to))
        .filter((block) => block.to > block.from)
        .sort((a, b) => a.from - b.from || a.to - b.to || a.index - b.index);
    return days.map((day) => {
        const start = msOf(zonedInstant(day, first * 60, timeZone));
        const end = msOf(zonedInstant(day, last * 60, timeZone));
        const all = shown
            ? blocks.filter((block) => block.from < end && block.to > start).map((b) => b.index)
            : [];
        const crowded = all.length > places;
        return {
            day,
            all,
            entries: crowded ? all.slice(0, places - 1) : all,
            more: crowded ? all.length - (places - 1) : 0,
        };
    });
}

/**
 * How many places a row needs in the day columns: what its fullest shown day draws, a day past
 * `cap` counting as `cap`, and never fewer than two. A row with no blocks, or one that does not
 * show its calendar, needs two.
 */
export function availabilityDayPlaces(
    row: AvailabilityRowLike,
    days: readonly string[],
    hours: readonly [number, number] | undefined,
    timeZone?: string,
    cap?: number,
): number {
    const places = availabilityDayEntryCap(cap);
    return availabilityDayBlocks(row, days, hours, timeZone, cap).reduce(
        (most, day) => Math.max(most, Math.min(places, day.all.length)),
        2,
    );
}

/** The regions whose weekend is not Saturday and Sunday, as weekdays (0 is Sunday); CLDR's data. */
const WEEKENDS: readonly (readonly [regions: string, days: readonly number[]])[] = [
    ['BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE', [5, 6]],
    ['AF', [4, 5]],
    ['IR', [5]],
    ['IN UG', [0]],
];
const WEEKEND: readonly number[] = [6, 0];

/**
 * The weekend of a language tag's region, as weekdays (0 is Sunday): the region it names, else the
 * likely one of its language ('he' is Israel's Friday and Saturday). Saturday and Sunday for every
 * other region and for a tag that cannot be read. The table is this module's own, because not every
 * browser says it (`Intl.Locale.prototype.getWeekInfo`), and a server and a browser must agree.
 */
export function weekendDays(locale: string | undefined): readonly number[] {
    if (!locale) return WEEKEND;
    let region: string | undefined;
    try {
        region = new Intl.Locale(locale).maximize().region;
    } catch {
        return WEEKEND;
    }
    return (
        WEEKENDS.find(([regions]) => region && regions.split(' ').includes(region))?.[1] ?? WEEKEND
    );
}

/** Whether 'YYYY-MM-DD' falls on one of `weekend`'s weekdays (`weekendDays`). */
export function isWeekendDay(day: string, weekend: readonly number[]): boolean {
    return weekend.includes(new Date(`${day}T00:00:00Z`).getUTCDay());
}

/** A block in a bar, as a tap reads it: its box in px from the bar's inline start. */
export interface AvailabilityTapBox {
    /** The box's inline start, in px from the bar's inline start. */
    from: number;
    /** Its inline end, in px. */
    to: number;
}

/** How far a tap beside a block still takes it, in px, where no gap is narrower. */
export const AVAILABILITY_TAP_SLOP = 20;

/**
 * The block a tap on a phone's bar takes, as its index in `boxes`, or `null` for a tap on free
 * time. `at` and the boxes are px from the bar's inline start, in its own reading direction, and
 * `width` is the bar's. The block whose box holds the tap wins (of two that overlap, the one that
 * starts later, which is drawn over the other). Else each block reaches `slop` px past each edge,
 * but never more than a third of the free gap to the next block, or to the bar's end, on that
 * side, so the middle third of every gap still books; of the blocks that reach the tap the nearest
 * edge wins, and at an equal distance the block that starts first.
 */
export function availabilityTapBlock(
    at: number,
    boxes: readonly AvailabilityTapBox[],
    width: number,
    slop: number = AVAILABILITY_TAP_SLOP,
): number | null {
    if (!Number.isFinite(at)) return null;
    const order = boxes
        .map((box, index) => ({ index, from: box.from, to: box.to }))
        .filter((box) => Number.isFinite(box.from) && Number.isFinite(box.to) && box.to > box.from)
        .sort((a, b) => a.from - b.from || a.to - b.to || a.index - b.index);
    const holding = order.filter((box) => box.from <= at && at <= box.to);
    if (holding.length > 0) {
        return holding.reduce((best, box) => (box.from >= best.from ? box : best)).index;
    }
    const reach = Math.max(0, slop);
    let best: { index: number; distance: number; from: number } | null = null;
    for (const box of order) {
        // The free gap on each side: to the nearest edge of another block, or to the bar's end.
        let before = Math.max(0, box.from);
        let after = Math.max(0, width - box.to);
        for (const other of order) {
            if (other === box) continue;
            if (other.to <= box.from) before = Math.min(before, box.from - other.to);
            else if (other.from >= box.to) after = Math.min(after, other.from - box.to);
            else {
                // One that overlaps this block takes the tap on the side it reaches past.
                if (other.from < box.from) before = 0;
                if (other.to > box.to) after = 0;
            }
        }
        const distance = at < box.from ? box.from - at : at - box.to;
        const side = at < box.from ? before : after;
        if (distance > Math.min(reach, side / 3)) continue;
        if (
            best === null ||
            distance < best.distance ||
            (distance === best.distance && box.from < best.from)
        ) {
            best = { index: box.index, distance, from: box.from };
        }
    }
    return best === null ? null : best.index;
}
