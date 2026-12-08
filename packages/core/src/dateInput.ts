import { formatLabel, type UiLabels } from './labels';

/*
 * Typed date handling for the date pickers. Dates travel as 'YYYY-MM-DD' strings and are built
 * from integer parts only: never through Date#toISOString(), which shifts the day by the timezone
 * offset (and by daylight saving) for local dates.
 */

export type DateParse = { kind: 'empty' } | { kind: 'date'; iso: string } | { kind: 'invalid' };

export type DateTimeParse =
    { kind: 'empty' } | { kind: 'datetime'; date: string; time: string } | { kind: 'invalid' };

export type RangeParse =
    { kind: 'empty' } | { kind: 'range'; from: string; to: string } | { kind: 'invalid' };

export type RangePresetKey =
    'today' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'last30Days' | 'thisYear' | 'lastYear';

/** The range presets in the order the picker lists them. */
export const RANGE_PRESETS: readonly RangePresetKey[] = [
    'today',
    'thisWeek',
    'thisMonth',
    'lastMonth',
    'last30Days',
    'thisYear',
    'lastYear',
];

/** What picking a day without a time sets, and what a typed date without a time means. */
const DEFAULT_TIME = '09:00';

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

function daysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toIso(year: number, month: number, day: number): string {
    return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Calendar-day arithmetic on UTC midnight, so no local offset can move the day. */
function addDays(year: number, month: number, day: number, delta: number): string {
    const d = new Date(Date.UTC(year, month - 1, day + delta));

    return toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** A 2-digit year is 20xx up to the current year plus ten, 19xx after that. */
function expandYear(yy: number, currentYear: number): number {
    return yy <= (currentYear % 100) + 10 ? 2000 + yy : 1900 + yy;
}

// d.m.yy / d.m.yyyy with `.`, `-`, `/` or spaces between the parts (whitespace around a
// separator is tolerated: `03. 04. 2025`); ddmmyy / ddmmyyyy without.
const SEPARATED = /^(\d{1,2})(?:\s*[./-]\s*|\s+)(\d{1,2})(?:\s*[./-]\s*|\s+)(\d{4}|\d{2})$/;
const COMPACT = /^(\d{2})(\d{2})(\d{4}|\d{2})$/;

/**
 * Reads a typed date: day, month and year separated by `.`, `-`, `/` or spaces, or written
 * together as ddmmyy or ddmmyyyy. A two-digit year is 20xx up to the current year plus ten, else
 * 19xx. Blank text is `empty`; anything else it cannot read, an impossible day included, is
 * `invalid`.
 */
export function parseDateInput(text: string, today: Date = new Date()): DateParse {
    const value = text.trim();

    if (value === '') {
        return { kind: 'empty' };
    }

    const match = SEPARATED.exec(value) ?? COMPACT.exec(value);

    if (!match) {
        return { kind: 'invalid' };
    }

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year =
        match[3]!.length === 2
            ? expandYear(Number(match[3]), today.getFullYear())
            : Number(match[3]);

    if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
        return { kind: 'invalid' };
    }

    return { kind: 'date', iso: toIso(year, month, day) };
}

/**
 * Puts in the dots while a date is typed, wherever they can only go: a day digit 4-9 and a month
 * digit 2-9 stand alone ('9999' → '9.9.99'), 0-3 and 0-1 wait for the next digit, and a pair
 * that is no day or month splits ('35' → '3.5.'). A typed dot ends the part it follows; a dot
 * with no digits before it (right after an automatic one, say) is absorbed. The year takes the
 * digits as they come. Anything but digits and dots (other separators, a time) is left as typed.
 */
export function maskDateTyping(text: string): string {
    if (!/^[\d.]*$/.test(text)) {
        return text;
    }

    const parts: string[] = [''];
    // The highest first digit that may still grow into a pair: 3 for the day (30, 31), 1 for the month.
    const waits = (part: number) => (part === 0 ? 3 : 1);
    const fits = (pair: number, part: number) => pair >= 1 && pair <= (part === 0 ? 31 : 12);

    function startPart(char: string): void {
        const index = parts.length - 1;
        parts[index] = char;
        if (index < 2 && Number(char) > waits(index)) {
            parts.push('');
        }
    }

    for (const char of text) {
        const index = parts.length - 1;
        const part = parts[index]!;

        if (char === '.') {
            if (index < 2 && part !== '') {
                parts.push('');
            }
        } else if (index === 2) {
            parts[2] = part + char;
        } else if (part === '') {
            startPart(char);
        } else if (fits(Number(part + char), index)) {
            parts[index] = part + char;
            parts.push('');
        } else {
            // No day (or month) with this digit: the one before stands, this one starts the next part.
            parts.push('');
            startPart(char);
        }
    }

    return parts.join('.');
}

/** '2027-03-31' → '31.03.2027'; an empty or malformed value → ''. */
export function formatIsoDate(iso: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

    return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}

// A trailing time: H:MM / HH:MM, or four digits (HHMM).
const TRAILING_TIME = /^(.+?)\s+(?:(\d{1,2}):(\d{2})|(\d{2})(\d{2}))$/;

/**
 * Reads a typed date with an optional time after a space (H:MM, HH:MM or HHMM). A date alone
 * takes 09:00, as picking a day does. Blank text is `empty`; an unreadable date or a time past
 * 23:59 is `invalid`.
 */
export function parseDateTimeInput(text: string, today: Date = new Date()): DateTimeParse {
    const value = text.trim();

    if (value === '') {
        return { kind: 'empty' };
    }

    // The whole text first: a space-separated date ("5 11 2026") must not read as date + time.
    const whole = parseDateInput(value, today);

    if (whole.kind === 'date') {
        return { kind: 'datetime', date: whole.iso, time: DEFAULT_TIME };
    }

    const match = TRAILING_TIME.exec(value);

    if (!match) {
        return { kind: 'invalid' };
    }

    const hours = Number(match[2] ?? match[4]);
    const minutes = Number(match[3] ?? match[5]);
    const date = parseDateInput(match[1]!, today);

    if (date.kind !== 'date' || hours > 23 || minutes > 59) {
        return { kind: 'invalid' };
    }

    return { kind: 'datetime', date: date.iso, time: `${pad(hours)}:${pad(minutes)}` };
}

const FROM_PREFIX = /^(?:ab|from)\s+(.+)$/i;
const UNTIL_PREFIX = /^(?:bis|until)\s+(.+)$/i;
// An en dash with or without spaces, or a hyphen WITH spaces: a bare hyphen is a date separator.
const RANGE_SEPARATOR = /\s*–\s*|\s+-\s+/;

/**
 * Reads a typed range: two dates around an en dash or a hyphen with spaces round it, a start
 * alone after `ab` or `from`, an end alone after `bis` or `until`, or one date as both ends. Two
 * ends in the wrong order are swapped. Blank text is `empty`; anything else it cannot read is
 * `invalid`.
 */
export function parseRangeInput(text: string, today: Date = new Date()): RangeParse {
    const value = text.trim();

    if (value === '') {
        return { kind: 'empty' };
    }

    const fromOnly = FROM_PREFIX.exec(value);
    const untilOnly = fromOnly ? null : UNTIL_PREFIX.exec(value);

    if (fromOnly || untilOnly) {
        const date = parseDateInput((fromOnly ?? untilOnly)![1]!, today);

        if (date.kind !== 'date') {
            return { kind: 'invalid' };
        }

        return fromOnly
            ? { kind: 'range', from: date.iso, to: '' }
            : { kind: 'range', from: '', to: date.iso };
    }

    const parts = value.split(RANGE_SEPARATOR);

    if (parts.length > 2) {
        return { kind: 'invalid' };
    }

    const first = parseDateInput(parts[0]!, today);
    const second = parts.length === 2 ? parseDateInput(parts[1]!, today) : first;

    if (first.kind !== 'date' || second.kind !== 'date') {
        return { kind: 'invalid' };
    }

    return first.iso <= second.iso
        ? { kind: 'range', from: first.iso, to: second.iso }
        : { kind: 'range', from: second.iso, to: first.iso };
}

/** 'DD.MM.YYYY – DD.MM.YYYY', or the from / to label when only one side is set. */
export function formatRange(
    from: string,
    to: string,
    labels: Pick<UiLabels, 'dateRangeFrom' | 'dateRangeTo'>,
): string {
    if (from !== '' && to !== '') {
        return `${formatIsoDate(from)} – ${formatIsoDate(to)}`;
    }

    if (from !== '') {
        return formatLabel(labels.dateRangeFrom, { date: formatIsoDate(from) });
    }

    if (to !== '') {
        return formatLabel(labels.dateRangeTo, { date: formatIsoDate(to) });
    }

    return '';
}

/** Whether `iso` lies inside the inclusive bounds; an empty or missing bound is open. */
export function isWithin(iso: string, min?: string, max?: string): boolean {
    return (!min || iso >= min) && (!max || iso <= max);
}

/**
 * The first and last day of a preset range around `today`, as 'YYYY-MM-DD'. A week starts on
 * Monday, and `last30Days` ends today and counts it as one of its thirty days.
 */
export function rangePreset(key: RangePresetKey, today: Date): { from: string; to: string } {
    const year = today.getFullYear();
    const month = today.getMonth() + 1;
    const day = today.getDate();
    const todayIso = toIso(year, month, day);

    switch (key) {
        case 'today':
            return { from: todayIso, to: todayIso };
        case 'thisWeek': {
            // Weeks start on Monday: getUTCDay() is 0 for Sunday.
            const sinceMonday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;

            return {
                from: addDays(year, month, day, -sinceMonday),
                to: addDays(year, month, day, 6 - sinceMonday),
            };
        }
        case 'thisMonth':
            return {
                from: toIso(year, month, 1),
                to: toIso(year, month, daysInMonth(year, month)),
            };
        case 'lastMonth': {
            const lastYear = month === 1 ? year - 1 : year;
            const lastMonth = month === 1 ? 12 : month - 1;

            return {
                from: toIso(lastYear, lastMonth, 1),
                to: toIso(lastYear, lastMonth, daysInMonth(lastYear, lastMonth)),
            };
        }
        case 'last30Days':
            return { from: addDays(year, month, day, -29), to: todayIso };
        case 'thisYear':
            return { from: toIso(year, 1, 1), to: toIso(year, 12, 31) };
        case 'lastYear':
            return { from: toIso(year - 1, 1, 1), to: toIso(year - 1, 12, 31) };
    }
}
