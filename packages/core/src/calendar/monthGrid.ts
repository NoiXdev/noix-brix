/*
 * A small month as the month navigator draws it, and the keys every calendar grid shares: six
 * weeks from the week start whatever the month, each with its ISO week number, the days past a
 * `min` or a `max` marked unavailable, the band of a range a main view shows, the marks a caller
 * gives for days, and where an arrow, Home, End or a page key moves to. Days are 'YYYY-MM-DD'
 * strings and months 'YYYY-MM' strings; day arithmetic runs on the calendar view's UTC clock, so
 * a day is never 23 or 25 hours long here, and an instant is read in one zone with that module's
 * own rules.
 *
 * Nothing here loops on what it is given: a month that is not one is `null` from `calendarMonthOf`
 * and the caller decides what to draw, a week start that is not a whole day of the week is Monday,
 * and an event spread over its days is cut at the range it is asked for, or at a year without one.
 */
import { addDays, calendarDate, isoWeek, zonedDay, type CalendarEventLike } from './calendarView';
import { isTimeZone } from './zonedTime';

/** The tones a month's mark can take: the badge's semantic tones, by name. */
export type MonthMarkTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** A day the caller marks: it has events. */
export interface MonthMark {
    /** The day, 'YYYY-MM-DD'. */
    day: string;
    /** The dot's tone; neutral when not given. */
    tone?: MonthMarkTone;
    /**
     * How many events the day has, read in its name. Without it the name says only that the day
     * has events; 0 marks nothing, for a caller that writes a count for every day.
     */
    count?: number;
}

/** A day's mark as it is drawn: one tone, and the count when every mark for the day gave one. */
export interface MonthMarkReading {
    tone: MonthMarkTone;
    count?: number;
}

/** One day of the month grid. */
export interface MonthGridDay {
    day: string;
    /** A day of the month before or after the one on show. */
    outside: boolean;
    /** Past `min` or `max`: drawn, never pressed, never reached by a key. */
    disabled: boolean;
}

/** One week of the month grid. */
export interface MonthGridWeek {
    /** The week's first day, in the column the week start gives it. */
    start: string;
    /** The ISO week number of the week's fourth day, which most of its days carry. */
    week: number;
    days: MonthGridDay[];
}

/** Where a key lands in a calendar grid: a day, or a week's number in front of its row. */
export type CalendarGridSpot = { kind: 'day'; day: string } | { kind: 'week'; start: string };

/** The parts of a key event the grid reads. */
export interface CalendarGridKeyEvent {
    key: string;
    shiftKey?: boolean;
    ctrlKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
}

/** What a grid's keys need to know besides the key. */
export interface CalendarGridKeyOptions {
    /** The first column, 0 (Sunday) to 6; Monday for anything else. */
    weekStart: number;
    /** Left and right follow a right-to-left reading direction. */
    rtl?: boolean;
    /** The first day a key may land on, 'YYYY-MM-DD'. */
    min?: string;
    /** The last day a key may land on, 'YYYY-MM-DD'. */
    max?: string;
    /** The rows carry pressable week numbers, which the keys reach from a week's first day. */
    weekColumn?: boolean;
    /**
     * The first days of the first and the last week the grid draws. A week number's ArrowUp and
     * ArrowDown stop at them, as a listbox's arrows stop at its ends.
     */
    weeks?: { first: string; last: string };
}

const MONTH = /^(\d{4})-(\d{2})$/;
const WEEKS = 6;
/** How far one event is spread over its days when no range cuts it: a year. */
const SPREAD_LIMIT = 366;
/** The tones from the most urgent; a day with several marks takes the first it has. */
const URGENCY: readonly MonthMarkTone[] = ['danger', 'warning', 'info', 'success', 'neutral'];

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

function readWeekStart(weekStart: unknown): number {
    return typeof weekStart === 'number' &&
        Number.isInteger(weekStart) &&
        weekStart >= 0 &&
        weekStart <= 6
        ? weekStart
        : 1;
}

function weekdayOf(day: string): number {
    return new Date(`${day}T00:00:00Z`).getUTCDay();
}

function weekFirst(day: string, weekStart: number): string {
    return addDays(day, -((weekdayOf(day) - weekStart + 7) % 7));
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function monthLength(year: number, month: number): number {
    if (month !== 2) return DAYS_IN_MONTH[month - 1] ?? 31;
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
}

/**
 * The month a value names, 'YYYY-MM': a month as it is, or the month of a day or a date-time
 * ('2026-12-09' and '2026-12-09T10:00:00Z' are '2026-12'). `null` for anything else, a thirteenth
 * month included.
 */
export function calendarMonthOf(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const match = MONTH.exec(value);
    if (match) {
        const month = Number(match[2]);
        return month >= 1 && month <= 12 ? value : null;
    }
    const day = calendarDate(value);
    return day === null ? null : day.slice(0, 7);
}

/** `month` ('YYYY-MM') moved by `n` months; the month itself for a month that is not one. */
export function addMonths(month: string, n: number): string {
    const read = calendarMonthOf(month);
    if (read === null) return month;
    const by = Number.isFinite(n) ? Math.trunc(n) : 0;
    const index = Number(read.slice(0, 4)) * 12 + Number(read.slice(5, 7)) - 1 + by;
    const year = Math.floor(index / 12);
    return `${pad(year, 4)}-${pad(index - year * 12 + 1)}`;
}

/** `day` moved by `n` months, kept on its day of the month, or the month's last when it has fewer. */
function addMonthsToDay(day: string, n: number): string {
    const month = addMonths(day.slice(0, 7), n);
    const length = monthLength(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
    return `${month}-${pad(Math.min(Number(day.slice(8, 10)), length))}`;
}

function clampDay(day: string, min?: string, max?: string): string {
    if (min && day < min) return min;
    if (max && day > max) return max;
    return day;
}

/**
 * The weeks a month navigator draws for `month` ('YYYY-MM'): always six, from `weekStart` (0 is
 * Sunday), so the grid's height never changes between months. Each carries the ISO week number of
 * its fourth day (the calendar view's rule, which gives a week that starts on Sunday the number
 * most of its days carry), and each day says whether it belongs to another month and whether it
 * lies past `min` or `max`. An empty list for a month that is not one.
 */
export function monthGrid(
    month: string,
    weekStart: number,
    bounds: { min?: string; max?: string } = {},
): MonthGridWeek[] {
    const read = calendarMonthOf(month);
    if (read === null) return [];
    const first = weekFirst(`${read}-01`, readWeekStart(weekStart));
    return Array.from({ length: WEEKS }, (_, row) => {
        const start = addDays(first, row * 7);
        return {
            start,
            week: isoWeek(addDays(start, 3)),
            days: Array.from({ length: 7 }, (_, col) => {
                const day = addDays(start, col);
                return {
                    day,
                    outside: day.slice(0, 7) !== read,
                    disabled: Boolean(
                        (bounds.min && day < bounds.min) || (bounds.max && day > bounds.max),
                    ),
                };
            }),
        };
    });
}

/**
 * The part of a range (`start` to `end`, inclusive days) a month navigator draws as its band: the
 * range cut to the six weeks of `month`, or `null` when nothing of it is on show, when it is not a
 * range of days, or when it covers the whole month, because the grid then is the range.
 */
export function monthBand(
    range: { start: string; end: string } | undefined | null,
    month: string,
    weekStart: number,
): { start: string; end: string } | null {
    if (!range) return null;
    const start = calendarDate(range.start);
    const end = calendarDate(range.end);
    const read = calendarMonthOf(month);
    if (start === null || end === null || read === null || end < start) return null;
    const first = `${read}-01`;
    const last = `${read}-${pad(monthLength(Number(read.slice(0, 4)), Number(read.slice(5, 7))))}`;
    if (start <= first && end >= last) return null;
    const gridFirst = weekFirst(first, readWeekStart(weekStart));
    const gridLast = addDays(gridFirst, WEEKS * 7 - 1);
    const from = start < gridFirst ? gridFirst : start;
    const to = end > gridLast ? gridLast : end;
    return from > to ? null : { start: from, end: to };
}

/**
 * Where a key moves in a calendar grid, from a day or from a week's number, or `null` for a key the
 * grid leaves to the browser. ArrowLeft and ArrowRight move a day in the reading direction (from a
 * week's first day, back reaches its number when `weekColumn` is set, and forward from a number
 * reaches its first day), ArrowUp and ArrowDown a week (a number to the next), Home and End to the
 * week's first and last day, PageUp and PageDown a month keeping the day (the month's last when it
 * has fewer), and a year with Shift. An arrow, Home, End or a page key with Alt, Ctrl or Meta is
 * left to the browser, and so is every other key. A day past `min` or `max` is never landed on: the
 * move stops at the bound, and a week wholly past one is not reached. Back from the first available
 * day of a week that starts before `min` reaches that week's number, and a number's ArrowUp and
 * ArrowDown stop at the first and the last of `weeks`.
 */
export function calendarGridKey(
    event: CalendarGridKeyEvent,
    from: CalendarGridSpot,
    options: CalendarGridKeyOptions,
): CalendarGridSpot | null {
    if (event.altKey || event.ctrlKey || event.metaKey) return null;
    const weekStart = readWeekStart(options.weekStart);
    const forward = options.rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = options.rtl ? 'ArrowRight' : 'ArrowLeft';
    const { min, max } = options;
    const day = (at: string): CalendarGridSpot => ({ kind: 'day', day: clampDay(at, min, max) });
    if (from.kind === 'week') {
        const { weeks } = options;
        const week = (start: string): CalendarGridSpot | null =>
            (min && addDays(start, 6) < min) ||
            (max && start > max) ||
            (weeks && (start < weeks.first || start > weeks.last))
                ? null
                : { kind: 'week', start };
        switch (event.key) {
            case forward:
                return day(from.start);
            case back:
                return from;
            case 'ArrowUp':
                return week(addDays(from.start, -7)) ?? from;
            case 'ArrowDown':
                return week(addDays(from.start, 7)) ?? from;
            default:
                return null;
        }
    }
    const at = from.day;
    const first = weekFirst(at, weekStart);
    const years = event.shiftKey ? 12 : 1;
    switch (event.key) {
        case forward:
            return day(addDays(at, 1));
        case back:
            // The number is the next stop back from the week's first available day.
            return options.weekColumn && (at === first || (min && addDays(at, -1) < min))
                ? { kind: 'week', start: first }
                : day(addDays(at, -1));
        case 'ArrowUp':
            return day(addDays(at, -7));
        case 'ArrowDown':
            return day(addDays(at, 7));
        case 'Home':
            return day(first);
        case 'End':
            return day(addDays(first, 6));
        case 'PageUp':
            return day(addMonthsToDay(at, -years));
        case 'PageDown':
            return day(addMonthsToDay(at, years));
        default:
            return null;
    }
}

function readTone(tone: unknown): MonthMarkTone {
    return typeof tone === 'string' && (URGENCY as readonly string[]).includes(tone)
        ? (tone as MonthMarkTone)
        : 'neutral';
}

function urgent(a: MonthMarkTone, b: MonthMarkTone): MonthMarkTone {
    return URGENCY.indexOf(a) <= URGENCY.indexOf(b) ? a : b;
}

/**
 * The caller's marks read once, per day: a day given more than once takes its most urgent tone
 * (danger, warning, info, success, neutral) and the sum of its counts when every mark for it gave
 * one, else no count. A mark with a count of 0 marks nothing; a tone that is not one of the five is
 * neutral, and a mark whose day is not a day is left out.
 */
export function readMonthMarks(marks: readonly MonthMark[]): Map<string, MonthMarkReading> {
    const days = new Map<string, MonthMarkReading & { counted: boolean }>();
    for (const mark of marks) {
        const day = calendarDate(mark?.day);
        if (day === null || day !== mark.day) continue;
        const given =
            typeof mark.count === 'number' && Number.isInteger(mark.count) && mark.count >= 0
                ? mark.count
                : undefined;
        if (given === 0) continue;
        const tone = readTone(mark.tone);
        const known = days.get(day);
        if (!known) {
            days.set(day, { tone, count: given, counted: given !== undefined });
            continue;
        }
        known.tone = urgent(known.tone, tone);
        known.counted = known.counted && given !== undefined;
        known.count = known.counted ? (known.count ?? 0) + (given ?? 0) : undefined;
    }
    const read = new Map<string, MonthMarkReading>();
    for (const [day, { tone, count }] of days) {
        read.set(day, count === undefined ? { tone } : { tone, count });
    }
    return read;
}

/**
 * The calendar view's events as a month navigator's marks: one per day an event touches in
 * `timeZone` (the runtime's own when none is given or `Intl` refuses it), with how many events
 * touch the day and the most urgent semantic tone among them (a consumer's own tone counts as
 * neutral), in day order. A day is read as the calendar view reads it: an all-day event from its
 * start day to its end (a plain-day end inclusive, an instant exclusive), a timed event on every
 * day from its start to its end, exclusive, so one that ends at midnight stays on its day. Give
 * `range` to keep the days of the months on show; without it an event is spread over a year at
 * most. An event whose start cannot be read is left out.
 */
export function calendarMarks(
    events: readonly (CalendarEventLike & { tone?: unknown })[],
    timeZone?: string,
    range?: { start: string; end: string },
): MonthMark[] {
    const zone = timeZone !== undefined && isTimeZone(timeZone) ? timeZone : undefined;
    const from = range ? calendarDate(range.start) : null;
    const to = range ? calendarDate(range.end) : null;
    const days = new Map<string, { tone: MonthMarkTone; count: number }>();
    for (const event of events) {
        const span = eventDays(event, zone);
        if (!span) continue;
        let first = span.start;
        let last = span.end;
        if (from !== null && first < from) first = from;
        if (to !== null && last > to) last = to;
        if (from === null && to === null && last > addDays(first, SPREAD_LIMIT - 1)) {
            last = addDays(first, SPREAD_LIMIT - 1);
        }
        const tone = readTone(event.tone);
        for (let day = first, i = 0; day <= last && i < 10_000; day = addDays(day, 1), i += 1) {
            const known = days.get(day);
            if (known) {
                known.count += 1;
                known.tone = urgent(known.tone, tone);
            } else {
                days.set(day, { tone, count: 1 });
            }
        }
    }
    return [...days.entries()]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([day, { tone, count }]) => ({ day, tone, count }));
}

const PLAIN_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The first and last day an event touches in a zone already checked, or `null`. */
function eventDays(
    event: CalendarEventLike,
    zone: string | undefined,
): { start: string; end: string } | null {
    const start = zonedDay(event.start, zone);
    if (start === '' || calendarDate(start) === null) return null;
    if (event.end === undefined) return { start, end: start };
    let end: string;
    if (typeof event.end === 'string' && PLAIN_DAY.test(event.end)) {
        end = event.end;
    } else {
        const endMs = typeof event.end === 'number' ? event.end : new Date(event.end).getTime();
        const startMs =
            typeof event.start === 'number' ? event.start : new Date(event.start).getTime();
        // An instant is exclusive: an end at midnight, or one not after a timed start, stays put.
        end =
            Number.isFinite(endMs) && (PLAIN_DAY.test(String(event.start)) || endMs > startMs)
                ? zonedDay(endMs - 1, zone)
                : start;
    }
    if (end === '' || calendarDate(end) === null || end < start) end = start;
    return { start, end };
}
