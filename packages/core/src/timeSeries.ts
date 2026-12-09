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
 * and the time (`Wed 9 Dec, 15:00` in `en-GB`), in `locale` and `timeZone`.
 */
export function formatTimePoint(
    ms: number,
    options: { locale?: string; timeZone?: string } = {},
): string {
    const { locale, timeZone } = options;
    return textFormat(locale, timeZone, 'point', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    }).format(ms);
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
