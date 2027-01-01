/*
 * The calendar view's grid maths: which days a month or a week shows, where a caller's events go
 * in them, and how a crowded day is cut. Days are 'YYYY-MM-DD' strings and day arithmetic runs on
 * a UTC clock, so a day is never 23 or 25 hours long here. Instants are read in ONE zone, the one
 * given (the runtime's own when none is), through `Intl.DateTimeFormat` alone: core needs no date
 * library.
 *
 * Nothing here loops on what it is given. A `date` that is not a day is today's date in the
 * runtime's zone (`calendarDate` tells a caller which), a week start that is not a whole day of
 * the week (0 to 6) is Monday, the ISO week and the date defaults' own, and a zone `Intl` refuses
 * is the runtime's own.
 */
import { formatLabel } from '../labels/format';
import { instantToWall, isTimeZone, wallToInstant } from './zonedTime';

/** What the grid maths reads of an event; a caller's own fields ride along untouched. */
export interface CalendarEventLike {
    id: string | number;
    /** An instant (an ISO string with an offset, or epoch ms), or a plain day for an all-day event. */
    start: string | number;
    /** As `start`. A plain day is the last day, inclusive; an instant is exclusive. */
    end?: string | number;
    allDay?: boolean;
}

/**
 * The views of the calendar: a month, a week, its work days, one day, a span of days from the date
 * (`days` in the options), and the week's agenda.
 */
export type CalendarViewKind = 'month' | 'week' | 'workweek' | 'day' | 'days' | 'agenda';

/** How far the agenda reaches: the week of its date (the default) or the month of its date. */
export type CalendarAgendaRange = 'week' | 'month';

/** What the range functions read beyond the view: how far the agenda reaches, how many days. */
export interface CalendarRangeOptions {
    /** The agenda's range: `'week'` (the default) or `'month'`, the month of the date. */
    agendaRange?: CalendarAgendaRange;
    /** How many days the `days` view shows from its date: 1 to 14, read by `calendarSpanDays`. */
    days?: number;
}

/** The fewest and the most days the `days` view shows, and how many when none is given. */
const SPAN_MIN = 1;
const SPAN_MAX = 14;
const SPAN_DEFAULT = 3;

/**
 * How many days the `days` view shows for `given`: a whole number from 1 to 14, cut to a whole
 * number and clamped into that range, and 3 when it is not a finite number.
 */
export function calendarSpanDays(given?: number): number {
    if (typeof given !== 'number' || !Number.isFinite(given)) return SPAN_DEFAULT;
    return Math.max(SPAN_MIN, Math.min(SPAN_MAX, Math.trunc(given)));
}

/** Whether the options ask for an agenda over a month. */
function monthAgenda(view: CalendarViewKind, options?: CalendarRangeOptions): boolean {
    return view === 'agenda' && options?.agendaRange === 'month';
}

/** One bar of an all-day or multi-day event within a week. */
export interface CalendarBar<E> {
    event: E;
    /** The first column it covers, 0 to 6. */
    startCol: number;
    /** How many columns it covers. */
    span: number;
    /** Its lane in the week, 0 at the top. */
    lane: number;
    /** It began in an earlier week. */
    continuesBefore: boolean;
    /** It goes on into a later week. */
    continuesAfter: boolean;
}

/**
 * One drawn row of a day cell: a timed event, or the piece of a bar that covers this day. A bar is
 * drawn as one piece per day, so that each day holds its own copy and the keyboard reaches a bar
 * from every day it covers.
 */
export interface CalendarDayRow<E> {
    kind: 'bar' | 'timed';
    event: E;
    /** The row in the cell, 0 at the top. */
    row: number;
    /** The event begins on this day (a bar draws its start edge and rounded start). */
    starts: boolean;
    /** The event ends on this day (a bar draws its rounded end). */
    ends: boolean;
    /** The piece on the day before, in this week, is drawn in the same row. */
    joinsBefore: boolean;
    /** The piece on the day after, in this week, is drawn in the same row. */
    joinsAfter: boolean;
    /** The piece carries the title: a timed row always, a bar where it does not join its left. */
    lead: boolean;
    /**
     * How many pieces in a row, this one first, the title of a lead piece is drawn across: 1 for a
     * timed row and for a bar that joins nothing after it. The later pieces carry no text of their
     * own.
     */
    reach: number;
    /**
     * How many lanes of the cell the row takes: 2 or 3 for a timed row of a month drawn on two or
     * three lines (`calendarMonth`'s `lines`), else 1 (a bar, "+n more" and a one-line row).
     */
    lanes: 1 | 2 | 3;
}

/** One day of a week as the grid draws it. */
export interface CalendarDay<E> {
    day: string;
    /** A day of another month in a month view. */
    outside: boolean;
    /** The day's timed events (that begin and end on it), in start order. */
    timed: E[];
    /** Every event the day holds: its bars in lane order, then its timed events. */
    all: E[];
    /** What is drawn in the cell. */
    rows: CalendarDayRow<E>[];
    /** How many of `all` are not drawn; "+n more" counts them. */
    hidden: number;
    /** The row "+n more" takes, or `null` when everything fits. */
    moreRow: number | null;
}

/** One week of a month view. */
export interface MonthWeek<E> {
    days: CalendarDay<E>[];
    bars: CalendarBar<E>[];
}

/** A timed block of a week view. */
export interface CalendarTimedBlock<E> {
    event: E;
    /** The column among the shown days, 0 first (0 to 6 in a whole week). */
    day: number;
    /** Minutes after midnight on the wall clock. */
    top: number;
    /** Minutes it lasts on the wall clock (30 for an event with no end). */
    height: number;
    /** Its column among the events it overlaps, 0 first. */
    column: number;
    /** How many columns its overlapping group shares. */
    columns: number;
    /** The event began on an earlier day: the block is the piece after midnight. */
    startsBefore: boolean;
    /** The event goes on into the next day: the block is the piece before midnight. */
    endsAfter: boolean;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;
const MINUTE = 60_000;
const DAY_MS = 86_400_000;
/** A timed event this long or longer is a bar; a shorter one stays in the hours, split at midnight. */
const BAR_MS = 24 * 60 * MINUTE;
/** How long an event with no end lasts for layout. */
const NO_END_MINUTES = 30;

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

function dayToUtc(day: string): number {
    const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
    const at = new Date(0);
    at.setUTCFullYear(y, m - 1, d);
    return at.getTime();
}

function utcToDay(ms: number): string {
    const at = new Date(ms);
    return `${pad(at.getUTCFullYear(), 4)}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
}

/** `day` moved by `n` days, on the calendar (never 23 or 25 hours). */
export function addDays(day: string, n: number): string {
    return utcToDay(dayToUtc(day) + n * DAY_MS);
}

/**
 * The day a `date` names: a 'YYYY-MM-DD' day, or the day at the head of a date-time
 * ('2026-12-09T10:00:00Z' is 9 December). `null` for anything else, an impossible day such as
 * '2026-02-30' included. A component draws today for `null` and says so in development.
 */
export function calendarDate(date: unknown): string | null {
    if (typeof date !== 'string') return null;
    const match = DAY_PREFIX.exec(date);
    if (!match) return null;
    const day = `${match[1]}-${match[2]}-${match[3]}`;
    const ms = dayToUtc(day);
    return Number.isFinite(ms) && utcToDay(ms) === day ? day : null;
}

/** `date` read as a day, or today in the runtime's zone. */
function readDay(date: unknown): string {
    const day = calendarDate(date);
    if (day !== null) return day;
    const now = new Date();
    return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A week start read as a whole day of the week, 0 (Sunday) to 6; Monday for anything else. */
function readWeekStart(weekStart: unknown): number {
    return typeof weekStart === 'number' &&
        Number.isInteger(weekStart) &&
        weekStart >= 0 &&
        weekStart <= 6
        ? weekStart
        : 1;
}

/** The zone to read in, checked once: one `Intl` accepts, else none (the runtime's own). */
function readZone(timeZone: string | undefined): string | undefined {
    return timeZone !== undefined && isTimeZone(timeZone) ? timeZone : undefined;
}

function weekdayOf(day: string): number {
    return new Date(dayToUtc(day)).getUTCDay();
}

function daysBetween(a: string, b: string): number {
    return Math.round((dayToUtc(b) - dayToUtc(a)) / 86_400_000);
}

function startOfWeek(day: string, weekStart: number): string {
    return addDays(day, -((weekdayOf(day) - weekStart + 7) % 7));
}

/**
 * The day ('YYYY-MM-DD') an instant falls on in `timeZone`, the runtime's own zone when none is
 * given or `Intl` refuses it. A plain day is returned as it is, whatever the zone. `''` for an
 * instant `Date` cannot read.
 */
export function zonedDay(instant: string | number, timeZone?: string): string {
    if (typeof instant === 'string' && DAY.test(instant)) return instant;
    return dayAt(msOf(instant), readZone(timeZone));
}

/**
 * The minutes after midnight that `timeZone`'s wall clock shows at an instant (the runtime's own
 * zone when none is given). On the day the clocks go back, two instants an hour apart can show the
 * same minutes. `NaN` for an instant `Date` cannot read.
 */
export function zonedMinutes(instant: string | number, timeZone?: string): number {
    const ms = msOf(instant);
    if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) return Number.NaN;
    const wall = instantToWall(new Date(ms).toISOString(), readZone(timeZone));
    if (!wall) return Number.NaN;
    const [h = 0, m = 0] = wall.time.split(':').map(Number);
    return h * 60 + m;
}

/** The ISO 8601 week number of `day`: weeks start on Monday and week 1 holds a Thursday. */
export function isoWeek(day: string): number {
    const thursday = addDays(day, 3 - ((weekdayOf(day) + 6) % 7));
    const january4 = `${thursday.slice(0, 4)}-01-04`;
    const firstThursday = addDays(january4, 3 - ((weekdayOf(january4) + 6) % 7));
    return 1 + Math.round(daysBetween(firstThursday, thursday) / 7);
}

/** The work days of a week, ISO weekdays 1 (Monday) to 7: Monday to Friday. */
const WORK_DAYS: readonly number[] = [1, 2, 3, 4, 5];

/**
 * `workDays` read as ISO weekdays, 1 (Monday) to 7 (Sunday): an entry that is not a whole number
 * in that range, or that repeats, is dropped, and an empty result is Monday to Friday.
 */
function readWorkDays(workDays: readonly number[] | undefined): Set<number> {
    const kept = new Set(
        (Array.isArray(workDays) ? workDays : []).filter(
            (day) => Number.isInteger(day) && day >= 1 && day <= 7,
        ),
    );
    return kept.size > 0 ? kept : new Set(WORK_DAYS);
}

/** The ISO weekday of `day`, 1 (Monday) to 7 (Sunday). */
function isoWeekday(day: string): number {
    return ((weekdayOf(day) + 6) % 7) + 1;
}

/**
 * The days a view shows for `date`, in order: the day itself for `day`, `days` days from it for
 * `days` (`calendarSpanDays`), the work days of its week (from `weekStart`, 0 is Sunday) for
 * `workweek`, the seven days of its week for `week` and `agenda`, and every day of the weeks that
 * cover its month for `month`. `workDays` are ISO weekdays, 1 (Monday) to 7, Monday to Friday by
 * default; invalid and repeated ones are dropped.
 */
export function calendarShownDays(
    view: CalendarViewKind,
    given: string,
    weekStart: number,
    workDays?: readonly number[],
    options?: CalendarRangeOptions,
): string[] {
    const date = readDay(given);
    if (view === 'day') return [date];
    if (view === 'days') {
        return Array.from({ length: calendarSpanDays(options?.days) }, (_, i) => addDays(date, i));
    }
    if (view === 'month') {
        const { start, end } = calendarRange('month', date, weekStart);
        return Array.from({ length: daysBetween(start, end) + 1 }, (_, i) => addDays(start, i));
    }
    const week = weekDays(startOfWeek(date, readWeekStart(weekStart)));
    if (view !== 'workweek') return week;
    const work = readWorkDays(workDays);
    return week.filter((day) => work.has(isoWeekday(day)));
}

/**
 * The first and last day a view shows for `date`: the weeks that cover its month, its week from
 * `weekStart` (0 is Sunday) for the week and the agenda, the first and the last of its week's
 * `workDays` for the work week, the day itself for the day view, and `days` days from it for the
 * `days` view, whatever the week start. With `agendaRange: 'month'` the agenda spans the month of
 * `date`, its first day to its last.
 */
export function calendarRange(
    view: CalendarViewKind,
    given: string,
    givenWeekStart: number,
    workDays?: readonly number[],
    options?: CalendarRangeOptions,
): { start: string; end: string } {
    const date = readDay(given);
    const weekStart = readWeekStart(givenWeekStart);
    if (view === 'day') return { start: date, end: date };
    if (view === 'days') {
        return { start: date, end: addDays(date, calendarSpanDays(options?.days) - 1) };
    }
    if (monthAgenda(view, options)) {
        const first = `${date.slice(0, 7)}-01`;
        return { start: first, end: addDays(`${addMonth(first, 1).slice(0, 7)}-01`, -1) };
    }
    if (view === 'workweek') {
        const days = calendarShownDays('workweek', date, weekStart, workDays);
        return { start: days[0]!, end: days[days.length - 1]! };
    }
    if (view === 'month') {
        const first = `${date.slice(0, 7)}-01`;
        const last = addDays(`${addMonth(first, 1).slice(0, 7)}-01`, -1);
        return {
            start: startOfWeek(first, weekStart),
            end: addDays(startOfWeek(last, weekStart), 6),
        };
    }
    const start = startOfWeek(date, weekStart);
    return { start, end: addDays(start, 6) };
}

function addMonth(day: string, n: number): string {
    const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
    const index = y * 12 + (m - 1) + n;
    const year = Math.floor(index / 12);
    const month = index - year * 12;
    const length = new Date(Date.UTC(2000, month + 1, 0)).getUTCDate();
    const days = month === 1 ? (isLeap(year) ? 29 : 28) : length;
    return `${pad(year, 4)}-${pad(month + 1)}-${pad(Math.min(d, days))}`;
}

function isLeap(year: number): boolean {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * The `date` `n` ranges away: the same day `n` months on for the month view (the month's last day
 * when it has fewer), `n` weeks on for the week and the agenda, `n` days on for the day view, and
 * for the work week `n` weeks on and then the first work day of that week (from `weekStart`, 0 is
 * Sunday, Monday when it is not given). An agenda over a month (`agendaRange: 'month'`) steps by
 * months, as the month view does, and the `days` view by its count of days.
 */
export function calendarStep(
    view: CalendarViewKind,
    date: string,
    n: number,
    workDays?: readonly number[],
    weekStart = 1,
    options?: CalendarRangeOptions,
): string {
    const day = readDay(date);
    const by = Number.isFinite(n) ? Math.trunc(n) : 0;
    if (view === 'month' || monthAgenda(view, options)) return addMonth(day, by);
    if (view === 'day') return addDays(day, by);
    if (view === 'days') return addDays(day, by * calendarSpanDays(options?.days));
    if (view === 'workweek') {
        return calendarShownDays('workweek', addDays(day, 7 * by), weekStart, workDays)[0]!;
    }
    return addDays(day, 7 * by);
}

/**
 * Whether a press on a month cell landed on the cell's own ground: the cell itself, or its first
 * row (the day number, and the day header beside it). A press on an event, on "+n more" or inside
 * a panel the cell holds is not, and neither is one whose target the cell does not contain (a
 * portalled panel's, which a framework may still deliver to the cell).
 */
export function calendarCellGround(cell: Element, target: EventTarget | null): boolean {
    if (target === cell) return true;
    if (!(target instanceof Element) || !cell.contains(target)) return false;
    let top: Element = target;
    while (top.parentElement !== null && top.parentElement !== cell) top = top.parentElement;
    return top.parentElement === cell && top === cell.firstElementChild;
}

/** `minutes` rounded to the nearest whole `step` (a step under 1 leaves them as they are). */
export function calendarSnap(minutes: number, step: number): number {
    if (!Number.isFinite(minutes)) return minutes;
    if (!Number.isFinite(step) || step < 1) return minutes;
    return Math.round(minutes / step) * step;
}

/** `ms` as an ISO string with the offset `zone` has at that instant: '2026-12-11T09:00:00+01:00'. */
function isoWithOffset(ms: number, zone: string | undefined): string {
    const wall = instantToWall(new Date(ms).toISOString(), zone);
    if (!wall) return new Date(ms).toISOString();
    const [h = 0, m = 0] = wall.time.split(':').map(Number);
    const wallMs = dayToUtc(wall.date) + (h * 60 + m) * MINUTE;
    // Seconds are not part of the wall: the offset is the whole minutes between the two.
    const offset = Math.round((wallMs - (ms - (ms % MINUTE))) / MINUTE);
    const sign = offset < 0 ? '-' : '+';
    const abs = Math.abs(offset);
    return `${wall.date}T${wall.time}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** The epoch ms at which `zone`'s clock shows `minutes` on `day`, the next existing minute when skipped. */
function wallMs(day: string, minutes: number, zone: string | undefined): number {
    let at = addDays(day, Math.floor(minutes / (24 * 60)));
    let left = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60);
    // A skipped minute (the hour the clocks jump in spring) is not shown: walk to the first that is.
    for (let i = 0; i <= 24 * 60; i += 1) {
        const time = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
        const ms = new Date(wallToInstant({ date: at, time }, zone)).getTime();
        const shown = instantToWall(new Date(ms).toISOString(), zone);
        if (shown && shown.date === at && shown.time === time) return ms;
        left += 1;
        if (left === 24 * 60) {
            left = 0;
            at = addDays(at, 1);
        }
    }
    return Number.NaN;
}

/**
 * The instant `timeZone`'s wall clock shows `minutes` after midnight on `day` (the runtime's own
 * zone when none is given), as an ISO string with the offset the zone has then. Minutes past
 * 24:00 run into the next day. A wall time the clocks skip moves to the next minute that exists:
 * 02:30 on the day Berlin springs forward is '03:00+02:00'.
 */
export function zonedInstant(day: string, minutes: number, timeZone?: string): string {
    const zone = readZone(timeZone);
    return isoWithOffset(wallMs(readDay(day), Math.round(minutes), zone), zone);
}

/** How long an event lasts in ms: its own length, or the 30 minutes an event with no end is drawn. */
function lengthOf(event: CalendarEventLike): number {
    const start = msOf(event.start);
    const end = event.end === undefined ? Number.NaN : msOf(event.end);
    return Number.isNaN(end) || end <= start ? NO_END_MINUTES * MINUTE : end - start;
}

/**
 * A timed event moved to start `to.minutes` after midnight on `to.day` in `timeZone`, its length
 * kept (an event with no end is given the 30 minutes it is drawn): the new start and end as ISO
 * strings with the zone's offset at each.
 */
export function calendarMoved(
    event: CalendarEventLike,
    to: { day: string; minutes: number },
    timeZone?: string,
): { start: string; end: string } {
    const zone = readZone(timeZone);
    const start = wallMs(readDay(to.day), Math.round(to.minutes), zone);
    return {
        start: isoWithOffset(start, zone),
        end: isoWithOffset(start + lengthOf(event), zone),
    };
}

/**
 * A timed event given a new end, `endMinutes` after midnight on its start's day in `timeZone`
 * (1440 is the next midnight): its start kept, both as ISO strings with the zone's offset. An
 * event with no end gets one.
 */
export function calendarResized(
    event: CalendarEventLike,
    endMinutes: number,
    timeZone?: string,
): { start: string; end: string } {
    const zone = readZone(timeZone);
    const start = msOf(event.start);
    const day = dayAt(start, zone);
    return {
        start: isoWithOffset(start, zone),
        end: isoWithOffset(wallMs(day, Math.round(endMinutes), zone), zone),
    };
}

/** An event read once: its days in the zone, its instants, and whether it spans days. */
interface Placed<E> {
    event: E;
    order: number;
    startDay: string;
    endDay: string;
    /** Epoch ms of a timed event's start; `null` for an all-day one. */
    startMs: number | null;
    /** Epoch ms of the end it is laid out to (its own, or 30 minutes on). */
    layoutEndMs: number | null;
    /** It is a bar: all-day, or timed and 24 hours or longer. */
    spans: boolean;
}

/** An instant's epoch ms; `NaN` for one `Date` cannot read. */
function msOf(instant: unknown): number {
    if (typeof instant === 'number') return instant;
    if (typeof instant !== 'string') return Number.NaN;
    return new Date(instant).getTime();
}

/** The day an instant falls on in a zone already checked; `''` for one that cannot be read. */
function dayAt(ms: number, zone: string | undefined): string {
    if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) return '';
    return instantToWall(new Date(ms).toISOString(), zone)?.date ?? '';
}

/**
 * Where an event falls. All-day: its start day to its end, where a plain day is the last day,
 * inclusive, and an instant is exclusive (an end at midnight is the day before). Timed: from its
 * start to its end, exclusive; one that lasts 24 hours or longer is a bar, a shorter one that
 * crosses midnight stays timed, on the days it touches.
 */
function place<E extends CalendarEventLike>(
    event: E,
    order: number,
    zone: string | undefined,
): Placed<E> | null {
    const plainStart = typeof event.start === 'string' && DAY.test(event.start);
    if (event.allDay === true || plainStart) {
        const startDay = plainStart ? (event.start as string) : dayAt(msOf(event.start), zone);
        if (startDay === '' || calendarDate(startDay) === null) return null;
        let endDay = startDay;
        if (typeof event.end === 'string' && DAY.test(event.end)) {
            endDay = event.end;
        } else if (event.end !== undefined) {
            endDay = dayAt(msOf(event.end) - 1, zone);
        }
        if (endDay === '' || endDay < startDay) endDay = startDay;
        return { event, order, startDay, endDay, startMs: null, layoutEndMs: null, spans: true };
    }
    const startMs = msOf(event.start);
    const startDay = dayAt(startMs, zone);
    if (startDay === '') return null;
    const endMs = event.end === undefined ? Number.NaN : msOf(event.end);
    const hasEnd = !Number.isNaN(endMs) && endMs > startMs && dayAt(endMs, zone) !== '';
    // An end is exclusive: an event that ends at midnight stays on the day it began.
    const endDay = hasEnd ? dayAt(endMs - 1, zone) : startDay;
    return {
        event,
        order,
        startDay,
        endDay,
        startMs,
        layoutEndMs: hasEnd ? endMs : startMs + NO_END_MINUTES * MINUTE,
        spans: hasEnd && endMs - startMs >= BAR_MS && endDay !== startDay,
    };
}

function byStart<E>(a: Placed<E>, b: Placed<E>): number {
    if (a.startDay !== b.startDay) return a.startDay < b.startDay ? -1 : 1;
    const sa = a.startMs ?? Number.NEGATIVE_INFINITY;
    const sb = b.startMs ?? Number.NEGATIVE_INFINITY;
    if (sa !== sb) return sa - sb;
    return a.order - b.order;
}

/**
 * Bars of the spanning events over shown days that need not be a whole week (a work week): a bar
 * is cut at a day that is not shown, one bar for each run of shown days it covers, with
 * `continuesBefore` and `continuesAfter` saying it goes on past the run. Columns count shown days.
 */
function barsOverDays<E>(spanning: Placed<E>[], days: readonly string[]): CalendarBar<E>[] {
    const first = days[0]!;
    const last = days[days.length - 1]!;
    const pieces: { p: Placed<E>; from: number; to: number }[] = [];
    for (const p of spanning) {
        if (p.startDay > last || p.endDay < first) continue;
        let from = -1;
        days.forEach((day, at) => {
            const covered = day >= p.startDay && day <= p.endDay;
            const joined = from !== -1 && daysBetween(days[at - 1]!, day) === 1;
            if (covered && from !== -1 && !joined) {
                pieces.push({ p, from, to: at - 1 });
                from = at;
            } else if (covered && from === -1) from = at;
            else if (!covered && from !== -1) {
                pieces.push({ p, from, to: at - 1 });
                from = -1;
            }
        });
        if (from !== -1) pieces.push({ p, from, to: days.length - 1 });
    }
    pieces.sort((a, b) => a.from - b.from || b.to - a.to || byStart(a.p, b.p));
    const laneEnds: number[] = [];
    return pieces.map(({ p, from, to }) => {
        let lane = laneEnds.findIndex((end) => end < from);
        if (lane === -1) lane = laneEnds.length;
        laneEnds[lane] = to;
        return {
            event: p.event,
            startCol: from,
            span: to - from + 1,
            lane,
            continuesBefore: p.startDay < days[from]!,
            continuesAfter: p.endDay > days[to]!,
        };
    });
}

/** Bars of the spanning events in one week, laned greedily (earlier, then longer, first). */
function barsOf<E>(spanning: Placed<E>[], weekStart: string): CalendarBar<E>[] {
    const weekEnd = addDays(weekStart, 6);
    const inWeek = spanning
        .filter((p) => p.startDay <= weekEnd && p.endDay >= weekStart)
        .sort((a, b) => {
            const sa = a.startDay < weekStart ? weekStart : a.startDay;
            const sb = b.startDay < weekStart ? weekStart : b.startDay;
            if (sa !== sb) return sa < sb ? -1 : 1;
            if (a.endDay !== b.endDay) return a.endDay > b.endDay ? -1 : 1;
            return byStart(a, b);
        });
    const laneEnds: number[] = [];
    return inWeek.map((p) => {
        const from = p.startDay < weekStart ? weekStart : p.startDay;
        const to = p.endDay > weekEnd ? weekEnd : p.endDay;
        const startCol = daysBetween(weekStart, from);
        const span = daysBetween(from, to) + 1;
        let lane = laneEnds.findIndex((end) => end < startCol);
        if (lane === -1) lane = laneEnds.length;
        laneEnds[lane] = startCol + span - 1;
        return {
            event: p.event,
            startCol,
            span,
            lane,
            continuesBefore: p.startDay < weekStart,
            continuesAfter: p.endDay > weekEnd,
        };
    });
}

/**
 * One day of a month drawn on two or three lines: `capacity` counts lanes, a bar keeps its week
 * lane and a timed row takes `lines` free lanes in a row. When the day does not fit, the last lane
 * is "+n more" and the rows above it hold what fits, in the order the one-line layout takes.
 */
function linedDay<E>(
    day: string,
    col: number,
    bars: CalendarBar<E>[],
    timedByDay: Map<string, Placed<E>[]>,
    placedOf: Map<E, Placed<E>>,
    month: string | null,
    capacity: number,
    lines: 2 | 3,
): CalendarDay<E> {
    const covering = bars
        .filter((b) => b.startCol <= col && col < b.startCol + b.span)
        .sort((a, b) => a.lane - b.lane);
    const timed = (timedByDay.get(day) ?? []).map((p) => p.event);
    const piece = (event: E, kind: 'bar' | 'timed', row: number): CalendarDayRow<E> => {
        const p = placedOf.get(event)!;
        return {
            kind,
            event,
            row,
            starts: kind === 'timed' || p.startDay === day,
            ends: kind === 'timed' || p.endDay === day,
            joinsBefore: false,
            joinsAfter: false,
            lead: true,
            reach: 1,
            lanes: kind === 'timed' ? lines : 1,
        };
    };
    /** Whether the `lines` lanes from `row` are all free. */
    const free = (taken: Set<number>, row: number) =>
        Array.from({ length: lines }, (_, i) => row + i).every((lane) => !taken.has(lane));
    /** Lays the day out in the lanes under `limit`; `all` says whether everything found a place. */
    const lay = (limit: number, moveBars: boolean): { rows: CalendarDayRow<E>[]; all: boolean } => {
        const taken = new Set<number>();
        const rows: CalendarDayRow<E>[] = [];
        let all = true;
        const waiting: CalendarBar<E>[] = [];
        for (const bar of covering) {
            if (bar.lane < limit) {
                taken.add(bar.lane);
                rows.push(piece(bar.event, 'bar', bar.lane));
            } else if (moveBars) waiting.push(bar);
            else all = false;
        }
        for (const bar of waiting) {
            let row = 0;
            while (taken.has(row)) row += 1;
            if (row >= limit) {
                all = false;
                continue;
            }
            taken.add(row);
            rows.push(piece(bar.event, 'bar', row));
        }
        for (const event of timed) {
            let row = 0;
            while (!free(taken, row)) row += 1;
            if (row + lines - 1 >= limit) {
                all = false;
                break;
            }
            for (let i = 0; i < lines; i += 1) taken.add(row + i);
            rows.push(piece(event, 'timed', row));
        }
        rows.sort((a, b) => a.row - b.row);
        return { rows, all };
    };
    const total = covering.length + timed.length;
    const whole = lay(capacity, true);
    const fits = whole.all;
    const rows = fits ? whole.rows : lay(capacity - 1, false).rows;
    return {
        day,
        outside: month !== null && day.slice(0, 7) !== month,
        timed,
        all: [...covering.map((b) => b.event), ...timed],
        rows,
        hidden: total - rows.length,
        moreRow: fits ? null : capacity - 1,
    };
}

/** Fills each day of a week: which bars and timed events it holds, and which fit `capacity` rows. */
function daysOf<E>(
    week: string[],
    bars: CalendarBar<E>[],
    timedByDay: Map<string, Placed<E>[]>,
    placedOf: Map<E, Placed<E>>,
    month: string | null,
    capacity: number,
    lines: 1 | 2 | 3 = 1,
): CalendarDay<E>[] {
    const days = week.map((day, col): CalendarDay<E> => {
        if (lines !== 1) {
            return linedDay(day, col, bars, timedByDay, placedOf, month, capacity, lines);
        }
        const covering = bars
            .filter((b) => b.startCol <= col && col < b.startCol + b.span)
            .sort((a, b) => a.lane - b.lane);
        const timed = (timedByDay.get(day) ?? []).map((p) => p.event);
        const total = covering.length + timed.length;
        const fits = total <= capacity;
        const limit = fits ? capacity : capacity - 1;
        const taken = new Set<number>();
        const rows: CalendarDayRow<E>[] = [];
        const piece = (event: E, kind: 'bar' | 'timed', row: number): CalendarDayRow<E> => {
            const p = placedOf.get(event)!;
            return {
                kind,
                event,
                row,
                starts: kind === 'timed' || p.startDay === day,
                ends: kind === 'timed' || p.endDay === day,
                joinsBefore: false,
                joinsAfter: false,
                lead: true,
                reach: 1,
                lanes: 1,
            };
        };
        const waiting: CalendarBar<E>[] = [];
        for (const bar of covering) {
            if (bar.lane < limit) {
                taken.add(bar.lane);
                rows.push(piece(bar.event, 'bar', bar.lane));
            } else if (fits) {
                waiting.push(bar);
            }
        }
        const free = (): number => {
            let row = 0;
            while (taken.has(row)) row += 1;
            return row;
        };
        for (const bar of waiting) {
            const row = free();
            taken.add(row);
            rows.push(piece(bar.event, 'bar', row));
        }
        for (const event of timed) {
            const row = free();
            if (row >= limit) break;
            taken.add(row);
            rows.push(piece(event, 'timed', row));
        }
        rows.sort((a, b) => a.row - b.row);
        return {
            day,
            outside: month !== null && day.slice(0, 7) !== month,
            timed,
            all: [...covering.map((b) => b.event), ...timed],
            rows,
            hidden: total - rows.length,
            moreRow: fits ? null : capacity - 1,
        };
    });
    // A bar's pieces join where the neighbouring day draws the same event in the same row.
    days.forEach((day, col) => {
        for (const row of day.rows) {
            if (row.kind !== 'bar') continue;
            const same = (other: CalendarDay<E> | undefined) =>
                other?.rows.some((r) => r.event === row.event && r.row === row.row) ?? false;
            row.joinsBefore = !row.starts && same(days[col - 1]);
            row.joinsAfter = !row.ends && same(days[col + 1]);
            row.lead = !row.joinsBefore;
        }
    });
    // A lead piece's title runs on over the pieces it joins.
    days.forEach((day, col) => {
        for (const row of day.rows) {
            if (row.kind !== 'bar' || !row.lead) continue;
            let reach = 1;
            while (
                days[col + reach - 1]?.rows.find((r) => r.event === row.event && r.row === row.row)
                    ?.joinsAfter
            ) {
                reach += 1;
            }
            row.reach = reach;
        }
    });
    return days;
}

/** Whether an event can touch the days `from` to `to` at all, read without a zone. */
function mayTouch(event: CalendarEventLike, fromMs: number, toMs: number): boolean {
    const startMs =
        typeof event.start === 'string' && DAY.test(event.start)
            ? dayToUtc(event.start)
            : msOf(event.start);
    if (!Number.isFinite(startMs)) return false;
    if (startMs > toMs) return false;
    const endMs =
        event.end === undefined
            ? startMs
            : typeof event.end === 'string' && DAY.test(event.end)
              ? dayToUtc(event.end) + DAY_MS
              : msOf(event.end);
    return !Number.isFinite(endMs) || endMs >= fromMs || startMs >= fromMs;
}

function read<E extends CalendarEventLike>(
    events: readonly E[],
    from: string,
    to: string,
    zone: string | undefined,
): { spanning: Placed<E>[]; timedByDay: Map<string, Placed<E>[]>; placedOf: Map<E, Placed<E>> } {
    const spanning: Placed<E>[] = [];
    const timedByDay = new Map<string, Placed<E>[]>();
    const placedOf = new Map<E, Placed<E>>();
    // Two days either side covers every zone's offset (no zone is more than 14 hours from UTC).
    const fromMs = dayToUtc(from) - 2 * DAY_MS;
    const toMs = dayToUtc(to) + 3 * DAY_MS;
    events.forEach((event, order) => {
        if (!mayTouch(event, fromMs, toMs)) return;
        const p = place(event, order, zone);
        if (!p || p.endDay < from || p.startDay > to) return;
        placedOf.set(event, p);
        if (p.spans) {
            spanning.push(p);
        } else {
            // One item on its first day; one that began before the range, on the range's first day.
            const day = p.startDay < from ? from : p.startDay;
            const list = timedByDay.get(day);
            if (list) list.push(p);
            else timedByDay.set(day, [p]);
        }
    });
    for (const list of timedByDay.values()) list.sort(byStart);
    return { spanning, timedByDay, placedOf };
}

function weekDays(start: string): string[] {
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * The month view of `date`: the weeks that cover its month, from `weekStart` (0 is Sunday). Per
 * week, the bars of all-day and multi-day events in lanes (an event across weeks is a bar in each,
 * with `continuesBefore` and `continuesAfter`), and per day its timed events in start order (equal
 * starts in the order given) and what fits `rows` rows: when the day holds more, the last row is
 * left for "+n more". A timed event of 24 hours or more across days is a bar; a shorter one that
 * crosses midnight is one item on its first day, or on the grid's first day when it began before.
 * `rows` is `Infinity` for no limit: every event of a day gets a row and no day keeps one for
 * '+n more'. With `lines` 2 or 3, `rows` counts lanes: a bar keeps its week's lane and a timed row
 * takes that many free lanes in a row (`lanes`), and "+n more" takes the last lane when the rest
 * does not fit; free lanes between bars too few for a row are left empty.
 */
export function calendarMonth<E extends CalendarEventLike>(
    date: string,
    weekStart: number,
    events: readonly E[],
    timeZone?: string,
    rows = 3,
    lines: 1 | 2 | 3 = 1,
): MonthWeek<E>[] {
    const day = readDay(date);
    const zone = readZone(timeZone);
    const capacity =
        rows === Number.POSITIVE_INFINITY || (Number.isInteger(rows) && rows >= 1) ? rows : 3;
    const { start, end } = calendarRange('month', day, weekStart);
    const { spanning, timedByDay, placedOf } = read(events, start, end, zone);
    const month = day.slice(0, 7);
    const weeks: MonthWeek<E>[] = [];
    const count = Math.round((daysBetween(start, end) + 1) / 7);
    for (let i = 0; i < count; i += 1) {
        const at = addDays(start, 7 * i);
        const bars = barsOf(spanning, at);
        weeks.push({
            days: daysOf(
                weekDays(at),
                bars,
                timedByDay,
                placedOf,
                month,
                capacity,
                lines === 2 || lines === 3 ? lines : 1,
            ),
            bars,
        });
    }
    return weeks;
}

/**
 * The week view of `date`: its seven days from `weekStart`, the all-day row (bars, the lanes they
 * take, and each day's pieces) and the timed blocks. A block is placed by the minutes its zone's
 * wall clock shows; blocks that overlap, directly or through one another, share their group's
 * width in equal columns, each taking the first column free at its start (no cascade). A timed
 * event shorter than 24 hours that crosses midnight is two blocks, one either side of it. With
 * `days` (in order, as `calendarShownDays` gives them for a work week or a day) only those days are
 * laid out: a block's `day` and a bar's `startCol` and `span` count them, and a bar over a day
 * that is not shown is cut at it.
 */
export function calendarWeek<E extends CalendarEventLike>(
    date: string,
    weekStart: number,
    events: readonly E[],
    timeZone?: string,
    shown?: readonly string[],
): {
    days: string[];
    allDay: CalendarBar<E>[];
    lanes: number;
    cells: CalendarDay<E>[];
    timed: CalendarTimedBlock<E>[];
} {
    const zone = readZone(timeZone);
    const week = calendarRange('week', date, weekStart);
    const given = (shown ?? []).filter((day) => calendarDate(day) === day);
    const days = given.length > 0 ? [...given] : weekDays(week.start);
    const start = given.length > 0 ? days[0]! : week.start;
    const end = given.length > 0 ? days[days.length - 1]! : week.end;
    const { spanning, timedByDay, placedOf } = read(events, start, end, zone);
    const allDay = given.length > 0 ? barsOverDays(spanning, days) : barsOf(spanning, start);
    const cells = daysOf(days, allDay, new Map(), placedOf, null, Number.POSITIVE_INFINITY);
    /** One day's piece of a timed event, with the instants it is grouped by. */
    interface Piece {
        p: Placed<E>;
        top: number;
        bottom: number;
        fromMs: number;
        toMs: number;
        startsBefore: boolean;
        endsAfter: boolean;
    }
    const pieces = new Map<string, Piece[]>(days.map((day) => [day, []]));
    for (const list of timedByDay.values()) {
        for (const p of list) {
            const startMs = p.startMs!;
            const endMs = p.layoutEndMs!;
            const top = zonedMinutes(startMs, zone);
            const endMinutes = zonedMinutes(endMs, zone);
            if (p.endDay === p.startDay) {
                const lasts = Math.round((endMs - startMs) / MINUTE);
                // The wall clock; past midnight (a no-end event late in the day) it stops at 24:00.
                const bottom = endMinutes > top ? endMinutes : Math.min(top + lasts, 24 * 60);
                pieces.get(p.startDay)?.push({
                    p,
                    top,
                    bottom,
                    fromMs: startMs,
                    toMs: endMs,
                    startsBefore: false,
                    endsAfter: false,
                });
                continue;
            }
            // Across midnight: to 24:00 on the first day, from 00:00 on the last.
            for (
                let day = p.startDay, i = 0;
                day <= p.endDay && i < 3;
                day = addDays(day, 1), i += 1
            ) {
                const first = day === p.startDay;
                const last = day === p.endDay;
                const from = first ? top : 0;
                const to = last ? endMinutes : 24 * 60;
                pieces.get(day)?.push({
                    p,
                    top: from,
                    bottom: to,
                    fromMs: first ? startMs : endMs - (endMinutes - from) * MINUTE,
                    toMs: last ? endMs : startMs + (to - top) * MINUTE,
                    startsBefore: !first,
                    endsAfter: !last,
                });
            }
        }
    }
    const timed: CalendarTimedBlock<E>[] = [];
    days.forEach((day, column) => {
        const list = pieces.get(day)!.sort((a, b) => a.fromMs - b.fromMs || a.p.order - b.p.order);
        let group: CalendarTimedBlock<E>[] = [];
        let groupEnd = Number.NEGATIVE_INFINITY;
        let columnEnds: number[] = [];
        const close = () => {
            for (const block of group) block.columns = columnEnds.length;
            group = [];
            columnEnds = [];
        };
        for (const piece of list) {
            if (piece.fromMs >= groupEnd) close();
            let col = columnEnds.findIndex((endMs) => endMs <= piece.fromMs);
            if (col === -1) col = columnEnds.length;
            columnEnds[col] = piece.toMs;
            groupEnd = Math.max(groupEnd, piece.toMs);
            const block: CalendarTimedBlock<E> = {
                event: piece.p.event,
                day: column,
                top: piece.top,
                height: Math.max(piece.bottom - piece.top, 0),
                column: col,
                columns: 1,
                startsBefore: piece.startsBefore,
                endsAfter: piece.endsAfter,
            };
            group.push(block);
            timed.push(block);
        }
        close();
    });
    const lanes = allDay.reduce((n, bar) => Math.max(n, bar.lane + 1), 0);
    return { days, allDay, lanes, cells, timed };
}

/**
 * The agenda of `date`'s week, or of its month with `agendaRange: 'month'`: each day that has
 * events, with its events (all-day and multi-day ones first, on every day they cover, then the
 * timed ones in start order). Days without events are left out. A timed event across midnight is
 * one item on its first day, or on the range's first day when it began before it, so every view
 * shows the part in range. The compact list and the components' agenda print a day's parts with
 * `calendarDayPieces`, which also lists a short night job on its second day.
 */
export function calendarAgenda<E extends CalendarEventLike>(
    date: string,
    weekStart: number,
    events: readonly E[],
    timeZone?: string,
    options?: CalendarRangeOptions,
): { day: string; events: E[] }[] {
    const { start, end } = calendarRange('agenda', date, weekStart, undefined, options);
    const { spanning, timedByDay } = read(events, start, end, readZone(timeZone));
    spanning.sort(byStart);
    return Array.from({ length: daysBetween(start, end) + 1 }, (_, i) => addDays(start, i))
        .map((day) => ({
            day,
            events: [
                ...spanning.filter((p) => p.startDay <= day && day <= p.endDay).map((p) => p.event),
                ...(timedByDay.get(day) ?? []).map((p) => p.event),
            ],
        }))
        .filter((entry) => entry.events.length > 0)
        .filter((entry) => entry.day >= start && entry.day <= end);
}

/** One event's part on one day, as the compact list and the agenda print it. */
export interface CalendarDayPiece<E> {
    event: E;
    /** The day the piece is drawn on, 'YYYY-MM-DD'. */
    day: string;
    /** The event is all-day (`allDay`, or a plain-day start). */
    allDay: boolean;
    /** A timed event that began on an earlier day: the piece starts at 00:00. */
    startsBefore: boolean;
    /** A timed event that goes on into a later day: the piece ends at 24:00. */
    endsAfter: boolean;
}

/**
 * The events that touch one day, each with the part of it that falls on that day: an all-day event
 * on every day it covers, a timed event of 24 hours or more on every day it covers, and a shorter
 * one that crosses midnight on both of its days. All-day events come first, earlier start days
 * first and then in the order given; then the timed parts, by the minute the part starts on the
 * day's wall clock (0 for a part that began on an earlier day), then by the event's start, then in
 * the order given. A `day` that is not a day is today in the runtime's zone.
 */
export function calendarDayPieces<E extends CalendarEventLike>(
    day: string,
    events: readonly E[],
    timeZone?: string,
): CalendarDayPiece<E>[] {
    const at = readDay(day);
    const zone = readZone(timeZone);
    const { placedOf } = read(events, at, at, zone);
    const placed = [...placedOf.values()];
    const allDay = placed.filter((p) => p.startMs === null).sort(byStart);
    const minuteOf = (p: Placed<E>): number =>
        p.startDay < at ? 0 : zonedMinutes(p.startMs!, zone);
    const timed = placed
        .filter((p) => p.startMs !== null)
        .map((p) => ({ p, minute: minuteOf(p) }))
        .sort((a, b) => a.minute - b.minute || a.p.startMs! - b.p.startMs! || a.p.order - b.p.order)
        .map(({ p }) => p);
    return [...allDay, ...timed].map((p) => ({
        event: p.event,
        day: at,
        allDay: p.startMs === null,
        startsBefore: p.startMs !== null && at > p.startDay,
        endsAfter: p.startMs !== null && at < p.endDay,
    }));
}

/**
 * A day's part of an event as the compact list and the agenda print it: the all-day word for an
 * all-day event and for a part that covers the whole day (a middle day, a first day that starts at
 * midnight, or a part from midnight to the next), its start to the end of the day on a first day ("14:00–24:00"), the start of the day
 * to its end on a last day ("00:00–11:00"), and otherwise what `calendarEventTime` prints. An end
 * at exactly the next midnight is written as the end of the day ("22:00–24:00"), in the language's
 * way (`CalendarText.dayEnd`, else "24:00").
 */
export function calendarPieceTime(
    piece: CalendarDayPiece<CalendarEventLike>,
    text: CalendarText,
    allDay: string,
): string {
    const { event } = piece;
    if (piece.allDay || calendarIsAllDay(event)) return allDay;
    const zone = text.timeZone;
    const startMs = msOf(event.start);
    const endMs = event.end === undefined ? Number.NaN : msOf(event.end);
    const endsAtMidnight =
        Number.isFinite(endMs) &&
        endMs > startMs &&
        zonedMinutes(endMs, zone) === 0 &&
        zonedDay(endMs, zone) === addDays(piece.day, 1);
    const fromMidnight = piece.startsBefore || zonedMinutes(startMs, zone) === 0;
    const toMidnight = piece.endsAfter || endsAtMidnight;
    if (fromMidnight && toMidnight) return allDay;
    const dayStart = text.dayStart?.() ?? text.hour(0);
    const dayEnd = text.dayEnd?.() ?? '24:00';
    if (piece.startsBefore) return `${dayStart}–${text.time(endMs)}`;
    if (toMidnight) return `${text.time(startMs)}–${dayEnd}`;
    return calendarEventTime(event, text, allDay);
}

/**
 * Where a day's part of an event stands at `now` (epoch ms), as the wall draws today's events:
 * `'ended'` once its end has passed, `'now'` from its start until its end, and `null` before it,
 * for an all-day part, and for a start that does not read. An event with no end lasts the 30
 * minutes it is drawn. The caller asks it of today's parts only.
 */
export function calendarPieceState(
    piece: CalendarDayPiece<CalendarEventLike>,
    now: number,
): 'ended' | 'now' | null {
    const { event } = piece;
    if (piece.allDay || calendarIsAllDay(event)) return null;
    const startMs = msOf(event.start);
    if (!Number.isFinite(startMs) || !Number.isFinite(now)) return null;
    const endMs = startMs + lengthOf(event);
    if (endMs <= now) return 'ended';
    return startMs <= now ? 'now' : null;
}

/**
 * The language the calendar writes in: `given` (the caller's prop, a default, or the document's
 * `lang`, in that order, which the component reads) when `Intl` accepts it, else the runtime's own
 * default language. One rule for headings, weekday names and times.
 */
export function calendarLocale(given?: string): string {
    if (given) {
        try {
            const [tag] = Intl.getCanonicalLocales(given);
            if (tag) return tag;
        } catch {
            // A tag `Intl` refuses is no tag.
        }
    }
    return new Intl.DateTimeFormat().resolvedOptions().locale;
}

/** The calendar's words for days and times, in one language and one zone. */
export interface CalendarText {
    /** The zone times are written in, as checked: `undefined` for the runtime's own. */
    readonly timeZone: string | undefined;
    /**
     * The range title: "December 2026" for a month, and for an agenda over a month
     * (`agendaRange: 'month'`), "7–13 December 2026" for a week, the work days' range for a work
     * week (`workDays`, Monday to Friday by default) and the day for a day.
     */
    title(
        view: CalendarViewKind,
        date: string,
        weekStart: number,
        workDays?: readonly number[],
        options?: CalendarRangeOptions,
    ): string;
    /** A short weekday name: "Wed". */
    weekday(day: string): string;
    /** The full date of a day: "Wednesday 9 December". */
    dayName(day: string): string;
    /** A day's name cut short, for a narrow head: "Wed 9 Dec". */
    dayNameShort?(day: string): string;
    /** The full date of a day with its year: "Wednesday, 9 December 2026". */
    fullDate(day: string): string;
    /** A day and month: "9 December". */
    day(day: string): string;
    /** The number of a day in its month, in the language's digits and nothing else: "9". */
    dayNumber(day: string): string;
    /** A whole number in the language's digits, a week number say: "50". */
    number(n: number): string;
    /** The wall time of an instant in the zone: "09:00". */
    time(instant: string | number): string;
    /** An hour of the day as the language writes a time: "08:00". */
    hour(hour: number): string;
    /** Midnight as the language writes the start of a day: "00:00", or "12:00 AM". */
    dayStart?(): string;
    /**
     * The end of a day: "24:00" in a language that writes the 24-hour clock, in its own digits, and
     * its own midnight in one that writes a 12-hour clock ("12:00 AM").
     */
    dayEnd?(): string;
    /** A weekday's whole name, as the wall heads a day: "Wednesday". */
    weekdayName?(day: string): string;
    /** A day and a short month, as the wall dates a day: "9 Dec". */
    shortDay?(day: string): string;
}

/**
 * The words of `locale` for days and times. Days are written in UTC (they are calendar days), and
 * times in `timeZone`, the runtime's own when none is given or `Intl` refuses it. The grid is
 * Gregorian, so every date is written in the Gregorian calendar whatever the language's own
 * calendar is (a Persian or a Buddhist year would name a different month over the same days),
 * and in the language's own digits, in headings and day numbers alike. Build it once per language
 * and zone: it holds fourteen formatters.
 */
export function calendarText(locale: string, timeZone?: string): CalendarText {
    const zone = readZone(timeZone);
    const day = (options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
    const month = day({ month: 'long', year: 'numeric' });
    const range = day({ day: 'numeric', month: 'long', year: 'numeric' });
    const weekday = day({ weekday: 'short' });
    const full = day({ weekday: 'long', day: 'numeric', month: 'long' });
    const fullShort = day({ weekday: 'short', day: 'numeric', month: 'short' });
    const fullYear = day({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const short = day({ day: 'numeric', month: 'long' });
    const weekdayLong = day({ weekday: 'long' });
    const shortMonth = day({ day: 'numeric', month: 'short' });
    const dayNumber = day({ day: 'numeric' });
    const numbers = new Intl.NumberFormat(locale, { useGrouping: false });
    const time = new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        calendar: 'gregory',
        ...(zone ? { timeZone: zone } : {}),
    });
    const hour = day({ hour: '2-digit', minute: '2-digit' });
    // The end of a day is 24:00 where the language writes a 24-hour clock, else its own midnight.
    const cycle = hour.resolvedOptions().hourCycle;
    const endOfDay = day({ hour: '2-digit', minute: '2-digit', hourCycle: 'h24' });
    const midnight = () => hour.format(Date.UTC(2000, 0, 1, 0));
    return {
        timeZone: zone,
        hour: (h) => hour.format(Date.UTC(2000, 0, 1, h)),
        dayStart: midnight,
        dayEnd: () =>
            cycle === 'h23' || cycle === 'h24' ? endOfDay.format(Date.UTC(2000, 0, 1)) : midnight(),
        title(view, date, weekStart, workDays, options) {
            const at = readDay(date);
            if (view === 'month' || monthAgenda(view, options)) {
                return month.format(dayToUtc(`${at.slice(0, 7)}-01`));
            }
            const { start, end } = calendarRange(view, at, weekStart, workDays, options);
            return range.formatRange(dayToUtc(start), dayToUtc(end));
        },
        weekday: (d) => weekday.format(dayToUtc(readDay(d))),
        dayName: (d) => full.format(dayToUtc(readDay(d))),
        dayNameShort: (d) => fullShort.format(dayToUtc(readDay(d))),
        weekdayName: (d) => weekdayLong.format(dayToUtc(readDay(d))),
        shortDay: (d) => shortMonth.format(dayToUtc(readDay(d))),
        fullDate: (d) => fullYear.format(dayToUtc(readDay(d))),
        day: (d) => short.format(dayToUtc(readDay(d))),
        // The `day` part alone: some languages write a suffix after it ("9日", "9일").
        dayNumber: (d) =>
            dayNumber.formatToParts(dayToUtc(readDay(d))).find((part) => part.type === 'day')
                ?.value ?? numbers.format(Number(readDay(d).slice(8))),
        number: (n) => numbers.format(n),
        time(instant) {
            const ms = msOf(instant);
            return Number.isFinite(ms) && Math.abs(ms) <= 8.64e15 ? time.format(ms) : '';
        },
    };
}

/** Whether an event is drawn as all-day: it says so, or its start is a plain day. */
export function calendarIsAllDay(event: CalendarEventLike): boolean {
    return event.allDay === true || (typeof event.start === 'string' && DAY.test(event.start));
}

/**
 * An event's time as the week and the agenda print it: the all-day word, its start and end
 * ("09:00–10:30"), or its start alone when it has no end or its end is not after its start.
 */
export function calendarEventTime(
    event: CalendarEventLike,
    text: CalendarText,
    allDay: string,
): string {
    if (calendarIsAllDay(event)) return allDay;
    const start = msOf(event.start);
    const end = event.end === undefined ? Number.NaN : msOf(event.end);
    if (Number.isNaN(end) || end <= start) return text.time(start);
    return `${text.time(start)}–${text.time(end)}`;
}

/** The words an event's name may add: its days, and that a piece goes on from an earlier day. */
export interface CalendarNameWords {
    /** The days of an event over more than one day; `{start}` and `{end}` are its first and last. */
    span?: string;
    /** Added to the name of a piece on a later day than the event's first. */
    continued?: string;
    /** The day the named piece is drawn on, 'YYYY-MM-DD'. */
    day?: string;
    /** The day's part of the event that is named: the name then says that part's time. */
    piece?: CalendarDayPiece<CalendarEventLike>;
    /** The event's state in words ("tentative", "cancelled"), read after the title and the detail. */
    state?: string;
}

/**
 * An event's accessible name: its time, its title, its `detail`, its state (`words.state`), its days when it covers more
 * than one (with `words.span`), that it goes on from an earlier day (with `words.continued`, on a
 * piece drawn on a later `words.day`), and the caller's status, joined with ", ". The time is the all-day word for
 * an all-day event, the start and end for a timed event that crosses midnight, else the start;
 * with `words.piece`, it is that part's time as `calendarPieceTime` prints it.
 */
export function calendarEventName(
    event: CalendarEventLike & { title: string; detail?: string; status?: string },
    text: CalendarText,
    allDay: string,
    words: CalendarNameWords = {},
): string {
    const placed = place(event, 0, text.timeZone);
    let time: string;
    if (words.piece) time = calendarPieceTime(words.piece, text, allDay);
    else if (calendarIsAllDay(event)) time = allDay;
    else if (placed && placed.endDay !== placed.startDay && !placed.spans) {
        time = calendarEventTime(event, text, allDay);
    } else time = text.time(event.start);
    const parts = [time, event.title, event.detail ?? '', words.state ?? ''];
    if (placed && placed.spans && placed.endDay !== placed.startDay && words.span) {
        parts.push(
            formatLabel(words.span, {
                start: text.day(placed.startDay),
                end: text.day(placed.endDay),
            }),
        );
    }
    if (placed && words.continued && words.day !== undefined && words.day > placed.startDay) {
        parts.push(words.continued);
    }
    parts.push(event.status ?? '');
    return parts.filter((part) => part !== undefined && part !== '').join(', ');
}
