/*
 * Cron expressions for the cron field: the classic five fields, read, checked, described in
 * plain words from the label contract and run forward in a time zone. No library: the parser is a
 * small one, and the runs are computed field by field (a month the schedule does not hold is
 * skipped whole, a day is matched once, and only the hours and minutes of a matching day are
 * turned into instants), with `Intl.DateTimeFormat` for the zone.
 *
 * What is read, per field: `*`, a value, a list `a,b`, a range `a-b`, and the steps `*\/n`,
 * `a-b/n` and `a/n` (from `a` to the field's end). Month and weekday take three-letter English
 * names in any case (`JAN`-`DEC`, `SUN`-`SAT`), and the day of the week takes both 0 and 7 for
 * Sunday. The shorthands `@yearly` (`@annually`), `@monthly`, `@weekly`, `@daily` (`@midnight`)
 * and `@hourly` are read as their five fields. What is refused, each with a reason of its own:
 * seconds (six fields), a year (seven), `L`, `W`, `#` and `?`, and `@reboot`. Some servers take a
 * `?` in the two day fields for "any"; `allowAny` reads it there as the star it stands for.
 */
import type { UiLabels } from '../labels';
import { CRON_FIELD_LABELS } from '../labels/cron-field';
import { formatLabel } from '../labels/format';
import { instantToWall, isTimeZone, wallToInstant } from './zonedTime';

/** Why an expression or a field was refused. Stable: a consumer may key its own wording on it. */
export type CronErrorReason =
    | 'empty'
    | 'field-count'
    | 'invalid-value'
    | 'out-of-range'
    | 'bad-step'
    | 'bad-range'
    | 'unknown-name'
    | 'unknown-macro'
    | 'unsupported-seconds'
    | 'unsupported-year'
    | 'unsupported-last'
    | 'unsupported-weekday'
    | 'unsupported-nth'
    | 'unsupported-any'
    | 'unsupported-reboot'
    | 'never-runs';

/**
 * A refusal. `field` is the index of the field as typed (0 is the minute of a five-field
 * expression, 0 the seconds of a six-field one, 6 the year of a seven-field one), `null` for the
 * expression as a whole. `position` is the offset of `token`, the part refused, in the text that
 * was read; for a wrong field count `token` is the count.
 */
export interface CronError {
    field: number | null;
    position: number;
    reason: CronErrorReason;
    token: string;
}

/** The values a field takes, inclusive. The day of the week runs to 7, which is Sunday again. */
export interface CronFieldRange {
    min: number;
    max: number;
}

/** Minute, hour, day of the month, month and day of the week, in that order. */
export const CRON_FIELD_RANGES: readonly CronFieldRange[] = Object.freeze([
    { min: 0, max: 59 },
    { min: 0, max: 23 },
    { min: 1, max: 31 },
    { min: 1, max: 12 },
    { min: 0, max: 7 },
]);

/** How many years `nextCronRuns` looks ahead before it gives up on finding a run. */
export const CRON_SEARCH_YEARS = 8;

/** The most runs a cron field's preview lists, whatever `previewCount` asks for. */
export const CRON_PREVIEW_MAX = 20;

/** The most runs `nextCronRuns` returns in one call. */
const RUNS_LIMIT = 1000;

/**
 * A schedule as sets: each field's values in ascending order, the day of the week from 0 (Sunday)
 * to 6. `dayRestricted` and `weekdayRestricted` say whether the day fields were written as
 * something other than a star (`*`, `*\/n`, or the `?` that `allowAny` reads as one): when both are,
 * a day runs on either, as classic cron's manual says. `fields` is the normalised text of the five
 * fields, a `?` as written.
 */
export interface CronSchedule {
    minutes: readonly number[];
    hours: readonly number[];
    days: readonly number[];
    months: readonly number[];
    weekdays: readonly number[];
    dayRestricted: boolean;
    weekdayRestricted: boolean;
    fields: readonly [string, string, string, string, string];
}

/** How an expression is read, beyond the classic five fields. */
export interface CronParseOptions {
    /**
     * Reads a `?` that stands alone in the day of the month or the day of the week as `*`. Off by
     * default, and `?` is refused then. In the other fields, in a list and with a step it is refused
     * either way.
     */
    allowAny?: boolean;
}

/** What `parseCron` returns: the schedule and the normalised expression, or the refusal. */
export type CronParse =
    { ok: true; schedule: CronSchedule; normalized: string } | { ok: false; error: CronError };

const MACROS: Record<string, string> = {
    '@yearly': '0 0 1 1 *',
    '@annually': '0 0 1 1 *',
    '@monthly': '0 0 1 * *',
    '@weekly': '0 0 * * 0',
    '@daily': '0 0 * * *',
    '@midnight': '0 0 * * *',
    '@hourly': '0 * * * *',
};

const MONTH_NAMES = [
    'JAN',
    'FEB',
    'MAR',
    'APR',
    'MAY',
    'JUN',
    'JUL',
    'AUG',
    'SEP',
    'OCT',
    'NOV',
    'DEC',
];
const WEEKDAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** A field's values, or the refusal of one of its parts. */
type FieldReading = { values: number[] } | { error: Omit<CronError, 'field'> };

function refusal(reason: CronErrorReason, token: string, position: number): FieldReading {
    return { error: { reason, token, position } };
}

/** One element of a range: a number or a name, or why it is neither. */
function readElement(
    index: number,
    text: string,
    position: number,
): { value: number } | { error: Omit<CronError, 'field'> } {
    const range = CRON_FIELD_RANGES[index]!;
    if (/^\d+$/.test(text)) {
        const value = Number(text);
        if (value < range.min || value > range.max) {
            return { error: { reason: 'out-of-range', token: text, position } };
        }
        return { value };
    }
    const upper = text.toUpperCase();
    if (index === 3 && MONTH_NAMES.includes(upper))
        return { value: MONTH_NAMES.indexOf(upper) + 1 };
    if (index === 4 && WEEKDAY_NAMES.includes(upper))
        return { value: WEEKDAY_NAMES.indexOf(upper) };
    const unsupported = special(index, text);
    if (unsupported) return { error: { reason: unsupported, token: text, position } };
    if (/^[a-z]+$/i.test(text)) return { error: { reason: 'unknown-name', token: text, position } };
    return { error: { reason: 'invalid-value', token: text, position } };
}

/** The extensions other cron dialects write, which this one refuses by name. */
function special(index: number, text: string): CronErrorReason | null {
    if (text.includes('#')) return 'unsupported-nth';
    if (text.includes('?')) return 'unsupported-any';
    if (index === 2 && /^\d+W$/i.test(text)) return 'unsupported-weekday';
    if ((index === 2 || index === 4) && /L/i.test(text)) return 'unsupported-last';
    if (index === 2 && /W/i.test(text)) return 'unsupported-weekday';
    return null;
}

/** Whether a field is the `?` that `allowAny` reads as a star: alone, in one of the day fields. */
function isAny(index: number, text: string, allowAny: boolean | undefined): boolean {
    return allowAny === true && text === '?' && (index === 2 || index === 4);
}

/** Reads one field's text, `position` being where it starts in the expression. */
function readField(
    index: number,
    text: string,
    position: number,
    allowAny?: boolean,
): FieldReading {
    if (isAny(index, text, allowAny)) return readField(index, '*', position);
    const range = CRON_FIELD_RANGES[index]!;
    // A star is the whole range; for the day of the week that is 0 to 6, 7 being Sunday again.
    const top = index === 4 ? 6 : range.max;
    const values = new Set<number>();
    let offset = 0;
    for (const item of text.split(',')) {
        const at = position + offset;
        offset += item.length + 1;
        if (item === '') return refusal('invalid-value', text, position);
        const special_ = special(index, item);
        if (special_ && !/^[a-z]{3}$/i.test(item)) {
            const parts = item.split(/[-/,]/);
            const part = parts.find((p) => special(index, p)) ?? item;
            return refusal(special_, part, at + Math.max(0, item.indexOf(part)));
        }
        const slash = item.split('/');
        if (slash.length > 2) return refusal('invalid-value', item, at);
        const [base = '', stepText] = slash;
        let step = 1;
        if (stepText !== undefined) {
            const stepAt = at + base.length + 1;
            if (!/^\d+$/.test(stepText)) return refusal('bad-step', stepText, stepAt);
            step = Number(stepText);
            if (step < 1 || step > range.max) return refusal('bad-step', stepText, stepAt);
        }
        let from: number;
        let to: number;
        if (base === '*') {
            from = range.min;
            to = top;
        } else {
            const dash = base.split('-');
            if (dash.length > 2) return refusal('invalid-value', item, at);
            const [first = '', second] = dash;
            const start = readElement(index, first, at);
            if ('error' in start) return start;
            from = start.value;
            if (second !== undefined) {
                const end = readElement(index, second, at + first.length + 1);
                if ('error' in end) return end;
                to = end.value;
                if (from > to) return refusal('bad-range', base, at);
            } else {
                to = stepText !== undefined ? top : from;
            }
        }
        for (let value = from; value <= to; value += step) {
            values.add(index === 4 && value === 7 ? 0 : value);
        }
    }
    return { values: [...values].sort((a, b) => a - b) };
}

/**
 * Checks one field on its own, as the builder's custom rows do: `null` when it reads, else the
 * refusal, with `position` inside `text`. An empty field is refused as `empty`. `allowAny` takes a
 * `?` in the day fields, as `parseCron` does.
 */
export function checkCronField(
    index: number,
    text: string,
    options: CronParseOptions = {},
): CronError | null {
    if (text.trim() === '') return { field: index, position: 0, reason: 'empty', token: '' };
    if (/\s/.test(text.trim())) {
        return { field: index, position: 0, reason: 'invalid-value', token: text };
    }
    const reading = readField(index, text.trim(), 0, options.allowAny);
    return 'error' in reading ? { field: index, ...reading.error } : null;
}

/** Days in a month, February 29 in a leap year. */
function daysIn(year: number, month: number): number {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The longest a month gets: February counts 29, because a leap year has it. */
const LONGEST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Reads a cron expression: five fields, or one of the shorthands. Surrounding and repeated space
 * is ignored; the normalised form is the five fields with single spaces and names in capitals,
 * or the shorthand's five fields. A schedule whose day of the month no month it names has (31
 * February) is refused as `never-runs`, unless the day of the week is restricted too, which can
 * run it on its own. With `allowAny` a `?` alone in a day field reads as `*` and restricts nothing;
 * `fields` and the normalised form keep it as written.
 */
export function parseCron(text: string, options: CronParseOptions = {}): CronParse {
    const tokens = [...text.matchAll(/\S+/g)].map((match) => ({
        text: match[0],
        position: match.index,
    }));
    if (tokens.length === 0) {
        return { ok: false, error: { field: null, position: 0, reason: 'empty', token: '' } };
    }
    const first = tokens[0]!;
    if (first.text.startsWith('@')) {
        const macro = first.text.toLowerCase();
        if (tokens.length > 1) {
            const error: CronError = {
                field: null,
                position: tokens[1]!.position,
                reason: 'field-count',
                token: String(tokens.length),
            };
            return { ok: false, error };
        }
        if (macro === '@reboot') {
            return {
                ok: false,
                error: {
                    field: null,
                    position: first.position,
                    reason: 'unsupported-reboot',
                    token: first.text,
                },
            };
        }
        const expanded = MACROS[macro];
        if (expanded === undefined) {
            return {
                ok: false,
                error: {
                    field: null,
                    position: first.position,
                    reason: 'unknown-macro',
                    token: first.text,
                },
            };
        }
        return parseCron(expanded);
    }
    if (tokens.length === 6) {
        return {
            ok: false,
            error: {
                field: 0,
                position: first.position,
                reason: 'unsupported-seconds',
                token: first.text,
            },
        };
    }
    if (tokens.length === 7) {
        const year = tokens[6]!;
        return {
            ok: false,
            error: {
                field: 6,
                position: year.position,
                reason: 'unsupported-year',
                token: year.text,
            },
        };
    }
    if (tokens.length !== 5) {
        return {
            ok: false,
            error: {
                field: null,
                position: tokens.length > 5 ? tokens[5]!.position : text.length,
                reason: 'field-count',
                token: String(tokens.length),
            },
        };
    }
    const sets: number[][] = [];
    for (const [index, token] of tokens.entries()) {
        const reading = readField(index, token.text, token.position, options.allowAny);
        if ('error' in reading) return { ok: false, error: { field: index, ...reading.error } };
        sets.push(reading.values);
    }
    const fields = tokens.map((token, index) =>
        index >= 3 ? token.text.toUpperCase() : token.text,
    ) as unknown as CronSchedule['fields'];
    const schedule: CronSchedule = {
        minutes: sets[0]!,
        hours: sets[1]!,
        days: sets[2]!,
        months: sets[3]!,
        weekdays: sets[4]!,
        dayRestricted: !/^[*?]/.test(tokens[2]!.text),
        weekdayRestricted: !/^[*?]/.test(tokens[4]!.text),
        fields,
    };
    const both = schedule.dayRestricted && schedule.weekdayRestricted;
    const possible = schedule.months.some((month) =>
        schedule.days.some((day) => day <= LONGEST[month - 1]!),
    );
    if (!both && !possible) {
        const day = tokens[2]!;
        return {
            ok: false,
            error: { field: 2, position: day.position, reason: 'never-runs', token: day.text },
        };
    }
    return { ok: true, schedule, normalized: fields.join(' ') };
}

/** Whether a schedule runs on a date: its month, and its day by the "or" rule of the manual. */
function runsOn(schedule: CronSchedule, year: number, month: number, day: number): boolean {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const onDay = schedule.days.includes(day);
    const onWeekday = schedule.weekdays.includes(weekday);
    return schedule.dayRestricted && schedule.weekdayRestricted
        ? onDay || onWeekday
        : onDay && onWeekday;
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * The next runs of a schedule after `from` (now when not given), at most `count` of them (5 when
 * not given), as instants. `timeZone` is the zone whose wall clock the schedule reads, the
 * environment's own when not given or not one `Intl` knows. A wall time the clocks skip in spring
 * does not run that day; one they repeat in autumn runs once, the first time. The search looks
 * `CRON_SEARCH_YEARS` ahead and returns what it found by then, so a schedule that cannot run in
 * that time returns an empty list.
 */
export function nextCronRuns(
    schedule: CronSchedule,
    options: { from?: Date; count?: number; timeZone?: string } = {},
): Date[] {
    const fromMs = (options.from ?? new Date()).getTime();
    const count = Math.min(RUNS_LIMIT, Math.floor(options.count ?? 5));
    if (Number.isNaN(fromMs) || !(count > 0)) return [];
    const zone = options.timeZone && isTimeZone(options.timeZone) ? options.timeZone : undefined;
    const start = instantToWall(new Date(fromMs).toISOString(), zone);
    if (!start) return [];
    const [startYear = 0, startMonth = 1, startDay = 1] = start.date.split('-').map(Number);
    const [startHour = 0, startMinute = 0] = start.time.split(':').map(Number);
    const startMinutes = startHour * 60 + startMinute;
    const lastYear = startYear + CRON_SEARCH_YEARS;
    const months = new Set(schedule.months);
    const runs: Date[] = [];
    let year = startYear;
    let month = startMonth;
    let day = startDay;
    let firstDay = true;
    const nextMonth = () => {
        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
        day = 1;
        firstDay = false;
    };
    while (year <= lastYear && runs.length < count) {
        if (!months.has(month) || day > daysIn(year, month)) {
            nextMonth();
            continue;
        }
        if (runsOn(schedule, year, month, day)) {
            const date = `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
            for (const hour of schedule.hours) {
                for (const minute of schedule.minutes) {
                    // A wall time before the start's is never after it: a time the clocks repeat
                    // maps to its first instant, which is earlier still.
                    if (firstDay && hour * 60 + minute < startMinutes) continue;
                    const wall = { date, time: `${pad(hour)}:${pad(minute)}` };
                    const instant = wallToInstant(wall, zone);
                    const back = instantToWall(instant, zone);
                    // Not shown by the clock that day: the clocks skip it.
                    if (!back || back.date !== wall.date || back.time !== wall.time) continue;
                    const ms = Date.parse(instant);
                    if (ms <= fromMs) continue;
                    runs.push(new Date(ms));
                    if (runs.length >= count) return runs;
                }
            }
        }
        day += 1;
        firstDay = false;
    }
    return runs;
}

// --- Words. ---

/** `Intl` objects for a locale, falling back to the environment's for a tag `Intl` refuses. */
function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
    try {
        return new Intl.DateTimeFormat(locale, options);
    } catch {
        return new Intl.DateTimeFormat(undefined, options);
    }
}

function listFormat(locale: string | undefined): Intl.ListFormat {
    try {
        return new Intl.ListFormat(locale, { type: 'conjunction' });
    } catch {
        return new Intl.ListFormat(undefined, { type: 'conjunction' });
    }
}

/** The locale to word things in: the one given, else the document's language, else none. */
function wordingLocale(locale: string | undefined): string | undefined {
    if (locale) return locale;
    return (typeof document !== 'undefined' && document.documentElement.lang) || undefined;
}

/**
 * A run as the preview lists it: the short weekday, the day and the month, and the time, in
 * `timeZone` (the environment's when not given) and `locale` (the document's language when not
 * given), through `Intl`. A locale or a zone `Intl` refuses falls back to the environment's.
 *
 * `from` is the moment the runs were counted from. A run whose year, read in `timeZone`, differs
 * from the year of `from` read there names its year too, placed where `Intl` places it for the
 * locale (`Sa., 27.03.2027, 02:30`, `Mon 27/03/2028, 02:30`); a run in the same year reads exactly
 * as it would without `from`. Without `from` the year is never named.
 */
export function formatCronRun(
    date: Date,
    options: { locale?: string; timeZone?: string; from?: Date } = {},
): string {
    const zone = options.timeZone && isTimeZone(options.timeZone) ? options.timeZone : undefined;
    const locale = wordingLocale(options.locale);
    let withYear = false;
    if (options.from) {
        const year = dateFormat(locale, { year: 'numeric', timeZone: zone });
        const yearOf = (moment: Date) =>
            year.formatToParts(moment).find((part) => part.type === 'year')?.value;
        withYear = yearOf(date) !== yearOf(options.from);
    }
    return dateFormat(locale, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        ...(withYear ? { year: 'numeric' as const } : {}),
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: zone,
    }).format(date);
}

/** Runs of three or more consecutive values become a range, in the order given. */
function runsOf(values: readonly number[], next: (value: number) => number): number[][] {
    const groups: number[][] = [];
    for (const value of values) {
        const last = groups.at(-1);
        if (last && next(last.at(-1)!) === value) last.push(value);
        else groups.push([value]);
    }
    return groups;
}

/**
 * The labels a field's name is read from: what `cronFieldName` reads. A wider object, the whole
 * label table or the cron field family's constant among them, fits as it is.
 */
export type CronFieldNameLabels = Pick<
    UiLabels,
    | 'cronFieldMinute'
    | 'cronFieldHour'
    | 'cronFieldDayOfMonth'
    | 'cronFieldMonth'
    | 'cronFieldDayOfWeek'
>;

/** The labels a schedule is described in: what `describeCron` reads. */
export type CronDescribeLabels = Pick<
    UiLabels,
    | 'cronEveryMinute'
    | 'cronEveryMinutes'
    | 'cronHourlyAt'
    | 'cronAt'
    | 'cronEveryDay'
    | 'cronMonthDays'
    | 'cronDayOfMonth'
    | 'cronDaysOr'
    | 'cronDayRange'
    | 'cronSentenceAt'
    | 'cronSentenceEvery'
    | 'cronInMonths'
    | 'cronFieldByField'
    | 'cronAny'
>;

/**
 * The labels a refusal is described in, with the field names it names: what `describeCronError`
 * reads.
 */
export type CronErrorLabels = CronFieldNameLabels &
    Pick<
        UiLabels,
        | 'cronErrorEmpty'
        | 'cronErrorFieldCount'
        | 'cronErrorInvalid'
        | 'cronErrorOutOfRange'
        | 'cronErrorBadStep'
        | 'cronErrorBadRange'
        | 'cronErrorUnknownName'
        | 'cronErrorUnknownMacro'
        | 'cronErrorSeconds'
        | 'cronErrorYear'
        | 'cronErrorLast'
        | 'cronErrorWeekday'
        | 'cronErrorNth'
        | 'cronErrorAny'
        | 'cronErrorReboot'
        | 'cronErrorNeverRuns'
    >;

function namesList(
    values: readonly number[],
    name: (value: number) => string,
    next: (value: number) => number,
    labels: CronDescribeLabels,
    locale: string | undefined,
): string {
    const parts = runsOf(values, next).flatMap((group) =>
        group.length >= 3
            ? [formatLabel(labels.cronDayRange, { from: name(group[0]!), to: name(group.at(-1)!) })]
            : group.map(name),
    );
    return listFormat(locale).format(parts);
}

const isFull = (values: readonly number[], min: number, max: number) =>
    values.length === max - min + 1;

function capitalise(text: string, locale: string | undefined): string {
    const first = text.charAt(0);
    try {
        return first.toLocaleUpperCase(locale) + text.slice(1);
    } catch {
        return first.toUpperCase() + text.slice(1);
    }
}

/**
 * The schedule in plain words, built only from the label contract's wording (`labels`, the
 * English defaults when not given) and `Intl`'s names and times in `locale` (the document's
 * language when not given). It knows every minute, every n minutes, every hour at a minute, and
 * one or a few times of day on every day, on days of the week, on days of the month, or on
 * either, with the months added when they are restricted. Anything else is read field by field.
 */
export function describeCron<L extends CronDescribeLabels>(
    schedule: CronSchedule,
    options: { locale?: string; labels?: L } = {},
): string {
    const labels: CronDescribeLabels = options.labels ?? CRON_FIELD_LABELS;
    const locale = wordingLocale(options.locale);
    const sentence = describeParts(schedule, labels, locale);
    return capitalise(sentence ?? fieldByField(schedule, labels), locale);
}

function fieldByField(schedule: CronSchedule, labels: CronDescribeLabels): string {
    const [minute, hour, day, month, weekday] = schedule.fields;
    const shown = (text: string) => (text === '*' || text === '?' ? labels.cronAny : text);
    return formatLabel(labels.cronFieldByField, {
        minute: shown(minute),
        hour: shown(hour),
        day: shown(day),
        month: shown(month),
        weekday: shown(weekday),
    });
}

function describeParts(
    schedule: CronSchedule,
    labels: CronDescribeLabels,
    locale: string | undefined,
): string | null {
    const { minutes, hours, days, months, weekdays } = schedule;
    const everyHour = isFull(hours, 0, 23);
    const timeFormat = dateFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: 'UTC',
    });
    const at = (hour: number, minute: number) =>
        timeFormat.format(new Date(Date.UTC(2001, 0, 1, hour, minute)));

    // The time of day: a frequency, or "at" one or a few times.
    let time: { kind: 'every' | 'at'; text: string };
    if (everyHour && isFull(minutes, 0, 59)) {
        time = { kind: 'every', text: labels.cronEveryMinute };
    } else if (everyHour && minutes.length === 1) {
        time = {
            kind: 'every',
            text: formatLabel(labels.cronHourlyAt, { minute: pad(minutes[0]!) }),
        };
    } else if (everyHour && minutes.length > 1 && minutes[0] === 0) {
        const step = minutes[1]!;
        const stepped = minutes.every((value, index) => value === index * step);
        // Only a step that divides the hour is a frequency: `*\/7` runs at :56 and again at :00.
        if (!stepped || minutes.length * step !== 60) return null;
        time = { kind: 'every', text: formatLabel(labels.cronEveryMinutes, { count: step }) };
    } else if (!everyHour && minutes.length === 1 && hours.length <= 6) {
        const times = hours.map((hour) => at(hour, minutes[0]!));
        time = {
            kind: 'at',
            text: formatLabel(labels.cronAt, { time: listFormat(locale).format(times) }),
        };
    } else {
        return null;
    }

    // The days: every day, days of the week, days of the month, or either.
    const weekdayName = dateFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    const nameOfWeekday = (value: number) =>
        weekdayName.format(new Date(Date.UTC(2001, 0, 7 + value)));
    // Monday first, so that Saturday and Sunday read as the two days they are.
    const mondayFirst = [...weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const weekdayText = () =>
        namesList(mondayFirst, nameOfWeekday, (value) => (value + 1) % 7, labels, locale);
    const monthDayText = () =>
        formatLabel(labels.cronMonthDays, {
            days: listFormat(locale).format(
                days.map((value) => formatLabel(labels.cronDayOfMonth, { day: value })),
            ),
        });
    const allDays = isFull(days, 1, 31);
    const allWeekdays = isFull(weekdays, 0, 6);
    let dayText: string | null;
    if (allDays && allWeekdays) {
        dayText = null;
    } else if (schedule.dayRestricted && schedule.weekdayRestricted) {
        dayText = formatLabel(labels.cronDaysOr, { days: monthDayText(), weekdays: weekdayText() });
    } else if (allDays) {
        dayText = weekdayText();
    } else if (allWeekdays) {
        dayText = monthDayText();
    } else {
        return null;
    }

    let text: string;
    if (time.kind === 'at') {
        text = formatLabel(labels.cronSentenceAt, {
            days: dayText ?? labels.cronEveryDay,
            time: time.text,
        });
    } else {
        text =
            dayText === null
                ? time.text
                : formatLabel(labels.cronSentenceEvery, { days: dayText, time: time.text });
    }
    if (!isFull(months, 1, 12)) {
        const monthName = dateFormat(locale, { month: 'long', timeZone: 'UTC' });
        const monthsText = namesList(
            months,
            (value) => monthName.format(new Date(Date.UTC(2001, value - 1, 1))),
            (value) => value + 1,
            labels,
            locale,
        );
        text = formatLabel(labels.cronInMonths, { schedule: text, months: monthsText });
    }
    return text;
}

/** The label contract's name of a field, by its index in a five-field expression. */
export function cronFieldName<L extends CronFieldNameLabels>(index: number, labels?: L): string {
    const read: CronFieldNameLabels = labels ?? CRON_FIELD_LABELS;
    return (
        [
            read.cronFieldMinute,
            read.cronFieldHour,
            read.cronFieldDayOfMonth,
            read.cronFieldMonth,
            read.cronFieldDayOfWeek,
        ][index] ?? ''
    );
}

/**
 * A refusal in plain words, from the label contract (`labels`, the English defaults when not
 * given): the field's name and the reason, with the token and the field's range where they say
 * something. `Hour: 25 is outside 0 to 23.`
 */
export function describeCronError<L extends CronErrorLabels>(
    error: CronError,
    options: { labels?: L } = {},
): string {
    const labels: CronErrorLabels = options.labels ?? CRON_FIELD_LABELS;
    const field =
        error.field !== null && error.field <= 4 ? cronFieldName(error.field, labels) : '';
    const range = error.field !== null ? CRON_FIELD_RANGES[error.field] : undefined;
    const values = {
        field,
        value: error.token,
        min: range?.min ?? '',
        max: range?.max ?? '',
        count: error.token,
    };
    const template: Record<CronErrorReason, string> = {
        empty: labels.cronErrorEmpty,
        'field-count': labels.cronErrorFieldCount,
        'invalid-value': labels.cronErrorInvalid,
        'out-of-range': labels.cronErrorOutOfRange,
        'bad-step': labels.cronErrorBadStep,
        'bad-range': labels.cronErrorBadRange,
        'unknown-name': labels.cronErrorUnknownName,
        'unknown-macro': labels.cronErrorUnknownMacro,
        'unsupported-seconds': labels.cronErrorSeconds,
        'unsupported-year': labels.cronErrorYear,
        'unsupported-last': labels.cronErrorLast,
        'unsupported-weekday': labels.cronErrorWeekday,
        'unsupported-nth': labels.cronErrorNth,
        'unsupported-any': labels.cronErrorAny,
        'unsupported-reboot': labels.cronErrorReboot,
        'never-runs': labels.cronErrorNeverRuns,
    };
    return formatLabel(template[error.reason], values);
}

// --- The builder's presets. ---

/** A schedule as the builder offers it: one of five presets, or the five fields as text. */
export type CronPreset =
    | { kind: 'minutely' }
    | { kind: 'hourly'; minute: number }
    | { kind: 'daily'; hour: number; minute: number }
    | { kind: 'weekly'; weekdays: readonly number[]; hour: number; minute: number }
    | { kind: 'monthly'; day: number; hour: number; minute: number }
    | { kind: 'custom'; fields?: readonly string[] };

/** The preset kinds in the order the builder offers them. */
export const CRON_PRESET_KINDS = Object.freeze([
    'minutely',
    'hourly',
    'daily',
    'weekly',
    'monthly',
    'custom',
] as const);

/**
 * The preset a schedule is, read from its sets: every minute; every hour at one minute; every day
 * at one time; on some days of the week at one time; or on one day of every month at one time.
 * Anything else, months restricted included, is `{ kind: 'custom' }`.
 */
export function cronPresetOf(schedule: CronSchedule): CronPreset {
    const { minutes, hours, days, months, weekdays } = schedule;
    if (!isFull(months, 1, 12)) return { kind: 'custom' };
    const allDays = isFull(days, 1, 31);
    const allWeekdays = isFull(weekdays, 0, 6);
    const everyHour = isFull(hours, 0, 23);
    if (allDays && allWeekdays && everyHour) {
        if (isFull(minutes, 0, 59)) return { kind: 'minutely' };
        if (minutes.length === 1) return { kind: 'hourly', minute: minutes[0]! };
        return { kind: 'custom' };
    }
    if (minutes.length !== 1 || hours.length !== 1) return { kind: 'custom' };
    const at = { hour: hours[0]!, minute: minutes[0]! };
    if (allDays && allWeekdays) return { kind: 'daily', ...at };
    if (allDays && !schedule.dayRestricted)
        return { kind: 'weekly', weekdays: [...weekdays], ...at };
    if (allWeekdays && !schedule.weekdayRestricted && days.length === 1) {
        return { kind: 'monthly', day: days[0]!, ...at };
    }
    return { kind: 'custom' };
}

/** A list of values as cron writes it, three or more in a row as a range: `1,3-5`. */
function listText(values: readonly number[]): string {
    const sorted = [...new Set(values)].sort((a, b) => a - b);
    return runsOf(sorted, (value) => value + 1)
        .flatMap((group) =>
            group.length >= 3 ? [`${group[0]}-${group.at(-1)}`] : group.map(String),
        )
        .join(',');
}

/**
 * A preset as an expression: `{ kind: 'weekly', weekdays: [1, 2, 3, 4, 5], hour: 7, minute: 30 }`
 * is `'30 7 * * 1-5'`. A custom preset joins its fields with single spaces (stars for missing
 * ones). The result is not checked: a weekly preset with no day writes an empty field.
 *
 * `like` is the fields of the expression the preset was read from: where it has a `?` in a day
 * field and the preset writes `*` there, the `?` stays.
 */
export function cronFromPreset(
    preset: CronPreset,
    options: { like?: readonly string[] } = {},
): string {
    const { like } = options;
    if (like === undefined) return presetText(preset);
    return presetText(preset)
        .split(' ')
        .map((field, index) =>
            field === '*' && isAny(index, like[index] ?? '', true) ? '?' : field,
        )
        .join(' ');
}

function presetText(preset: CronPreset): string {
    switch (preset.kind) {
        case 'minutely':
            return '* * * * *';
        case 'hourly':
            return `${preset.minute} * * * *`;
        case 'daily':
            return `${preset.minute} ${preset.hour} * * *`;
        case 'weekly':
            return `${preset.minute} ${preset.hour} * * ${listText(preset.weekdays)}`;
        case 'monthly':
            return `${preset.minute} ${preset.hour} ${preset.day} * *`;
        case 'custom':
            return [0, 1, 2, 3, 4].map((index) => preset.fields?.[index]?.trim() || '*').join(' ');
    }
}

/** What a cron field reports about its text: valid with the normalised form, or the refusal. */
export interface CronValidity {
    valid: boolean;
    error?: CronError;
    normalized?: string;
}

/** `parseCron` as the field reports it: `{ valid: true, normalized }` or `{ valid: false, error }`. */
export function cronValidity(text: string, options: CronParseOptions = {}): CronValidity {
    const parsed = parseCron(text, options);
    return parsed.ok
        ? { valid: true, normalized: parsed.normalized }
        : { valid: false, error: parsed.error };
}
