/*
 * Time of day for the time picker. A time travels as 'HH:MM' on a 24-hour clock, and an empty
 * field is the empty string, never midnight. The functions here know no component and no
 * locale: `hh:mm` is the same string in every language the picker is shown in, so the value
 * has no second, display-only form to keep in step with.
 */

export interface TimeParts {
    hour: number;
    minute: number;
}

/** What a step that cannot build a column falls back to: the quarter hour. */
const DEFAULT_MINUTE_STEP = 15;

// One or two hour digits, exactly two minute digits, optional exactly-two-digit seconds. A
// minute with one digit is a minute still being typed, so it is not a time yet.
const WHOLE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
// The same time without the colon, which is what a numeric keypad produces: `0930` and `930`.
// Three or four digits only; the minutes are always the last two.
const BARE = /^(\d{1,2})(\d{2})$/;

const pad = (n: number): string => String(n).padStart(2, '0');

/**
 * Reads a whole time, or `null`. Seconds are accepted (an API hands times out as `HH:MM:SS`)
 * and dropped. The colon-free `HHMM` and `HMM` are read too. `null` is also the answer for empty
 * text: whether that is "cleared" or "not a time" is for the caller to decide, since only the
 * caller knows what to do with each.
 */
export function parseTime(text: string): TimeParts | null {
    const match = WHOLE.exec(text.trim()) ?? BARE.exec(text.trim());
    if (!match) {
        return null;
    }
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    const second = match[3] === undefined ? 0 : Number(match[3]);
    if (hour > 23 || minute > 59 || second > 59) {
        return null;
    }

    return { hour, minute };
}

// The forms a person types that the live reading leaves alone: a dot or a comma for the colon
// (`14.45`, `14,45`, two minute digits), one minute digit after a colon (`19:7`), a bare hour.
const DOTTED = /^(\d{1,2})[.,](\d{2})$/;
const SHORT_MINUTE = /^(\d{1,2}):(\d)$/;
const BARE_HOUR = /^(\d{1,2})$/;

/**
 * Reads a time as a person types it, for a commit on Enter or blur: everything `parseTime` reads,
 * and `H.MM` / `HH.MM`, `H,MM` / `HH,MM`, `H:M` / `HH:M` and a bare hour `H` / `HH` (minute 0).
 * `null` for anything else, an hour past 23, a minute past 59 and empty text included. A one-digit
 * minute after a dot or a comma (`14.5`) is refused: it could be 14:05 or 14:50.
 *
 * `options.short: false` refuses the two short forms, the bare hour and the one-digit minute:
 * each is also what is left of a whole time after a deleted character (`14:3` of `14:30`, `14` of
 * `14:30`), so a caller that wants to read only the whole forms and the dotted and comma ones
 * passes it. `TimePicker` reads the short forms on Enter and on blur alike.
 */
export function parseTypedTime(text: string, options: { short?: boolean } = {}): TimeParts | null {
    const strict = parseTime(text);
    if (strict !== null) {
        return strict;
    }
    const value = text.trim();
    const short = options.short ?? true;
    const match =
        DOTTED.exec(value) ?? (short ? (SHORT_MINUTE.exec(value) ?? BARE_HOUR.exec(value)) : null);
    if (!match) {
        return null;
    }
    const hour = Number(match[1]);
    const minute = match[2] === undefined ? 0 : Number(match[2]);
    if (hour > 23 || minute > 59) {
        return null;
    }

    return { hour, minute };
}

/** `{ hour: 9, minute: 5 }` as `'09:05'`. */
export function formatTime(parts: TimeParts): string {
    return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

/** Whether the text is a finished time, which is when a typing field may commit it. */
export function isWholeTime(text: string): boolean {
    return parseTime(text) !== null;
}

/** The twenty-four hours as two-digit strings. */
export function hourOptions(): string[] {
    return Array.from({ length: 24 }, (_, hour) => pad(hour));
}

/**
 * The minutes the right-hand column offers, from `'00'` in steps of `step`. A step that
 * cannot build a column (zero, negative, fractional, past an hour) gives the quarter hour
 * rather than an endless loop or a one-entry column.
 */
export function minuteOptions(step: number): string[] {
    const safe = Number.isInteger(step) && step > 0 && step <= 60 ? step : DEFAULT_MINUTE_STEP;
    const minutes: string[] = [];
    for (let minute = 0; minute < 60; minute += safe) {
        minutes.push(pad(minute));
    }

    return minutes;
}
