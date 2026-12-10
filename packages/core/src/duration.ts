/**
 * Reading and writing a duration typed as hours and minutes, the logic of `DurationField` in
 * both component packages, so that a table cell or a summary formats a duration the way the
 * field does. Framework-free and locale-free: the forms below are read the same in every
 * language.
 */

/** What `parseDuration` read: nothing, a whole number of minutes, or text it cannot read. */
export type DurationReading =
    { kind: 'empty' } | { kind: 'minutes'; minutes: number } | { kind: 'unreadable' };

const EMPTY: DurationReading = { kind: 'empty' };
const UNREADABLE: DurationReading = { kind: 'unreadable' };

/** At most this many digits in one number, so the arithmetic below stays exact. */
const MAX_DIGITS = 12;

const NUMBER = String.raw`(\d{1,${MAX_DIGITS}})(?:[.,](\d{1,${MAX_DIGITS}}))?`;
const CLOCK = /^(\d{1,12}):(\d{2})$/;
const HOURS = new RegExp(`^${NUMBER}$`);
const HOURS_UNIT = new RegExp(`^${NUMBER}\\s*h$`, 'i');
const MINUTES_UNIT = new RegExp(`^${NUMBER}\\s*(?:m|min)$`, 'i');
const HOURS_AND_MINUTES = /^(\d{1,12})\s*h\s*(\d{1,2})(?:\s*(?:m|min))?$/i;

/**
 * Whole minutes for `whole` and the decimal digits `fraction` of `unit` minutes each, rounded to
 * the nearest minute, a half rounding up. Exact: integer arithmetic only, no float.
 */
function toMinutes(whole: string, fraction: string | undefined, unit: number): number | null {
    const digits = fraction ?? '';
    const scale = 10n ** BigInt(digits.length);
    const scaled = BigInt(whole) * scale + BigInt(digits || '0');
    // round(scaled * unit / scale), half up.
    const minutes = (scaled * BigInt(unit) * 2n + scale) / (2n * scale);
    // A typed duration that is not zero never becomes zero without a word: it is refused.
    if (minutes === 0n && scaled > 0n) return null;
    return minutes <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(minutes) : null;
}

function reading(minutes: number | null): DurationReading {
    return minutes === null ? UNREADABLE : { kind: 'minutes', minutes };
}

/**
 * Reads a duration. The forms, with surrounding space ignored and the units in any case:
 *
 * - `h:mm`, hours and two digits of minutes from 0 to 59: `1:30` is 90 minutes. Hours past 24
 *   stay hours (`26:15` is 1575 minutes); there is no day unit.
 * - a number of hours, whole or with a decimal comma or point: `2`, `1,5`, `1.5`. Only a colon
 *   separates hours from minutes, so `1.30` is 1.3 hours, 78 minutes.
 * - a number with `h`: `1h`, `1,5 h`.
 * - a number with `m` or `min`: `90m`, `90 min`.
 * - hours and minutes: `1h 30m`, `1 h 30 min`, `1h 30`, the minutes from 0 to 59.
 *
 * Fractions of a minute round to the nearest minute, a half up (`0,01` hours is 1 minute),
 * but a duration that is not zero and would round to zero (`0,005` hours) is `unreadable`. Empty
 * or blank text is `empty`, never 0. A negative, a minute past 59, two separators (`1,5,0`), a
 * number of more than twelve digits, a value past `Number.MAX_SAFE_INTEGER` minutes and every
 * other text is `unreadable`.
 */
export function parseDuration(text: string): DurationReading {
    const value = text.trim();
    if (value === '') return EMPTY;
    let match = CLOCK.exec(value);
    if (match) {
        const minutes = Number(match[2]);
        if (minutes > 59) return UNREADABLE;
        const hours = toMinutes(match[1]!, undefined, 60);
        return reading(hours === null ? null : safeSum(hours, minutes));
    }
    match = HOURS.exec(value) ?? HOURS_UNIT.exec(value);
    if (match) return reading(toMinutes(match[1]!, match[2], 60));
    match = MINUTES_UNIT.exec(value);
    if (match) return reading(toMinutes(match[1]!, match[2], 1));
    match = HOURS_AND_MINUTES.exec(value);
    if (match) {
        const minutes = Number(match[2]);
        if (minutes > 59) return UNREADABLE;
        const hours = toMinutes(match[1]!, undefined, 60);
        return reading(hours === null ? null : safeSum(hours, minutes));
    }
    return UNREADABLE;
}

function safeSum(a: number, b: number): number | null {
    const sum = a + b;
    return Number.isSafeInteger(sum) ? sum : null;
}

/**
 * Writes whole minutes as `h:mm`: `formatDuration(45)` is `'0:45'`, `formatDuration(1575)` is
 * `'26:15'`. The same in every language. Throws a `RangeError` for anything but a whole number
 * of minutes from 0 up to `Number.MAX_SAFE_INTEGER`, which `parseDuration` never returns.
 */
export function formatDuration(minutes: number): string {
    if (!Number.isSafeInteger(minutes) || minutes < 0) {
        throw new RangeError(`formatDuration takes whole minutes from 0, not ${minutes}.`);
    }
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `${hours}:${String(rest).padStart(2, '0')}`;
}
