/**
 * The time axis of a line chart, without a date library: ticks on wall-clock boundaries in a
 * time zone, their text, and two helpers over a series (which values stand alone between gaps,
 * which timestamp is nearest a position). Everything is computed with `Intl.DateTimeFormat`, so
 * a zone's daylight saving is the runtime's own.
 */

/** The distance between two ticks of a time axis, from a minute to a year. */
export type TimeStep =
    | 'minute'
    | '5m'
    | '15m'
    | '30m'
    | 'hour'
    | '3h'
    | '6h'
    | '12h'
    | 'day'
    | '2d'
    | 'week'
    | 'month'
    | 'quarter'
    | 'year';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Each step, its nominal length (to choose it) and how it advances on the wall clock. */
const STEPS: readonly {
    step: TimeStep;
    ms: number;
    unit: 'minute' | 'hour' | 'day' | 'month';
    by: number;
}[] = [
    { step: 'minute', ms: MINUTE, unit: 'minute', by: 1 },
    { step: '5m', ms: 5 * MINUTE, unit: 'minute', by: 5 },
    { step: '15m', ms: 15 * MINUTE, unit: 'minute', by: 15 },
    { step: '30m', ms: 30 * MINUTE, unit: 'minute', by: 30 },
    { step: 'hour', ms: HOUR, unit: 'hour', by: 1 },
    { step: '3h', ms: 3 * HOUR, unit: 'hour', by: 3 },
    { step: '6h', ms: 6 * HOUR, unit: 'hour', by: 6 },
    { step: '12h', ms: 12 * HOUR, unit: 'hour', by: 12 },
    { step: 'day', ms: DAY, unit: 'day', by: 1 },
    { step: '2d', ms: 2 * DAY, unit: 'day', by: 2 },
    { step: 'week', ms: 7 * DAY, unit: 'day', by: 7 },
    { step: 'month', ms: 30 * DAY, unit: 'month', by: 1 },
    { step: 'quarter', ms: 91 * DAY, unit: 'month', by: 3 },
    { step: 'year', ms: 365 * DAY, unit: 'month', by: 12 },
];

interface Wall {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
}

const partFormats = new Map<string, Intl.DateTimeFormat>();
function partFormat(timeZone: string | undefined): Intl.DateTimeFormat {
    const key = timeZone ?? '';
    let format = partFormats.get(key);
    if (format === undefined) {
        format = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
            hourCycle: 'h23',
        });
        partFormats.set(key, format);
    }
    return format;
}

/** The wall-clock fields of an instant in a zone (the runtime's own zone when none is given). */
function wallOf(ms: number, timeZone: string | undefined): Wall & { second: number } {
    const fields: Record<string, number> = {};
    for (const part of partFormat(timeZone).formatToParts(ms)) {
        if (part.type !== 'literal') fields[part.type] = Number(part.value);
    }
    return {
        year: fields.year!,
        month: fields.month!,
        day: fields.day!,
        hour: fields.hour! % 24,
        minute: fields.minute!,
        second: fields.second!,
    };
}

/** How far a zone's wall clock is ahead of UTC at an instant, in ms. */
function offsetAt(ms: number, timeZone: string | undefined): number {
    const wall = wallOf(ms, timeZone);
    const asUtc = Date.UTC(
        wall.year,
        wall.month - 1,
        wall.day,
        wall.hour,
        wall.minute,
        wall.second,
    );
    return asUtc - (ms - (((ms % 1000) + 1000) % 1000));
}

/**
 * The instant a wall-clock time names in a zone. Fields out of range roll over (`hour: 24` is the
 * next day). A time that a spring-forward gap skips lands on the instant one offset later.
 */
function instantOf(wall: Wall, timeZone: string | undefined): number {
    const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
    let instant = asUtc - offsetAt(asUtc, timeZone);
    const second = asUtc - offsetAt(instant, timeZone);
    if (second !== instant) instant = second;
    return instant;
}

/** The wall-clock boundary of `step` at or before `wall`. */
function floorWall(wall: Wall, step: (typeof STEPS)[number]): Wall {
    const { unit, by } = step;
    if (unit === 'minute') return { ...wall, minute: Math.floor(wall.minute / by) * by };
    if (unit === 'hour') return { ...wall, minute: 0, hour: Math.floor(wall.hour / by) * by };
    if (unit === 'day') {
        const day = { ...wall, hour: 0, minute: 0 };
        if (by === 7) {
            // Weeks start on a Monday, as ISO 8601 has it.
            const weekday = new Date(Date.UTC(wall.year, wall.month - 1, wall.day)).getUTCDay();
            return { ...day, day: wall.day - ((weekday + 6) % 7) };
        }
        if (by === 2) {
            // Every other day counted from the epoch's day, so a window that moves keeps its ticks.
            const days = Math.floor(Date.UTC(wall.year, wall.month - 1, wall.day) / DAY);
            return { ...day, day: wall.day - (((days % 2) + 2) % 2) };
        }
        return day;
    }
    const month = Math.floor((wall.month - 1) / by) * by + 1;
    return { ...wall, month, day: 1, hour: 0, minute: 0 };
}

function advance(wall: Wall, step: (typeof STEPS)[number]): Wall {
    const { unit, by } = step;
    if (unit === 'minute') return { ...wall, minute: wall.minute + by };
    if (unit === 'hour') return { ...wall, hour: wall.hour + by };
    if (unit === 'day') return { ...wall, day: wall.day + by };
    return { ...wall, month: wall.month + by };
}

/** A wall-clock tuple with its fields rolled into range, so the next step adds from there. */
function normalise(wall: Wall): Wall {
    const date = new Date(Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute));
    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
        hour: date.getUTCHours(),
        minute: date.getUTCMinutes(),
    };
}

/**
 * Ticks for a time axis from `min` to `max` (epoch ms, both included when they fall on a tick).
 *
 * The step is the smallest of a minute, 5, 15 and 30 minutes, an hour, 3, 6 and 12 hours, a day, 2
 * days, a week, a month, a quarter and a year that gives at most `target` intervals over the window
 * (default 6). Ticks sit on wall-clock boundaries of `timeZone` (the runtime's own zone when none is
 * given): on the hour, at midnight, on a Monday, on the first of a month. Daylight saving is the
 * zone's, so across the night summer time ends the 6-hour ticks stay at 00, 06, 12 and 18 o'clock
 * and the first interval is seven hours long. A window that is empty, reversed or not finite has
 * no ticks.
 */
export function timeTicks(
    min: number,
    max: number,
    options: { timeZone?: string; target?: number } = {},
): { ticks: number[]; step: TimeStep } {
    const { timeZone } = options;
    const target = Math.max(1, options.target ?? 6);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
        return { ticks: [], step: 'minute' };
    }
    const span = max - min;
    const chosen = STEPS.find((entry) => span / entry.ms <= target) ?? STEPS[STEPS.length - 1]!;
    const ticks: number[] = [];
    let wall = floorWall(wallOf(min, timeZone), chosen);
    // Bounded: a window of the chosen step holds at most `target` intervals and a few spares.
    for (let guard = 0; guard < 10_000; guard += 1) {
        const instant = instantOf(wall, timeZone);
        if (instant > max) break;
        if (instant >= min && instant !== ticks[ticks.length - 1]) ticks.push(instant);
        wall = normalise(advance(wall, chosen));
    }
    return { ticks, step: chosen.step };
}

const textFormats = new Map<string, Intl.DateTimeFormat>();
function textFormat(
    locale: string | undefined,
    timeZone: string | undefined,
    kind: string,
    fields: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    const key = `${locale ?? ''}|${timeZone ?? ''}|${kind}`;
    let format = textFormats.get(key);
    if (format === undefined) {
        format = new Intl.DateTimeFormat(locale, { timeZone, ...fields });
        textFormats.set(key, format);
    }
    return format;
}

/**
 * The text of a tick, by its step: the time of day for a step under a day (`06:00`), the day and
 * the month for a day, two days or a week (`7 Dec`), the month and the year for a month or a
 * quarter (`Dec 2026`), the year for a year. In `locale` and `timeZone`, the runtime's own when
 * they are not given.
 */
export function formatTimeTick(
    ms: number,
    step: TimeStep,
    options: { locale?: string; timeZone?: string } = {},
): string {
    const { locale, timeZone } = options;
    const unit = STEPS.find((entry) => entry.step === step)?.unit ?? 'minute';
    if (unit === 'minute' || unit === 'hour') {
        return textFormat(locale, timeZone, 'time', { hour: '2-digit', minute: '2-digit' }).format(
            ms,
        );
    }
    if (unit === 'day') {
        return textFormat(locale, timeZone, 'day', { day: 'numeric', month: 'short' }).format(ms);
    }
    if (step === 'year') {
        return textFormat(locale, timeZone, 'year', { year: 'numeric' }).format(ms);
    }
    return textFormat(locale, timeZone, 'month', { month: 'short', year: 'numeric' }).format(ms);
}

/**
 * The text of one moment, as a chart's readout heads its values: the weekday, the day, the month
 * and the time (`Wed 9 Dec, 15:00` in `en-GB`), in `locale` and `timeZone`. `date: 'day'` leaves
 * the weekday out (`9 Dec, 15:00`), as a dated tick or a window's end prints it; `date: 'none'`
 * prints the time alone (`15:00`). The day is the zone's, so an instant late in the evening in UTC
 * can be the next day's.
 */
export function formatTimePoint(
    ms: number,
    options: { locale?: string; timeZone?: string; date?: 'weekday' | 'day' | 'none' } = {},
): string {
    const { locale, timeZone, date = 'weekday' } = options;
    const time = { hour: '2-digit', minute: '2-digit' } as const;
    if (date === 'none') return textFormat(locale, timeZone, 'time', time).format(ms);
    if (date === 'day') {
        return textFormat(locale, timeZone, 'dayTime', {
            day: 'numeric',
            month: 'short',
            ...time,
        }).format(ms);
    }
    return textFormat(locale, timeZone, 'point', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...time,
    }).format(ms);
}

/** The calendar day of an instant in a zone, as a number that two instants share on one day. */
function dayOf(ms: number, timeZone: string | undefined): number {
    const wall = wallOf(ms, timeZone);
    return Date.UTC(wall.year, wall.month - 1, wall.day);
}

/**
 * Whether two instants fall on different calendar days of `timeZone` (the runtime's own when none
 * is given). A day is the zone's wall-clock day, so the 25-hour day summer time ends on is one day.
 */
export function spansDays(a: number, b: number, options: { timeZone?: string } = {}): boolean {
    return dayOf(a, options.timeZone) !== dayOf(b, options.timeZone);
}

const SUB_DAY = new Set<TimeStep>(['minute', '5m', '15m', '30m', 'hour', '3h', '6h', '12h']);

/**
 * The text of every tick of a time axis, by `formatTimeTick`, except that over a window
 * (`[min, max]`) that spans more than one calendar day of the zone, a step under a day marks each
 * day: the first tick of a day carries its date (`10 Dec, 00:00`, `formatTimePoint`'s `day` form)
 * and the ticks after it on that day print the time alone. A step of a day or more already prints
 * a date and is left as it is.
 */
export function formatTimeTicks(
    ticks: readonly number[],
    step: TimeStep,
    options: { locale?: string; timeZone?: string; window?: readonly [number, number] } = {},
): string[] {
    const { locale, timeZone, window } = options;
    const marked =
        SUB_DAY.has(step) && window !== undefined && spansDays(window[0], window[1], { timeZone });
    let previous: number | null = null;
    return ticks.map((ms) => {
        if (!marked) return formatTimeTick(ms, step, { locale, timeZone });
        const day = dayOf(ms, timeZone);
        const first = day !== previous;
        previous = day;
        return first
            ? formatTimePoint(ms, { locale, timeZone, date: 'day' })
            : formatTimeTick(ms, step, { locale, timeZone });
    });
}

/**
 * The two ends of a time window as a summary names them: as their ticks would print them
 * (`06:00`), or, when the step is under a day and the window spans more than one calendar day of
 * the zone, with their dates (`8 Dec, 14:32`), so a "last 24 hours" window is not described as
 * running from a time to the same time.
 */
export function formatTimeWindow(
    min: number,
    max: number,
    step: TimeStep,
    options: { locale?: string; timeZone?: string } = {},
): { start: string; end: string } {
    const { locale, timeZone } = options;
    const dated = SUB_DAY.has(step) && spansDays(min, max, { timeZone });
    const text = (ms: number) =>
        dated
            ? formatTimePoint(ms, { locale, timeZone, date: 'day' })
            : formatTimeTick(ms, step, { locale, timeZone });
    return { start: text(min), end: text(max) };
}

/** Half the smallest tick step: the room a window of one timestamp gets on either side. */
const LONE_PAD = MINUTE / 2;

/**
 * The x window of a chart over ascending timestamps: the first to the last. One timestamp (or
 * several equal ones) is a window of no length, which no axis can draw on, so it gets half a
 * minute, half the smallest tick step, on either side and its point sits in the middle. `null`
 * for no timestamps.
 */
export function timeWindow(timestamps: readonly number[]): { min: number; max: number } | null {
    if (timestamps.length === 0) return null;
    const min = timestamps[0]!;
    const max = timestamps[timestamps.length - 1]!;
    if (min !== max) return { min, max };
    return { min: min - LONE_PAD, max: max + LONE_PAD };
}

/**
 * The suggested ends of a value axis that has to show thresholds, for chart.js's `suggestedMin`
 * and `suggestedMax`: every threshold is inside the plot, and the outermost one has room for its
 * band and its label. The range is the lowest to the highest of the values and the thresholds
 * (gaps left out); a threshold at or past the highest value is given a third of that range above
 * it, one at or past the lowest a third below it (the picture: values to 10 and a capacity of 12
 * give an axis to 16). Where every value and threshold is at or above zero, the room below stops
 * at zero. A threshold inside the values is only asked to be on the axis. No thresholds, no
 * suggestion.
 */
export function thresholdRange(
    values: readonly (number | null)[],
    levels: readonly number[],
): { suggestedMin?: number; suggestedMax?: number } {
    if (levels.length === 0) return {};
    const present = values.filter(
        (value): value is number => typeof value === 'number' && Number.isFinite(value),
    );
    const top = Math.max(...levels);
    const bottom = Math.min(...levels);
    const dataTop = present.length > 0 ? Math.max(...present) : -Infinity;
    const dataBottom = present.length > 0 ? Math.min(...present) : Infinity;
    const high = Math.max(top, dataTop);
    const low = Math.min(bottom, dataBottom);
    const room = (high - low || Math.abs(high) || 1) / 3;
    const suggestedMax = top >= dataTop ? top + room : top;
    let suggestedMin = bottom <= dataBottom ? bottom - room : bottom;
    if (low >= 0) suggestedMin = Math.max(0, suggestedMin);
    return { suggestedMin, suggestedMax };
}

/**
 * Which values stand alone: a value (not `null`) whose neighbours on both sides are `null` or the
 * end of the series. A line cannot be drawn through such a value, so a chart marks it with a point.
 */
export function isolatedPoints(values: readonly (number | null)[]): boolean[] {
    const present = (index: number) => index >= 0 && index < values.length && values[index] != null;
    return values.map((_, index) => present(index) && !present(index - 1) && !present(index + 1));
}

/**
 * The index of the timestamp nearest `x` in an ascending list, the earlier one on a tie; the first
 * or last when `x` lies outside the list. `-1` for an empty list.
 */
export function nearestIndex(timestamps: readonly number[], x: number): number {
    if (timestamps.length === 0) return -1;
    let low = 0;
    let high = timestamps.length - 1;
    if (x <= timestamps[low]!) return low;
    if (x >= timestamps[high]!) return high;
    while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (timestamps[middle]! <= x) low = middle;
        else high = middle;
    }
    return x - timestamps[low]! <= timestamps[high]! - x ? low : high;
}
