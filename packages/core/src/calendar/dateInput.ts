import type { UiLabels } from '../labels';
import { formatLabel } from '../labels/format';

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

/**
 * The order and the separator a date is typed and shown in: an order of day, month and year and
 * one of `.`, `/` and `-`. `'DD.MM.YYYY'` is the default every date field starts with.
 */
export type DateFormatPattern =
    | 'DD.MM.YYYY'
    | 'DD/MM/YYYY'
    | 'DD-MM-YYYY'
    | 'MM/DD/YYYY'
    | 'MM.DD.YYYY'
    | 'MM-DD-YYYY'
    | 'YYYY-MM-DD'
    | 'YYYY/MM/DD'
    | 'YYYY.MM.DD';

/**
 * The first day of a calendar week: a weekday, or `'locale'` for the one the field's language
 * uses.
 */
export type WeekStart = 'locale' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

/** A day of the week as a number, 0 for Sunday to 6 for Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** The typed format a date field uses when it is given none: day, month and year with dots. */
export const DEFAULT_DATE_FORMAT: DateFormatPattern = 'DD.MM.YYYY';

const DATE_FORMATS: readonly DateFormatPattern[] = [
    'DD.MM.YYYY',
    'DD/MM/YYYY',
    'DD-MM-YYYY',
    'MM/DD/YYYY',
    'MM.DD.YYYY',
    'MM-DD-YYYY',
    'YYYY-MM-DD',
    'YYYY/MM/DD',
    'YYYY.MM.DD',
];

type Part = 'D' | 'M' | 'Y';

/** A format's three parts in their order, and the separator between them. */
function formatParts(format: DateFormatPattern): { order: [Part, Part, Part]; separator: string } {
    const separator = format.startsWith('Y') ? format[4]! : format[2]!;
    const order = format.split(separator).map((token) => token[0] as Part);

    return { order: order as [Part, Part, Part], separator };
}

/** The language fallback of the date fields: the tag is not used when it is not one. */
const FALLBACK_LOCALE = 'de';

/**
 * The language a date field names its months and days in: `tag` when `Intl` accepts it as a
 * language tag, else German. An empty tag and the underscore form a server writes (`en_US`) are
 * both refused and give German; the tag is returned as given, not rewritten.
 */
export function resolveDateLocale(tag?: string): string {
    if (!tag) {
        return FALLBACK_LOCALE;
    }
    try {
        Intl.getCanonicalLocales(tag);
        return tag;
    } catch {
        return FALLBACK_LOCALE;
    }
}

/**
 * The typed format a language writes a numeric date in, read from
 * `Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })`: its order
 * and the separator after its first part, space trimmed. A separator that is none of `.`, `/`
 * and `-` becomes `-` for a year-first order and `/` otherwise. The answer follows the runtime's
 * own locale data, so two runtimes can differ for the same tag. A tag the runtime has no data for
 * (`Intl.DateTimeFormat.supportedLocalesOf` gives nothing) is the default, `'DD.MM.YYYY'`, and
 * never the machine's own order, which is what `Intl` would fall back to.
 */
export function dateFormatFor(locale: string): DateFormatPattern {
    const tag = resolveDateLocale(locale);
    if (Intl.DateTimeFormat.supportedLocalesOf(tag).length === 0) {
        return DEFAULT_DATE_FORMAT;
    }
    const parts = new Intl.DateTimeFormat(tag, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).formatToParts(new Date(2026, 2, 5));
    const order = parts
        .filter((part) => part.type === 'day' || part.type === 'month' || part.type === 'year')
        .map((part) => (part.type === 'day' ? 'DD' : part.type === 'month' ? 'MM' : 'YYYY'));
    const literal = parts.find((part) => part.type === 'literal')?.value.trim() ?? '';
    const separator = ['.', '/', '-'].includes(literal) ? literal : order[0] === 'YYYY' ? '-' : '/';
    const format = order.join(separator) as DateFormatPattern;

    return DATE_FORMATS.includes(format) ? format : DEFAULT_DATE_FORMAT;
}

/**
 * The typed format a field uses: the given pattern, the language's own for `'locale'`, and the
 * default (`'DD.MM.YYYY'`) when none, or no known pattern, is given.
 */
export function resolveDateFormat(
    format: 'locale' | DateFormatPattern | undefined,
    locale: string,
): DateFormatPattern {
    if (format === 'locale') {
        return dateFormatFor(locale);
    }

    return format !== undefined && DATE_FORMATS.includes(format) ? format : DEFAULT_DATE_FORMAT;
}

// Typed ISO: a four-digit year, a month and a day with hyphens. Read before any format's order.
const TYPED_ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
// `.`, `-`, `/` or spaces between the parts (whitespace around a separator is tolerated:
// `03. 04. 2025`); the compact form without.
const SEP = String.raw`(?:\s*[./-]\s*|\s+)`;
const YEAR_LAST = new RegExp(String.raw`^(\d{1,2})${SEP}(\d{1,2})${SEP}(\d{4}|\d{2})$`);
const YEAR_LAST_COMPACT = /^(\d{2})(\d{2})(\d{4}|\d{2})$/;
const YEAR_FIRST = new RegExp(String.raw`^(\d{4})${SEP}(\d{1,2})${SEP}(\d{1,2})$`);
const YEAR_FIRST_COMPACT = /^(\d{4})(\d{2})(\d{2})$/;

function checkedDate(year: number, month: number, day: number): DateParse {
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
        return { kind: 'invalid' };
    }

    return { kind: 'date', iso: toIso(year, month, day) };
}

/**
 * Reads a typed date in the order of `format` (day first by default): day, month and year
 * separated by `.`, `-`, `/` or spaces, whatever the format's own separator, or written together
 * (ddmmyy and ddmmyyyy day first, mmddyy and mmddyyyy month first, yyyymmdd year first). A
 * two-digit year is 20xx up to the current year plus ten, else 19xx, and only an order that ends
 * in the year reads one. ISO text (`YYYY-MM-DD`) is read as year, month and day before the
 * format's order is tried, so it is never read day first; `readIso: false` switches that off.
 * Blank text is `empty`; anything else it cannot read, an impossible day included, is `invalid`.
 */
export function parseDateInput(
    text: string,
    today: Date = new Date(),
    format: DateFormatPattern = DEFAULT_DATE_FORMAT,
    readIso = true,
): DateParse {
    const value = text.trim();

    if (value === '') {
        return { kind: 'empty' };
    }

    const iso = readIso ? TYPED_ISO.exec(value) : null;
    if (iso) {
        return checkedDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    }

    const { order } = formatParts(format);

    if (order[0] === 'Y') {
        const match = YEAR_FIRST.exec(value) ?? YEAR_FIRST_COMPACT.exec(value);

        return match
            ? checkedDate(Number(match[1]), Number(match[2]), Number(match[3]))
            : { kind: 'invalid' };
    }

    const match = YEAR_LAST.exec(value) ?? YEAR_LAST_COMPACT.exec(value);

    if (!match) {
        return { kind: 'invalid' };
    }

    const first = Number(match[1]);
    const second = Number(match[2]);
    const year =
        match[3]!.length === 2
            ? expandYear(Number(match[3]), today.getFullYear())
            : Number(match[3]);

    return order[0] === 'D' ? checkedDate(year, second, first) : checkedDate(year, first, second);
}

/**
 * Puts in the separators while a date is typed, in the order of `format` (day first with dots by
 * default), wherever they can only go: a day digit 4-9 and a month digit 2-9 stand alone
 * ('9999' → '9.9.99'), 0-3 and 0-1 wait for the next digit, and a pair that is no day or month
 * splits ('35' → '3.5.'). A year that comes first closes after four digits, unless its first digit
 * is a zero: `050326` is no year-first date, so it is left for the parser to refuse rather than
 * closed into the year 503. A typed separator ends the part it follows; one with no digits before
 * it (right after an automatic one, say) is absorbed. The last part takes the digits as they come.
 * Anything but digits and the format's separator (another separator, a `T`, a space, a time) is
 * left as typed, and so is text that starts with four digits and a hyphen in a format that does
 * not start with the year (`DD-MM-YYYY`): the mask never grows a first part past two digits, so
 * that text was pasted, and pasted ISO text reaches the parser intact in every format. The cost:
 * a day and a month typed together and then a hyphen (`0503-2026`) are left as typed too, and
 * `parseDateInput` refuses them. ISO typed key by key steps out of the mask the same way: the
 * first four digits are masked as the format's own (`2026` shows `20.2.6`, since `0112` has to
 * become `01.12.`), and a hyphen typed after exactly the mask of four digits that do not start
 * with a zero turns the text back into those digits (`20.2.6-` → `2026-`), which is then left as
 * typed like a paste. In a hyphen format a hyphen typed right after an automatic one (`20-12-`)
 * is the ISO hyphen only when `typedSeparator` is `false`, that is when no separator before it
 * was typed by hand; with `true`, the default, it is the format's own and is absorbed, as a
 * hand-typed `20`, `-`, `12`, `-` needs. A field passes the history through `maskDateKey`, which
 * keeps it. `YYYY-MM-DD` is ISO already and is masked as it always was.
 */
export function maskDateTyping(
    text: string,
    format: DateFormatPattern = DEFAULT_DATE_FORMAT,
    typedSeparator = true,
): string {
    const { order, separator } = formatParts(format);

    const typedIso = unmaskTypedIso(text, format, separator, typedSeparator);
    if (typedIso !== null) {
        return typedIso;
    }
    if (order[0] !== 'Y' && /^\d{4}-/.test(text)) {
        return text;
    }
    if (![...text].every((char) => (char >= '0' && char <= '9') || char === separator)) {
        return text;
    }

    const parts: string[] = [''];
    // The highest first digit that may still grow into a pair: 3 for the day (30, 31), 1 for the month.
    const waits = (part: number) => (order[part] === 'D' ? 3 : 1);
    const fits = (pair: number, part: number) =>
        pair >= 1 && pair <= (order[part] === 'D' ? 31 : 12);

    function startPart(char: string): void {
        const index = parts.length - 1;
        parts[index] = char;
        if (index < 2 && order[index] !== 'Y' && Number(char) > waits(index)) {
            parts.push('');
        }
    }

    for (const char of text) {
        const index = parts.length - 1;
        const part = parts[index]!;

        if (char === separator) {
            if (index < 2 && part !== '') {
                parts.push('');
            }
        } else if (index === 2) {
            parts[2] = part + char;
        } else if (order[index] === 'Y') {
            parts[index] = part + char;
            if (parts[index]!.length === 4 && !parts[index]!.startsWith('0')) {
                parts.push('');
            }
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

    return parts.join(separator);
}

/**
 * The text with its masked year put back into the digits that were typed (`20.2.6-12` →
 * `2026-12`), when a hyphen follows exactly the mask of a four-digit year; `null` otherwise.
 */
function unmaskTypedIso(
    text: string,
    format: DateFormatPattern,
    separator: string,
    typedSeparator: boolean,
): string | null {
    if (format === 'YYYY-MM-DD') {
        return null;
    }
    for (let at = text.indexOf('-'); at !== -1; at = text.indexOf('-', at + 1)) {
        const before = text.slice(0, at);
        const digits = before.split(separator).join('');
        if (!/^[1-9]\d{3}$/.test(digits) || before === digits) {
            continue;
        }
        // In a hyphen format a hyphen right after an automatic one is the format's own, unless
        // every separator so far was the mask's.
        if (separator === '-' && before.endsWith('-') && typedSeparator) {
            continue;
        }
        if (maskDateTyping(digits, format) === before) {
            return digits + text.slice(at);
        }
    }

    return null;
}

/** What a date field remembers between keys: the text it showed, and how its separators came. */
export interface DateTypingState {
    /** The text after the last key, as the mask left it. */
    readonly text: string;
    /** Whether a separator of the format was typed by hand since the field was last set. */
    readonly typedSeparator: boolean;
}

/**
 * One key typed at the end of a date field, masked by `maskDateTyping` with the field's history:
 * `state` is what this returned for the key before (`null` for none), `text` the field's text
 * with `key` at its end. The history holds while the text before the key is the one the last key
 * left, or that text deleted back from its end, and still holds a separator. It is forgotten (no
 * separator typed by hand) once the text before the key holds none, so an emptied field and one
 * deleted back past its first separator start again, and when the text came from anywhere else:
 * a paste, a committed or an outside value, an edit in the middle. A key that is the format's
 * separator is remembered as typed by hand, unless it is the hyphen of ISO text (`2012-`, or a
 * hyphen typed into text that is ISO already), which types no separator of the format.
 */
export function maskDateKey(
    state: DateTypingState | null,
    text: string,
    key: string,
    format: DateFormatPattern = DEFAULT_DATE_FORMAT,
): DateTypingState {
    const { order, separator } = formatParts(format);
    const before = text.endsWith(key) ? text.slice(0, text.length - key.length) : null;
    const kept =
        state !== null &&
        before !== null &&
        state.text.startsWith(before) &&
        before.includes(separator);
    const typedSeparator = kept && state.typedSeparator;

    const masked = maskDateTyping(text, format, typedSeparator);
    // A hyphen that turned the text into ISO, or one typed into ISO text, is ISO's.
    const iso = order[0] !== 'Y' && /^\d{4}-/.test(masked);

    return { text: masked, typedSeparator: typedSeparator || (key.includes(separator) && !iso) };
}

/**
 * '2027-03-31' in the order and with the separator of `format`: '31.03.2027' by default,
 * '03/31/2027' for `'MM/DD/YYYY'`. An empty or malformed value → ''.
 */
export function formatIsoDate(
    iso: string,
    format: DateFormatPattern = DEFAULT_DATE_FORMAT,
): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

    if (!match) {
        return '';
    }

    const { order, separator } = formatParts(format);
    const value: Record<Part, string> = { Y: match[1]!, M: match[2]!, D: match[3]! };

    return order.map((part) => value[part]).join(separator);
}

/**
 * The labels a date placeholder is built from: what `datePlaceholderFor` reads. A wider object,
 * the whole label table or a family's constant among them, fits as it is.
 */
export type DatePlaceholderLabels = Pick<
    UiLabels,
    'datePlaceholder' | 'datePlaceholderDay' | 'datePlaceholderMonth' | 'datePlaceholderYear'
>;

/** The labels a date and time placeholder is built from: what `dateTimePlaceholderFor` reads. */
export type DateTimePlaceholderLabels = DatePlaceholderLabels &
    Pick<UiLabels, 'dateTimePlaceholder' | 'datePlaceholderTime'>;

/** The labels a date field's refusal is built from: what `dateInvalidFor` reads. */
export type DateInvalidLabels = DatePlaceholderLabels &
    Pick<UiLabels, 'dateInvalid' | 'dateInvalidFormat'>;

/**
 * The placeholder of a date field in `format`: the `datePlaceholder` label for the default
 * format, so an override of it keeps working, and otherwise the three part labels in the
 * format's order with its separator (`MM/DD/YYYY`, German `MM/TT/JJJJ`).
 */
export function datePlaceholderFor<L extends DatePlaceholderLabels>(
    format: DateFormatPattern,
    labels: L,
): string {
    if (format === DEFAULT_DATE_FORMAT) {
        return labels.datePlaceholder;
    }

    const { order, separator } = formatParts(format);
    const word: Record<Part, string> = {
        D: labels.datePlaceholderDay,
        M: labels.datePlaceholderMonth,
        Y: labels.datePlaceholderYear,
    };

    return order.map((part) => word[part]).join(separator);
}

/**
 * The placeholder of a date and time field in `format`: the `dateTimePlaceholder` label for the
 * default format, otherwise the date placeholder and the `datePlaceholderTime` label after a space.
 */
export function dateTimePlaceholderFor<L extends DateTimePlaceholderLabels>(
    format: DateFormatPattern,
    labels: L,
): string {
    return format === DEFAULT_DATE_FORMAT
        ? labels.dateTimePlaceholder
        : `${datePlaceholderFor(format, labels)} ${labels.datePlaceholderTime}`;
}

/**
 * The error a date field shows for text it cannot read in `format`: the `dateInvalid` label for
 * the default format, otherwise `dateInvalidFormat` with `{format}` the built placeholder.
 */
export function dateInvalidFor<L extends DateInvalidLabels>(
    format: DateFormatPattern,
    labels: L,
): string {
    return format === DEFAULT_DATE_FORMAT
        ? labels.dateInvalid
        : formatLabel(labels.dateInvalidFormat, { format: datePlaceholderFor(format, labels) });
}

/** The labels a date field's out-of-limits refusal is built from: what `dateLimitText` reads. */
export type DateLimitLabels = Pick<UiLabels, 'dateBeforeMin' | 'dateAfterMax'>;

/** Which bound a date broke. */
export type DateLimit = 'min' | 'max';

const PLAIN_ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Which bound `iso` breaks: `'min'` when it lies before `min`, `'max'` when it lies after `max`,
 * `undefined` when it lies within the bounds (an empty or missing bound is open). Whatever the
 * form of the bound; whether it can be named is `dateLimitText`'s question.
 */
export function dateLimitBroken(
    iso: string,
    min: string | undefined,
    max: string | undefined,
): DateLimit | undefined {
    if (min && iso < min) {
        return 'min';
    }
    if (max && iso > max) {
        return 'max';
    }
    return undefined;
}

/**
 * The error a date field shows for a date that broke `limit`: the `dateBeforeMin` or
 * `dateAfterMax` label with `{date}` the bound, written in `format`. `undefined` when that bound
 * is empty or not a plain `YYYY-MM-DD` date, so a caller falls back to the invalid-date words.
 */
export function dateLimitText(
    limit: DateLimit,
    min: string | undefined,
    max: string | undefined,
    format: DateFormatPattern,
    labels: DateLimitLabels,
): string | undefined {
    const bound = limit === 'min' ? min : max;
    if (!bound || !PLAIN_ISO_DATE.test(bound)) {
        return undefined;
    }
    const date = formatIsoDate(bound, format);
    if (date === '') {
        return undefined;
    }
    return formatLabel(limit === 'min' ? labels.dateBeforeMin : labels.dateAfterMax, { date });
}

/** The words for the limit `iso` breaks, or `undefined` when it breaks none or none that can be named. */
export function dateLimitFor(
    iso: string,
    min: string | undefined,
    max: string | undefined,
    format: DateFormatPattern,
    labels: DateLimitLabels,
): string | undefined {
    const limit = dateLimitBroken(iso, min, max);
    return limit === undefined ? undefined : dateLimitText(limit, min, max, format, labels);
}

// A trailing time: H:MM / HH:MM, or four digits (HHMM).
const TRAILING_TIME = /^(.+?)\s+(?:(\d{1,2}):(\d{2})|(\d{2})(\d{2}))$/;
// A typed ISO date and time: a T or a space between them, seconds and fractions allowed and dropped.
const TYPED_ISO_DATE_TIME = /^(\d{4}-\d{1,2}-\d{1,2})[T ](\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;
// A default time the field can use as it is: 'HH:MM' on a 24-hour clock.
const WALL_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/**
 * Reads a typed date with an optional time after a space (H:MM, HH:MM or HHMM), the date in
 * `options.format` (day first by default). A typed ISO date and time (`2026-03-05T14:30`, a space
 * in place of the T, seconds dropped) is read too unless `options.iso` is `false`. A date alone
 * takes `options.defaultTime` ('HH:MM'; anything else is ignored), 09:00 when not given, as
 * picking a day does. Blank text is `empty`; an unreadable date or a time past 23:59 is `invalid`.
 */
export function parseDateTimeInput(
    text: string,
    today: Date = new Date(),
    options: { format?: DateFormatPattern; defaultTime?: string; iso?: boolean } = {},
): DateTimeParse {
    const value = text.trim();
    const format = options.format ?? DEFAULT_DATE_FORMAT;
    const readIso = options.iso ?? true;
    const bare =
        options.defaultTime !== undefined && WALL_TIME.test(options.defaultTime)
            ? options.defaultTime
            : DEFAULT_TIME;

    if (value === '') {
        return { kind: 'empty' };
    }

    const read = (part: string) => parseDateInput(part, today, format, readIso);

    // The whole text first: a space-separated date ("5 11 2026") must not read as date + time.
    const whole = read(value);

    if (whole.kind === 'date') {
        return { kind: 'datetime', date: whole.iso, time: bare };
    }

    const iso = readIso ? TYPED_ISO_DATE_TIME.exec(value) : null;
    const match = iso ?? TRAILING_TIME.exec(value);

    if (!match) {
        return { kind: 'invalid' };
    }

    const hours = Number(iso ? iso[2] : (match[2] ?? match[4]));
    const minutes = Number(iso ? iso[3] : (match[3] ?? match[5]));
    const date = read(match[1]!);

    if (date.kind !== 'date' || hours > 23 || minutes > 59) {
        return { kind: 'invalid' };
    }

    return { kind: 'datetime', date: date.iso, time: `${pad(hours)}:${pad(minutes)}` };
}

// An en dash with or without spaces, or a hyphen WITH spaces: a bare hyphen is a date separator.
const RANGE_SEPARATOR = /\s*–\s*|\s+-\s+/;

/** The built-in words of an open range, read whatever the labels say. */
const BUILT_IN_FROM = ['ab {date}', 'from {date}'];
const BUILT_IN_UNTIL = ['bis {date}', 'until {date}'];

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A template's words as a pattern: each run of white space in them matches any run. */
const wordsPattern = (words: string) => escapeRegExp(words).replace(/\s+/g, '\\s+');

/**
 * The text between a template's words, when `value` is those words around something: the
 * template split at `{date}`, case and surrounding space ignored. Between the words and the date
 * the template's own spacing is kept: white space where it writes some, and none needed where it
 * writes none (`'{date}から'`, `'≥{date}'`), so the field reads back the text it shows. `null`
 * when it does not fit, and for a template without `{date}` or with no words at all.
 */
function between(value: string, template: string): string | null {
    const at = template.indexOf('{date}');
    if (at === -1) {
        return null;
    }
    const rawBefore = template.slice(0, at);
    const rawAfter = template.slice(at + '{date}'.length);
    const before = rawBefore.trim();
    const after = rawAfter.trim();
    if (before === '' && after === '') {
        return null;
    }
    const gapBefore = /\s$/.test(rawBefore) ? '\\s+' : '\\s*';
    const gapAfter = /^\s/.test(rawAfter) ? '\\s+' : '\\s*';
    const pattern = new RegExp(
        `^${before === '' ? '' : `${wordsPattern(before)}${gapBefore}`}(.+?)${
            after === '' ? '' : `${gapAfter}${wordsPattern(after)}`
        }$`,
        'i',
    );

    return pattern.exec(value)?.[1] ?? null;
}

/**
 * Reads a typed range: two dates around an en dash or a hyphen with spaces round it, a start
 * alone in the words of `options.labels.dateRangeFrom` (`'from {date}'`: the words before and
 * after `{date}`) or after `ab` or `from`, an end alone in the words of `dateRangeTo` or after
 * `bis` or `until`, or one date as both ends. Each date is read in `options.format` (day first by
 * default), ISO included unless `options.iso` is `false`. Two ends in the wrong order are
 * swapped. Blank text is `empty`; anything else it cannot read is `invalid`.
 */
export function parseRangeInput(
    text: string,
    today: Date = new Date(),
    options: {
        format?: DateFormatPattern;
        labels?: Pick<UiLabels, 'dateRangeFrom' | 'dateRangeTo'>;
        iso?: boolean;
    } = {},
): RangeParse {
    const value = text.trim();

    if (value === '') {
        return { kind: 'empty' };
    }

    const read = (part: string) => parseDateInput(part, today, options.format, options.iso ?? true);
    const sides: ['from' | 'to', string[]][] = [
        ['from', [...BUILT_IN_FROM, ...(options.labels ? [options.labels.dateRangeFrom] : [])]],
        ['to', [...BUILT_IN_UNTIL, ...(options.labels ? [options.labels.dateRangeTo] : [])]],
    ];
    let worded = false;

    for (const [side, templates] of sides) {
        for (const template of templates) {
            const inner = between(value, template);
            if (inner === null) {
                continue;
            }
            worded = true;
            const date = read(inner);
            if (date.kind === 'date') {
                return side === 'from'
                    ? { kind: 'range', from: date.iso, to: '' }
                    : { kind: 'range', from: '', to: date.iso };
            }
        }
    }

    const parts = value.split(RANGE_SEPARATOR);

    if (parts.length > 2) {
        return { kind: 'invalid' };
    }

    const first = read(parts[0]!);
    const second = parts.length === 2 ? read(parts[1]!) : first;

    if (first.kind !== 'date' || second.kind !== 'date') {
        return { kind: 'invalid' };
    }

    // Words that fit around text that is no date are no reason to read it as a plain range.
    if (worded && parts.length === 1) {
        return { kind: 'invalid' };
    }

    return first.iso <= second.iso
        ? { kind: 'range', from: first.iso, to: second.iso }
        : { kind: 'range', from: second.iso, to: first.iso };
}

/**
 * 'DD.MM.YYYY – DD.MM.YYYY' (each end in `format`, day first by default), or the from / to label
 * when only one side is set.
 */
export function formatRange(
    from: string,
    to: string,
    labels: Pick<UiLabels, 'dateRangeFrom' | 'dateRangeTo'>,
    format: DateFormatPattern = DEFAULT_DATE_FORMAT,
): string {
    if (from !== '' && to !== '') {
        return `${formatIsoDate(from, format)} – ${formatIsoDate(to, format)}`;
    }

    if (from !== '') {
        return formatLabel(labels.dateRangeFrom, { date: formatIsoDate(from, format) });
    }

    if (to !== '') {
        return formatLabel(labels.dateRangeTo, { date: formatIsoDate(to, format) });
    }

    return '';
}

/** Whether `iso` lies inside the inclusive bounds; an empty or missing bound is open. */
export function isWithin(iso: string, min?: string, max?: string): boolean {
    return (!min || iso >= min) && (!max || iso <= max);
}

/**
 * The first and last day of a preset range around `today`, as 'YYYY-MM-DD'. A week starts on
 * `weekStart` (0 is Sunday; Monday when not given), and `last30Days` ends today and counts it as
 * one of its thirty days.
 */
export function rangePreset(
    key: RangePresetKey,
    today: Date,
    weekStart: Weekday = 1,
): { from: string; to: string } {
    const year = today.getFullYear();
    const month = today.getMonth() + 1;
    const day = today.getDate();
    const todayIso = toIso(year, month, day);

    switch (key) {
        case 'today':
            return { from: todayIso, to: todayIso };
        case 'thisWeek': {
            // getUTCDay() is 0 for Sunday, as `weekStart` is.
            const sinceStart =
                (new Date(Date.UTC(year, month - 1, day)).getUTCDay() - weekStart + 7) % 7;

            return {
                from: addDays(year, month, day, -sinceStart),
                to: addDays(year, month, day, 6 - sinceStart),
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
