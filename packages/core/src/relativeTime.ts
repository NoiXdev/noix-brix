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
    /** IANA zone for the exact and the absolute text. Left out: the runtime's. */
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

/** A date formatter for `locale`, `zone` and `format`, dropping what the runtime does not know. */
function dateFormatter(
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

/** The relative wording of a signed distance, in the unit its size calls for. */
function relativeWords(locale: string | undefined, distance: number): string {
    const format = lenient(
        (withLocale) =>
            new Intl.RelativeTimeFormat(withLocale ? locale : undefined, {
                numeric: 'auto',
                style: 'short',
            }),
    );
    const size = Math.abs(distance);
    if (size < MINUTE) return format.format(0, 'second');
    if (size < HOUR) return format.format(Math.trunc(distance / MINUTE), 'minute');
    if (size < DAY) return format.format(Math.trunc(distance / HOUR), 'hour');
    const days = Math.trunc(distance / DAY);
    if (Math.abs(days) < 30) return format.format(days, 'day');
    if (Math.abs(days) < 365) return format.format(Math.trunc(days / 30), 'month');
    return format.format(Math.trunc(days / 365), 'year');
}

/**
 * Words a moment against `options.now` for a reader: "5 min. ago", "yesterday", "in 2 hr.", or,
 * past `absoluteAfter`, a date. The wording is the runtime's (`Intl.RelativeTimeFormat`, short
 * style, `numeric: 'auto'`), in units of elapsed time truncated toward zero: under a minute is
 * "now", under an hour minutes, under a day hours, under 30 days days (so one full day reads
 * "yesterday"), under 365 days months of 30 days, then years of 365.
 *
 * `exact` is the same moment in full ({@link RelativeTimeOptions.exactFormat}) and `iso` is its
 * machine value. Returns `null` for a value that does not parse to a finite time. Never throws:
 * a locale or a time zone the runtime does not know is left out and the call retried.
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
        : relativeWords(locale, distance);
    return { text, exact, iso: date.toISOString(), absolute };
}

/**
 * How often a relative text needs drawing again, for a moment `distanceMs` away from now (either
 * direction): every 10 s under a minute, every minute under an hour, every hour beyond.
 */
export function relativeTimeRefreshMs(distanceMs: number): number {
    const size = Math.abs(distanceMs);
    if (size < MINUTE) return 10_000;
    if (size < HOUR) return MINUTE;
    return HOUR;
}

/**
 * Calls `listener` with `Date.now()` on a clock the whole document shares: one `setTimeout`
 * chain, whose period is the smallest `everyMs` among the subscribers. It is re-armed when a
 * subscriber joins or leaves, runs nothing while no one is subscribed, and a tab that becomes
 * visible again reads at once, so a hidden tab never shows stale text. Returns the function that
 * unsubscribes; calling it twice is harmless.
 */
export function subscribeRelativeTimeClock(
    everyMs: number,
    listener: (now: number) => void,
): () => void {
    return joinRelativeTimeClock(everyMs, listener);
}
