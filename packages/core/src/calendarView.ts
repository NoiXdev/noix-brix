/*
 * The calendar view's grid maths: which days a month or a week shows, where a caller's events go
 * in them, and how a crowded day is cut. Days are 'YYYY-MM-DD' strings and day arithmetic runs on
 * a UTC clock, so a day is never 23 or 25 hours long here. Instants are read in ONE zone, the one
 * given (the runtime's own when none is), through `Intl.DateTimeFormat` alone: core needs no date
 * library.
 */
import { instantToWall } from './zonedTime';

/** What the grid maths reads of an event; a caller's own fields ride along untouched. */
export interface CalendarEventLike {
    id: string | number;
    /** An instant (an ISO string with an offset, or epoch ms), or a plain day for an all-day event. */
    start: string | number;
    /** As `start`. A plain day is the last day, inclusive; an instant is exclusive. */
    end?: string | number;
    allDay?: boolean;
}

/** The three views of the calendar. */
export type CalendarViewKind = 'month' | 'week' | 'agenda';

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
    /** The column of the week, 0 to 6. */
    day: number;
    /** Minutes after midnight on the wall clock. */
    top: number;
    /** Minutes it lasts on the wall clock (30 for an event with no end). */
    height: number;
    /** Its column among the events it overlaps, 0 first. */
    column: number;
    /** How many columns its overlapping group shares. */
    columns: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MINUTE = 60_000;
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

function toMs(instant: string | number): number {
    return typeof instant === 'number' ? instant : new Date(instant).getTime();
}

/** `day` moved by `n` days, on the calendar (never 23 or 25 hours). */
export function addDays(day: string, n: number): string {
    return utcToDay(dayToUtc(day) + n * 86_400_000);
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
    const ms = toMs(instant);
    if (Number.isNaN(ms)) return '';
    return instantToWall(new Date(ms).toISOString(), timeZone)?.date ?? '';
}

/**
 * The minutes after midnight that `timeZone`'s wall clock shows at an instant (the runtime's own
 * zone when none is given). On the day the clocks go back, two instants an hour apart can show the
 * same minutes. `NaN` for an instant `Date` cannot read.
 */
export function zonedMinutes(instant: string | number, timeZone?: string): number {
    const ms = toMs(instant);
    if (Number.isNaN(ms)) return Number.NaN;
    const wall = instantToWall(new Date(ms).toISOString(), timeZone);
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

/**
 * The first and last day a view shows for `date`: the weeks that cover its month, or its week
 * from `weekStart` (0 is Sunday) for the week and the agenda.
 */
export function calendarRange(
    view: CalendarViewKind,
    date: string,
    weekStart: number,
): { start: string; end: string } {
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
 * when it has fewer), `n` weeks on for the week and the agenda.
 */
export function calendarStep(view: CalendarViewKind, date: string, n: number): string {
    return view === 'month' ? addMonth(date, n) : addDays(date, 7 * n);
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
    spans: boolean;
}

function place<E extends CalendarEventLike>(
    event: E,
    order: number,
    zone?: string,
): Placed<E> | null {
    const plainStart = typeof event.start === 'string' && DAY.test(event.start);
    if (event.allDay === true || plainStart) {
        const startDay = zonedDay(event.start, zone);
        if (startDay === '') return null;
        let endDay = event.end === undefined ? startDay : zonedDay(event.end, zone);
        if (endDay === '' || endDay < startDay) endDay = startDay;
        return { event, order, startDay, endDay, startMs: null, layoutEndMs: null, spans: true };
    }
    const startMs = toMs(event.start);
    if (Number.isNaN(startMs)) return null;
    const endMs = event.end === undefined ? Number.NaN : toMs(event.end);
    const hasEnd = !Number.isNaN(endMs) && endMs > startMs;
    const startDay = zonedDay(startMs, zone);
    // An end is exclusive: an event that ends at midnight stays on the day it began.
    const endDay = hasEnd ? zonedDay(endMs - 1, zone) : startDay;
    return {
        event,
        order,
        startDay,
        endDay,
        startMs,
        layoutEndMs: hasEnd ? endMs : startMs + NO_END_MINUTES * MINUTE,
        spans: endDay !== startDay,
    };
}

function byStart<E>(a: Placed<E>, b: Placed<E>): number {
    if (a.startDay !== b.startDay) return a.startDay < b.startDay ? -1 : 1;
    const sa = a.startMs ?? Number.NEGATIVE_INFINITY;
    const sb = b.startMs ?? Number.NEGATIVE_INFINITY;
    if (sa !== sb) return sa - sb;
    return a.order - b.order;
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

/** Fills each day of a week: which bars and timed events it holds, and which fit `capacity` rows. */
function daysOf<E>(
    week: string[],
    bars: CalendarBar<E>[],
    timedByDay: Map<string, Placed<E>[]>,
    placedOf: Map<E, Placed<E>>,
    month: string | null,
    capacity: number,
): CalendarDay<E>[] {
    const days = week.map((day, col): CalendarDay<E> => {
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
    return days;
}

function read<E extends CalendarEventLike>(
    events: readonly E[],
    from: string,
    to: string,
    zone?: string,
): { spanning: Placed<E>[]; timedByDay: Map<string, Placed<E>[]>; placedOf: Map<E, Placed<E>> } {
    const spanning: Placed<E>[] = [];
    const timedByDay = new Map<string, Placed<E>[]>();
    const placedOf = new Map<E, Placed<E>>();
    events.forEach((event, order) => {
        const p = place(event, order, zone);
        if (!p || p.endDay < from || p.startDay > to) return;
        placedOf.set(event, p);
        if (p.spans) {
            spanning.push(p);
        } else {
            const list = timedByDay.get(p.startDay);
            if (list) list.push(p);
            else timedByDay.set(p.startDay, [p]);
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
 * left for "+n more". A timed event that ends on a later day than it begins is a bar.
 */
export function calendarMonth<E extends CalendarEventLike>(
    date: string,
    weekStart: number,
    events: readonly E[],
    timeZone?: string,
    rows = 3,
): MonthWeek<E>[] {
    const { start, end } = calendarRange('month', date, weekStart);
    const { spanning, timedByDay, placedOf } = read(events, start, end, timeZone);
    const month = date.slice(0, 7);
    const weeks: MonthWeek<E>[] = [];
    for (let at = start; at <= end; at = addDays(at, 7)) {
        const bars = barsOf(spanning, at);
        weeks.push({ days: daysOf(weekDays(at), bars, timedByDay, placedOf, month, rows), bars });
    }
    return weeks;
}

/**
 * The week view of `date`: its seven days from `weekStart`, the all-day row (bars, the lanes they
 * take, and each day's pieces) and the timed blocks. A block is placed by the minutes its zone's
 * wall clock shows; blocks that overlap, directly or through one another, share their group's
 * width in equal columns, each taking the first column free at its start (no cascade).
 */
export function calendarWeek<E extends CalendarEventLike>(
    date: string,
    weekStart: number,
    events: readonly E[],
    timeZone?: string,
): {
    days: string[];
    allDay: CalendarBar<E>[];
    lanes: number;
    cells: CalendarDay<E>[];
    timed: CalendarTimedBlock<E>[];
} {
    const { start, end } = calendarRange('week', date, weekStart);
    const { spanning, timedByDay, placedOf } = read(events, start, end, timeZone);
    const days = weekDays(start);
    const allDay = barsOf(spanning, start);
    const cells = daysOf(days, allDay, new Map(), placedOf, null, Number.POSITIVE_INFINITY);
    const timed: CalendarTimedBlock<E>[] = [];
    days.forEach((day, column) => {
        const list = timedByDay.get(day) ?? [];
        let group: CalendarTimedBlock<E>[] = [];
        let groupEnd = Number.NEGATIVE_INFINITY;
        let columnEnds: number[] = [];
        const close = () => {
            for (const block of group) block.columns = columnEnds.length;
            group = [];
            columnEnds = [];
        };
        for (const p of list) {
            const top = zonedMinutes(p.startMs!, timeZone);
            const endMinutes = zonedMinutes(p.layoutEndMs!, timeZone);
            const lasts = Math.round((p.layoutEndMs! - p.startMs!) / MINUTE);
            // The wall clock; past midnight (a no-end event late in the day) it stops at 24:00.
            const bottom = endMinutes > top ? endMinutes : Math.min(top + lasts, 24 * 60);
            if (p.startMs! >= groupEnd) close();
            let col = columnEnds.findIndex((endMs) => endMs <= p.startMs!);
            if (col === -1) col = columnEnds.length;
            columnEnds[col] = p.layoutEndMs!;
            groupEnd = Math.max(groupEnd, p.layoutEndMs!);
            const block: CalendarTimedBlock<E> = {
                event: p.event,
                day: column,
                top,
                height: Math.max(bottom - top, 0),
                column: col,
                columns: 1,
            };
            group.push(block);
            timed.push(block);
        }
        close();
        groupEnd = Number.NEGATIVE_INFINITY;
    });
    const lanes = allDay.reduce((n, bar) => Math.max(n, bar.lane + 1), 0);
    return { days, allDay, lanes, cells, timed };
}

/**
 * The agenda of `date`'s week: each day that has events, with its events (all-day and multi-day
 * ones first, on every day they cover, then the timed ones in start order). Days without events
 * are left out.
 */
export function calendarAgenda<E extends CalendarEventLike>(
    date: string,
    weekStart: number,
    events: readonly E[],
    timeZone?: string,
): { day: string; events: E[] }[] {
    const { start, end } = calendarRange('agenda', date, weekStart);
    const { spanning, timedByDay } = read(events, start, end, timeZone);
    spanning.sort(byStart);
    return weekDays(start)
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
    /** The range title: "December 2026" for a month, "7–13 December 2026" for a week. */
    title(view: CalendarViewKind, date: string, weekStart: number): string;
    /** A short weekday name: "Wed". */
    weekday(day: string): string;
    /** The full date of a day: "Wednesday 9 December". */
    dayName(day: string): string;
    /** A day and month: "9 December". */
    day(day: string): string;
    /** The wall time of an instant in the zone: "09:00". */
    time(instant: string | number): string;
    /** An hour of the day as the language writes a time: "08:00". */
    hour(hour: number): string;
}

/**
 * The words of `locale` for days and times. Days are written in UTC (they are calendar days), and
 * times in `timeZone`, the runtime's own when none is given or `Intl` refuses it.
 */
export function calendarText(locale: string, timeZone?: string): CalendarText {
    let zone: string | undefined = timeZone;
    try {
        if (zone) new Intl.DateTimeFormat('en', { timeZone: zone });
    } catch {
        zone = undefined;
    }
    const month = new Intl.DateTimeFormat(locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
    const range = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    const full = new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
    });
    const short = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
    });
    const time = new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        ...(zone ? { timeZone: zone } : {}),
    });
    const hour = new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
    });
    return {
        hour: (h) => hour.format(Date.UTC(2000, 0, 1, h)),
        title(view, date, weekStart) {
            if (view === 'month') return month.format(dayToUtc(`${date.slice(0, 7)}-01`));
            const { start, end } = calendarRange(view, date, weekStart);
            return range.formatRange(dayToUtc(start), dayToUtc(end));
        },
        weekday: (day) => weekday.format(dayToUtc(day)),
        dayName: (day) => full.format(dayToUtc(day)),
        day: (day) => short.format(dayToUtc(day)),
        time: (instant) => time.format(toMs(instant)),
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
    const start = toMs(event.start);
    const end = event.end === undefined ? Number.NaN : toMs(event.end);
    if (Number.isNaN(end) || end <= start) return text.time(start);
    return `${text.time(start)}–${text.time(end)}`;
}

/**
 * An event's accessible name: its start time (the all-day word for an all-day event), its title
 * and the caller's status, joined with ", " and the status left out when there is none.
 */
export function calendarEventName(
    event: CalendarEventLike & { title: string; status?: string },
    text: CalendarText,
    allDay: string,
): string {
    const time = calendarIsAllDay(event) ? allDay : text.time(event.start);
    return [time, event.title, event.status]
        .filter((part) => part !== undefined && part !== '')
        .join(', ');
}
