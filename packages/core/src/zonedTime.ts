/*
 * Wall time and instants for the date and time field. A wall time is what a clock on the wall
 * shows: a date ('YYYY-MM-DD') and a time ('HH:MM'), with no zone. An instant is a moment, an ISO
 * 8601 string as `Date#toISOString()` writes it. Converting between the two needs a zone; without
 * one the runtime's own is used, which is what the field did before it took a zone. Only
 * `Intl.DateTimeFormat` is used, so core needs no date library.
 */

/** A date and a time of day with no zone: 'YYYY-MM-DD' and 'HH:MM'. */
export interface WallDateTime {
    date: string;
    time: string;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/**
 * `Date.UTC` for any year: `Date.UTC` itself reads a year from 0 to 99 as 1900 to 1999, so the
 * year 26 would become 1926. `setUTCFullYear` takes the year as given.
 */
function utcMs(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
    const d = new Date(0);
    d.setUTCFullYear(year, month, day);
    d.setUTCHours(hour, minute, second, 0);
    return d.getTime();
}

/** Each zone name's verdict, so that a zone is checked once rather than once per conversion. */
const verdicts = new Map<string, boolean>();

/** Whether `Intl.DateTimeFormat` accepts `zone` as a time zone (an IANA name such as `Europe/Berlin`). */
export function isTimeZone(zone: string): boolean {
    if (zone === '') {
        return false;
    }
    const known = verdicts.get(zone);
    if (known !== undefined) {
        return known;
    }
    let verdict: boolean;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
        verdict = true;
    } catch {
        verdict = false;
    }
    if (verdicts.size > 256) {
        verdicts.clear();
    }
    verdicts.set(zone, verdict);
    return verdict;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** One formatter per zone: numeric parts on a 24-hour clock in the Gregorian calendar. */
function partsIn(zone: string): Intl.DateTimeFormat {
    let formatter = formatters.get(zone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            calendar: 'gregory',
            numberingSystem: 'latn',
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        formatters.set(zone, formatter);
    }
    return formatter;
}

const DAY_MS = 86_400_000;

/**
 * A zone's offset over one UTC day, when it is the same at both ends of it: no zone changes its
 * offset twice within a day, so equal ends mean one offset throughout. `null` for a day with a
 * change, which is read instant by instant.
 */
const dayOffsets = new Map<string, number | null>();

/** The wall clock of `zone` at `ms` as milliseconds of a UTC clock showing the same numbers. */
function wallMsIn(ms: number, zone: string): number {
    const whole = Math.floor(ms / 1000) * 1000;
    const day = Math.floor(ms / DAY_MS);
    const key = `${zone} ${day}`;
    let offset = dayOffsets.get(key);
    if (offset === undefined) {
        const from = exactWallMsIn(day * DAY_MS, zone) - day * DAY_MS;
        const to = exactWallMsIn((day + 1) * DAY_MS, zone) - (day + 1) * DAY_MS;
        offset = from === to ? from : null;
        if (dayOffsets.size > 20_000) {
            dayOffsets.clear();
        }
        dayOffsets.set(key, offset);
    }
    return offset === null ? exactWallMsIn(ms, zone) : whole + offset;
}

/** `wallMsIn` read from the formatter itself. */
function exactWallMsIn(ms: number, zone: string): number {
    const parts: Record<string, number> = {};
    for (const part of partsIn(zone).formatToParts(new Date(ms))) {
        if (part.type !== 'literal') {
            parts[part.type] = Number(part.value);
        }
    }
    return utcMs(
        parts.year!,
        parts.month! - 1,
        parts.day!,
        parts.hour!,
        parts.minute!,
        parts.second!,
    );
}

/** How far `zone`'s wall clock is ahead of UTC at `ms`, in milliseconds. */
function offsetAt(ms: number, zone: string): number {
    const whole = Math.floor(ms / 1000) * 1000;
    return wallMsIn(whole, zone) - whole;
}

/** The zone to convert in: a zone `Intl` accepts, else none (the runtime's own). */
function usable(timeZone: string | undefined): string | undefined {
    return timeZone !== undefined && isTimeZone(timeZone) ? timeZone : undefined;
}

/**
 * The wall time of `instant` in `timeZone`, or in the runtime's own zone when none is given (or
 * one `Intl` refuses). Seconds are dropped. `null` for an instant `Date` cannot read.
 */
export function instantToWall(instant: string, timeZone?: string): WallDateTime | null {
    const ms = new Date(instant).getTime();
    if (Number.isNaN(ms)) {
        return null;
    }
    const zone = usable(timeZone);
    if (zone === undefined) {
        const d = new Date(ms);
        return {
            date: `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
            time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        };
    }
    const wall = new Date(wallMsIn(ms, zone));
    return {
        date: `${pad(wall.getUTCFullYear(), 4)}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`,
        time: `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`,
    };
}

/**
 * The instant at which `timeZone`'s clock shows `wall`, as `toISOString()` writes it; in the
 * runtime's own zone when none is given (or one `Intl` refuses), exactly as
 * `new Date('YYYY-MM-DDTHH:MM')` reads it. A wall time that does not exist (the hour the clocks
 * skip in spring) moves forward by the gap; one that exists twice (the hour repeated in autumn)
 * takes the earlier instant. That is `Temporal`'s `'compatible'` rule, and what `Date` does in
 * the runtime's own zone. A year from 1 to 99 is that year, in a zone as without one.
 */
export function wallToInstant(wall: WallDateTime, timeZone?: string): string {
    const zone = usable(timeZone);
    if (zone === undefined) {
        return new Date(`${wall.date}T${wall.time}`).toISOString();
    }
    const [year = 0, month = 1, day = 1] = wall.date.split('-').map(Number);
    const [hour = 0, minute = 0] = wall.time.split(':').map(Number);
    const target = utcMs(year, month - 1, day, hour, minute);

    // The offsets a day either side: around a change they differ, elsewhere they agree.
    const before = offsetAt(target - 86_400_000, zone);
    const after = offsetAt(target + 86_400_000, zone);
    const earlier = target - before;
    const later = target - after;
    const fitsEarlier = wallMsIn(earlier, zone) === target;
    const fitsLater = wallMsIn(later, zone) === target;

    if (fitsEarlier && fitsLater) {
        // Shown twice (or no change at all): the earlier instant.
        return new Date(Math.min(earlier, later)).toISOString();
    }
    if (fitsEarlier || fitsLater) {
        return new Date(fitsEarlier ? earlier : later).toISOString();
    }
    // Not shown at all: forward by the gap, i.e. read with the offset from before the change.
    return new Date(target - before).toISOString();
}

const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

/**
 * Reads a wall value, `'YYYY-MM-DDTHH:MM'`, seconds allowed and dropped; `null` for anything
 * else, a date alone or an impossible day or time included.
 */
export function parseWallDateTime(value: string): WallDateTime | null {
    const match = WALL.exec(value.trim());
    if (!match) {
        return null;
    }
    const [year, month, day, hour, minute] = match.slice(1, 6).map(Number) as [
        number,
        number,
        number,
        number,
        number,
    ];
    const check = new Date(utcMs(year, month - 1, day));
    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day ||
        hour > 23 ||
        minute > 59 ||
        Number(match[6] ?? 0) > 59
    ) {
        return null;
    }
    return { date: `${match[1]}-${match[2]}-${match[3]}`, time: `${match[4]}:${match[5]}` };
}

/** `{ date: '2026-12-10', time: '07:05' }` as `'2026-12-10T07:05'`. */
export function formatWallDateTime(wall: WallDateTime): string {
    return `${wall.date}T${wall.time}`;
}
