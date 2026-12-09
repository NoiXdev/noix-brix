import { joinRelativeTimeClock } from './relativeTimeClock';

/** What {@link formatRelativeTime} needs besides the moment it words. */
export interface RelativeTimeOptions {
    /** The moment to measure from, in epoch milliseconds. */
    now: number;
    /**
     * BCP 47 tag. Left out: the document's `lang` where there is a document and it is set, else
     * the runtime's.
     */
    locale?: string;
    /**
     * IANA zone for the exact and the absolute text, and the calendar days are counted in. Left
     * out: the runtime's.
     */
    timeZone?: string;
    /**
     * Milliseconds of distance (either direction) from which the text is the absolute date. Left
     * out: never.
     */
    absoluteAfter?: number;
    /** Default `{ dateStyle: 'medium' }`: date only. */
    absoluteFormat?: Intl.DateTimeFormatOptions;
    /** Default `{ dateStyle: 'long', timeStyle: 'short' }`. */
    exactFormat?: Intl.DateTimeFormatOptions;
}

/** The three texts a moment is drawn with, and the machine value. */
export interface RelativeTimeText {
    /** What the element prints: the relative wording, or the absolute date. */
    text: string;
    /** The exact time, for a tooltip. */
    exact: string;
    /** The machine value, for the `datetime` attribute (`toISOString`). */
    iso: string;
    /** Whether `text` is the absolute date. */
    absolute: boolean;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The document's `lang` where there is one and it is set. */
function documentLocale(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    return document.documentElement.lang || undefined;
}

/** `make` with the option, then without it when the runtime refuses it with a `RangeError`. */
function lenient<T>(make: (withOptions: boolean) => T): T {
    try {
        return make(true);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return make(false);
    }
}

const cache = new Map<string, Intl.DateTimeFormat | Intl.RelativeTimeFormat>();

/** The formatter for `key`, made once: building one costs far more than reading it. */
function cached<T extends Intl.DateTimeFormat | Intl.RelativeTimeFormat>(
    key: string,
    make: () => T,
): T {
    let found = cache.get(key) as T | undefined;
    if (!found) {
        if (cache.size >= 200) cache.clear();
        found = make();
        cache.set(key, found);
    }
    return found;
}

/** A date formatter for `locale`, `zone` and `format`, dropping what the runtime does not know. */
function dateFormatter(
    locale: string | undefined,
    zone: string | undefined,
    format: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    return cached(JSON.stringify(['date', locale, zone, format]), () =>
        makeDateFormatter(locale, zone, format),
    );
}

function makeDateFormatter(
    locale: string | undefined,
    zone: string | undefined,
    format: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    const attempts: [string | undefined, string | undefined][] = [
        [locale, zone],
        [locale, undefined],
        [undefined, zone],
        [undefined, undefined],
    ];
    for (const [l, z] of attempts) {
        try {
            return new Intl.DateTimeFormat(
                l,
                z === undefined ? format : { ...format, timeZone: z },
            );
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
        }
    }
    return new Intl.DateTimeFormat(undefined, format);
}

/** A relative formatter for `locale`, short style, with calendar words or without. */
function relativeFormatter(
    locale: string | undefined,
    numeric: 'auto' | 'always',
): Intl.RelativeTimeFormat {
    return cached(JSON.stringify(['relative', locale, numeric]), () =>
        lenient(
            (withLocale) =>
                new Intl.RelativeTimeFormat(withLocale ? locale : undefined, {
                    numeric,
                    style: 'short',
                }),
        ),
    );
}

/** The wall clock of `time` in `zone`, as numbers. */
function wallClock(
    time: number,
    zone: string | undefined,
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
    const parts = dateFormatter('en-US', zone, {
        calendar: 'gregory',
        numberingSystem: 'latn',
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
    }).formatToParts(new Date(time));
    const read = (type: Intl.DateTimeFormatPartTypes): number =>
        Number(parts.find((part) => part.type === type)?.value ?? 0);
    return {
        year: read('year'),
        month: read('month'),
        day: read('day'),
        hour: read('hour') % 24,
        minute: read('minute'),
        second: read('second'),
    };
}

/** How many calendar days in `zone` lie between `now` and `time`: negative for a past time. */
function calendarDays(time: number, now: number, zone: string | undefined): number {
    const date = (ms: number): number => {
        const wall = wallClock(ms, zone);
        return Date.UTC(wall.year, wall.month - 1, wall.day);
    };
    return Math.round((date(time) - date(now)) / DAY);
}

/**
 * The relative wording of a moment `distance` away from `now`, in the unit its size calls for.
 * Under a day the units are elapsed time; from a day on they are calendar days in `zone`, so a
 * calendar word ("yesterday", "vorgestern") is true, and months and years are worded as numbers.
 */
function relativeWords(
    locale: string | undefined,
    distance: number,
    now: number,
    zone: string | undefined,
): string {
    const format = relativeFormatter(locale, 'auto');
    const size = Math.abs(distance);
    if (size < MINUTE) return format.format(0, 'second');
    if (size < HOUR) return format.format(Math.trunc(distance / MINUTE), 'minute');
    if (size < DAY) return format.format(Math.trunc(distance / HOUR), 'hour');
    const days = calendarDays(now + distance, now, zone);
    if (Math.abs(days) < 30) return format.format(days, 'day');
    const counted = relativeFormatter(locale, 'always');
    if (Math.abs(days) < 365) return counted.format(Math.trunc(days / 30), 'month');
    return counted.format(Math.trunc(days / 365), 'year');
}

/**
 * Words a moment against `options.now` for a reader: "5 min. ago", "yesterday", "in 2 hr.", or,
 * past `absoluteAfter`, a date. The wording is the runtime's (`Intl.RelativeTimeFormat`, short
 * style). Under a day the units are elapsed time truncated toward zero: under a minute is "now",
 * under an hour minutes, under a day hours. From a full day on the count is of calendar days in
 * `timeZone` (`numeric: 'auto'`, so a calendar word is used and is true: 26 hours back across two
 * midnights is two days, never "yesterday"); from 30 days on it is months of 30 days and from 365
 * years of 365, always as a number ("1 mo. ago", "1 yr. ago"), because a count of elapsed months is
 * not a calendar month.
 *
 * `exact` is the same moment in full ({@link RelativeTimeOptions.exactFormat}) and `iso` is its
 * machine value. Returns `null` for a value that does not parse to a finite time. A locale or a
 * time zone the runtime does not know is left out and the call retried, so neither throws; a
 * format option object the runtime rejects (for instance `dateStyle` beside `hour`) throws as
 * `Intl` does.
 */
export function formatRelativeTime(
    value: Date | number | string,
    options: RelativeTimeOptions,
): RelativeTimeText | null {
    const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
    if (!Number.isFinite(time) || !Number.isFinite(options.now)) return null;
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return null;

    const locale = options.locale ?? documentLocale();
    const distance = time - options.now;
    const exact = dateFormatter(
        locale,
        options.timeZone,
        options.exactFormat ?? { dateStyle: 'long', timeStyle: 'short' },
    ).format(date);
    const absolute =
        options.absoluteAfter !== undefined && Math.abs(distance) >= options.absoluteAfter;
    const text = absolute
        ? dateFormatter(
              locale,
              options.timeZone,
              options.absoluteFormat ?? { dateStyle: 'medium' },
          ).format(date)
        : relativeWords(locale, distance, options.now, options.timeZone);
    return { text, exact, iso: date.toISOString(), absolute };
}

/** The length of the unit a text of this size is counted in. */
function unitOf(size: number): number {
    if (size < MINUTE) return MINUTE;
    if (size < HOUR) return MINUTE;
    if (size < DAY) return HOUR;
    if (size < 30 * DAY) return DAY;
    if (size < 365 * DAY) return 30 * DAY;
    return 365 * DAY;
}

/**
 * The steady refresh rate of a relative text for a moment `distanceMs` away from now (either
 * direction): every 10 s under a minute, every minute under an hour, every hour beyond. It takes
 * three values only, so a subscription can be keyed on it; {@link relativeTimeRefreshMs} is the
 * wait that follows the clock inside it.
 */
export function relativeTimeCadenceMs(distanceMs: number): number {
    const size = Math.abs(distanceMs);
    return size < MINUTE ? 10_000 : size < HOUR ? MINUTE : HOUR;
}

/** What {@link relativeTimeRefreshMs} can take into account besides the distance. */
export interface RelativeTimeRefreshOptions {
    /**
     * The present, in epoch milliseconds. Given, a moment a day or more away waits for the next
     * midnight in `timeZone` at the most, which is when its count of calendar days changes.
     */
    now?: number;
    /** The zone the days are counted in, as given to {@link formatRelativeTime}. */
    timeZone?: string;
    /** The threshold given to {@link formatRelativeTime}: the wait ends where the text switches. */
    absoluteAfter?: number;
}

/**
 * How long a relative text needs before it is drawn again, for a moment `distanceMs` away from
 * now: positive for a future moment, negative for a past one. The base is every 10 s under a
 * minute, every minute under an hour and every hour beyond, and it is cut short to the time left
 * until the text would change (a count rolling over, or a unit changing), so a shrinking future
 * time never shows "in 1 hr." with one minute left. With `options` it is also cut to the next
 * midnight in the time zone (for a count of calendar days) and to the moment `absoluteAfter`
 * switches between the words and the date. The answer is never under a second.
 */
export function relativeTimeRefreshMs(
    distanceMs: number,
    options: RelativeTimeRefreshOptions = {},
): number {
    const size = Math.abs(distanceMs);
    const base = relativeTimeCadenceMs(distanceMs);
    const unit = unitOf(size);
    const whole = Math.floor(size / unit);
    // A past time grows into the next whole unit; a future one shrinks below the current one, and
    // under a minute a future time reads "now" until it has become a minute in the past.
    const waits = [
        base,
        distanceMs > 0
            ? size < MINUTE
                ? size + MINUTE
                : size - whole * unit + 1
            : (whole + 1) * unit - size,
    ];
    const { now, timeZone, absoluteAfter } = options;
    if (now !== undefined && Number.isFinite(now) && size >= DAY) {
        const wall = wallClock(now, timeZone);
        const since = ((wall.hour * 60 + wall.minute) * 60 + wall.second) * 1_000 + (now % 1_000);
        waits.push(DAY - since + 1);
    }
    if (absoluteAfter !== undefined && Number.isFinite(absoluteAfter)) {
        // A past moment grows into the date; a future one shrinks back into words.
        if (distanceMs <= 0 && size < absoluteAfter) waits.push(absoluteAfter - size);
        if (distanceMs > 0 && size >= absoluteAfter) waits.push(size - absoluteAfter + 1);
    }
    return Math.max(1_000, Math.min(...waits));
}

/**
 * Calls `listener` with `Date.now()` on a clock the whole document shares: one `setTimeout`
 * chain, armed for the earliest of every subscriber's `everyMs` and, when it gives one, its
 * `waitMs()` (how long until its text next changes, asked again after each tick; never under a
 * second). It is re-armed when a subscriber joins or leaves, runs nothing while no one is
 * subscribed, and a tab that becomes visible again reads at once, so a hidden tab never shows
 * stale text. A listener that throws is reported (`reportError`, else `console.error`) and the
 * others and the clock go on. Returns the function that unsubscribes; calling it twice is harmless.
 *
 * A subscriber keys its subscription on the steady `everyMs` ({@link relativeTimeCadenceMs}) and
 * lets `waitMs` follow the clock, which does not restart anything: pass `() =>
 * relativeTimeRefreshMs(moment - Date.now(), { now: Date.now(), timeZone })`. `everyMs` is clamped
 * to what a timer takes: at least 1, at most 2 147 483 647, and 1 000 for a `NaN`.
 */
export function subscribeRelativeTimeClock(
    everyMs: number,
    listener: (now: number) => void,
    waitMs?: () => number,
): () => void {
    return joinRelativeTimeClock(everyMs, listener, waitMs);
}
