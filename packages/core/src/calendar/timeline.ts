/*
 * Day grouping for an activity timeline. A timeline draws its entries in the order the caller
 * gives them and never sorts: grouping walks that order and opens a new group whenever an entry's
 * calendar day, in the given zone, differs from the entry before it. A feed that returns to a day
 * draws that day twice. Only `Intl.DateTimeFormat` is used, so core needs no date library.
 */

/** One run of consecutive entries on the same calendar day. */
export interface TimelineDay<T> {
    /** The day the entries fall on, `YYYY-MM-DD` in the zone they were grouped in. */
    day: string;
    /** The entries of the run, in the order given. */
    items: T[];
}

/** What {@link timelineDayHeading} needs besides the day. */
export interface TimelineDayHeadingOptions {
    /** The moment "today" is measured from, in epoch milliseconds. */
    now: number;
    /** IANA zone the day keys were taken in. Left out: the runtime's. */
    timeZone?: string;
    /** BCP 47 tag for the long date. Left out: the document's `lang` where set, else the runtime's. */
    locale?: string;
    /** The two calendar words, from the label contract. */
    labels: { today: string; yesterday: string };
}

/** The document's `lang` where there is one and it is set, as `formatRelativeTime` reads it. */
function documentLocale(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    return document.documentElement.lang || undefined;
}

const keyFormatters = new Map<string, Intl.DateTimeFormat>();

/** A numeric Gregorian date formatter for `zone`, or the runtime's zone when it is refused. */
function keyFormatter(zone: string | undefined): Intl.DateTimeFormat {
    const key = zone ?? '';
    let found = keyFormatters.get(key);
    if (!found) {
        const options: Intl.DateTimeFormatOptions = {
            calendar: 'gregory',
            numberingSystem: 'latn',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        };
        try {
            found = new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone });
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
            found = new Intl.DateTimeFormat('en-US', options);
        }
        keyFormatters.set(key, found);
    }
    return found;
}

/** Epoch milliseconds of an instant, or `NaN` for a value that is not one. */
function instantMs(value: Date | number | string): number {
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'number') return value;
    if (typeof value === 'string') return new Date(value).getTime();
    return Number.NaN;
}

/**
 * The calendar day of `at` in `timeZone` (the runtime's when left out), as `YYYY-MM-DD`, or `''`
 * for a value that is not an instant.
 */
export function timelineDayKey(at: Date | number | string, timeZone?: string): string {
    const ms = instantMs(at);
    if (!Number.isFinite(ms)) return '';
    const parts: Record<string, string> = {};
    for (const part of keyFormatter(timeZone).formatToParts(new Date(ms))) {
        if (part.type !== 'literal') parts[part.type] = part.value;
    }
    const year = parts.year!.padStart(4, '0');
    return `${year}-${parts.month}-${parts.day}`;
}

/**
 * The entries in runs of one calendar day each, in the order given. A run ends wherever an
 * entry's day differs from the one before it, so equal timestamps keep their order and a day the
 * feed returns to opens a second run rather than being merged into the first. An entry whose `at`
 * is not an instant gets the day `''` and is grouped like any other.
 */
export function timelineDays<T extends { at: Date | number | string }>(
    items: readonly T[],
    options: { timeZone?: string } = {},
): TimelineDay<T>[] {
    const days: TimelineDay<T>[] = [];
    for (const item of items) {
        const day = timelineDayKey(item.at, options.timeZone);
        const last = days[days.length - 1];
        if (last && last.day === day) last.items.push(item);
        else days.push({ day, items: [item] });
    }
    return days;
}

/** The day before a `YYYY-MM-DD` key, as a key. */
function previousDay(day: string): string {
    const [year, month, date] = day.split('-').map(Number);
    const d = new Date(0);
    d.setUTCFullYear(year!, month! - 1, date! - 1);
    return d.toISOString().slice(0, 10);
}

/**
 * The heading of a day run: "Today" or "Yesterday" (the caller's two words) when the day is the
 * one `now` falls on in `timeZone` or the one before it, else the long date with the weekday, with
 * the year only when it is not the current year, in `locale`, else the document's `lang`, else the
 * runtime's locale. A key that is not a day returns `''`.
 */
export function timelineDayHeading(day: string, options: TimelineDayHeadingOptions): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
    const today = timelineDayKey(options.now, options.timeZone);
    if (day === today) return options.labels.today;
    if (today !== '' && day === previousDay(today)) return options.labels.yesterday;

    const [year, month, date] = day.split('-').map(Number);
    const noon = new Date(0);
    noon.setUTCFullYear(year!, month! - 1, date!);
    noon.setUTCHours(12);
    const format: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
    };
    if (today.slice(0, 4) !== day.slice(0, 4)) format.year = 'numeric';
    try {
        return new Intl.DateTimeFormat(options.locale ?? documentLocale(), format).format(noon);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return new Intl.DateTimeFormat(undefined, format).format(noon);
    }
}
