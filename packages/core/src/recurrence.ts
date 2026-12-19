/*
 * The repeat rule of the recurrence field: a subset of the iCalendar repeat rule (RFC 5545, the
 * value of the `RRULE` property), read, written and described in plain words from the label
 * contract. No library, as `cron.ts`: the subset is small, everything outside it is kept as given
 * and never rewritten, and the sentence has to be the label contract's in every catalogue anyway.
 * No occurrence is ever computed.
 *
 * What the field edits: every n days, weeks, months or years; chosen weekdays for a weekly rule; a
 * day of the month, the first to fourth or the last given weekday, or the last working day for a
 * monthly rule, each one that follows from the start; a yearly rule on the start's date; and
 * ending never, after a number of times, or on a last date. Anything else is `kept`.
 */
import type { Weekday } from './dateInput';
import type { UiLabels } from './labels';
import { formatLabel } from './labels/format';
import { RECURRENCE_FIELD_LABELS } from './labels/recurrence-field';
import { instantToWall, wallToInstant } from './zonedTime';

/** The largest interval the field edits: every 99 days, weeks, months or years. */
export const RECURRENCE_INTERVAL_MAX = 99;

/** The largest number of times the field edits. */
export const RECURRENCE_COUNT_MAX = 999;

/** How often a rule repeats. */
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

/** A weekday's place in its month: the first to the fourth, or the last (`-1`). */
export type RecurrencePosition = 1 | 2 | 3 | 4 | -1;

/** What a monthly rule falls on: a day of the month, or a weekday's (or a working day's) place. */
export type RecurrenceMonthly =
    | { kind: 'day'; day: number }
    | { kind: 'position'; position: RecurrencePosition; weekday: Weekday | 'workday' };

/** How a rule ends: never, after `count` times, or on a last `date` (`'YYYY-MM-DD'`). */
export type RecurrenceEnd =
    { kind: 'never' } | { kind: 'count'; count: number } | { kind: 'until'; date: string };

/**
 * A rule the field can edit. `weekdays` (weekly) and `monthly` are left out by a rule that leaves
 * its day to the start; `weekStart` is the rule's own `WKST`, written back as it was read. Weekdays
 * are numbered as `Date#getDay()` numbers them, Sunday 0.
 */
export interface RecurrenceRule {
    frequency: RecurrenceFrequency;
    interval: number;
    weekdays?: Weekday[];
    monthly?: RecurrenceMonthly;
    end: RecurrenceEnd;
    weekStart?: Weekday;
}

/**
 * What a rule's text reads as: no repeat (`''`), a rule the field can edit, or any other text,
 * `kept` as given and never rewritten.
 */
export type RecurrenceReading =
    { kind: 'none' } | { kind: 'rule'; rule: RecurrenceRule } | { kind: 'kept'; text: string };

/** The start's options the functions below share. */
export interface RecurrenceStartOptions {
    /**
     * The event's start: `'YYYY-MM-DD'`, a wall date and time (`'2027-01-18T09:00'`), or an
     * instant with `Z` or an offset, read as its day in `timeZone`.
     */
    start?: string;
    /** The zone a start with a time is read in and `UNTIL` is written from; the runtime's when not given. */
    timeZone?: string;
}

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
const WORKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5];
const FREQUENCIES: Record<string, RecurrenceFrequency> = {
    DAILY: 'daily',
    WEEKLY: 'weekly',
    MONTHLY: 'monthly',
    YEARLY: 'yearly',
};
const KNOWN_PARTS = new Set([
    'FREQ',
    'INTERVAL',
    'BYDAY',
    'BYMONTHDAY',
    'BYSETPOS',
    'COUNT',
    'UNTIL',
    'WKST',
]);

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** A day as year, month (1 to 12) and day, with its weekday and the length of its month. */
interface Day {
    y: number;
    m: number;
    d: number;
    weekday: Weekday;
    monthLength: number;
    iso: string;
    hasTime: boolean;
}

function dayOf(y: number, m: number, d: number, hasTime = false): Day | null {
    const date = new Date(0);
    date.setUTCFullYear(y, m - 1, d);
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
        return null;
    }
    const last = new Date(0);
    last.setUTCFullYear(y, m, 0);
    return {
        y,
        m,
        d,
        weekday: date.getUTCDay() as Weekday,
        monthLength: last.getUTCDate(),
        iso: `${pad(y, 4)}-${pad(m)}-${pad(d)}`,
        hasTime,
    };
}

function readIsoDay(text: string, hasTime = false): Day | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    return match ? dayOf(Number(match[1]), Number(match[2]), Number(match[3]), hasTime) : null;
}

/** The start's day, or `null` for a start that cannot be read. */
function startDay(start: string | undefined, timeZone: string | undefined): Day | null {
    if (!start) return null;
    const text = start.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return readIsoDay(text);
    if (/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
        const wall = instantToWall(text, timeZone);
        return wall ? readIsoDay(wall.date, true) : null;
    }
    const wall = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}/.exec(text);
    return wall ? readIsoDay(wall[1]!, true) : null;
}

/** The position a day is in: its week of the month, or last in the month's last seven days. */
function positionOf(day: Day): RecurrencePosition {
    if (day.d > day.monthLength - 7) return -1;
    return Math.ceil(day.d / 7) as RecurrencePosition;
}

function isLastWorkday(day: Day): boolean {
    if (!WORKDAYS.includes(day.weekday)) return false;
    for (let later = day.d + 1; later <= day.monthLength; later += 1) {
        const weekday = ((day.weekday + later - day.d) % 7) as Weekday;
        if (WORKDAYS.includes(weekday)) return false;
    }
    return true;
}

function choicesOf(day: Day): RecurrenceMonthly[] {
    const choices: RecurrenceMonthly[] = [
        { kind: 'day', day: day.d },
        { kind: 'position', position: positionOf(day), weekday: day.weekday },
    ];
    if (isLastWorkday(day)) choices.push({ kind: 'position', position: -1, weekday: 'workday' });
    return choices;
}

const sameMonthly = (a: RecurrenceMonthly, b: RecurrenceMonthly) =>
    a.kind === 'day'
        ? b.kind === 'day' && a.day === b.day
        : b.kind === 'position' && a.position === b.position && a.weekday === b.weekday;

/**
 * The monthly choices that follow from the start (decision 5 of the approved page): its day; its
 * place in the month and its weekday (the last such weekday when it is in the month's last seven
 * days); and the last working day, when the start is one. Empty for a start that cannot be read.
 */
export function recurrenceStartChoices(
    start: string,
    options: { timeZone?: string } = {},
): RecurrenceMonthly[] {
    const day = startDay(start, options.timeZone);
    return day ? choicesOf(day) : [];
}

function readUntil(value: string, timeZone: string | undefined): string | null {
    const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value);
    if (!match) return null;
    const [, y, m, d, hh, mm, ss, utc] = match;
    if (hh !== undefined && utc) {
        const wall = instantToWall(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`, timeZone);
        return wall && readIsoDay(wall.date) ? wall.date : null;
    }
    return dayOf(Number(y), Number(m), Number(d))?.iso ?? null;
}

const kept = (text: string): RecurrenceReading => ({ kind: 'kept', text });

/**
 * Reads a rule's text: `{ kind: 'none' }` for `''`, `{ kind: 'rule', rule }` for a rule the field
 * can edit, and `{ kind: 'kept', text }` for any other text, never an error. A leading `RRULE:` is
 * read. With `start`, a rule that leaves its day to the start (`FREQ=WEEKLY` with no `BYDAY`) is
 * filled from it, and a monthly rule whose day is not one of the start's choices is kept; without
 * it, nothing is filled and nothing is checked against a start.
 */
export function parseRecurrence(
    text: string,
    options: RecurrenceStartOptions = {},
): RecurrenceReading {
    const source = text.trim();
    if (source === '') return { kind: 'none' };
    const body = source.replace(/^RRULE:/i, '');
    const parts = new Map<string, string>();
    for (const part of body.split(';')) {
        const at = part.indexOf('=');
        if (at <= 0) return kept(text);
        const name = part.slice(0, at).toUpperCase();
        const value = part.slice(at + 1).toUpperCase();
        if (value === '' || parts.has(name) || !KNOWN_PARTS.has(name)) return kept(text);
        parts.set(name, value);
    }
    const frequency = FREQUENCIES[parts.get('FREQ') ?? ''];
    if (!frequency) return kept(text);

    let interval = 1;
    if (parts.has('INTERVAL')) {
        const value = parts.get('INTERVAL')!;
        if (!/^\d{1,2}$/.test(value)) return kept(text);
        interval = Number(value);
        if (interval < 1 || interval > RECURRENCE_INTERVAL_MAX) return kept(text);
    }

    let end: RecurrenceEnd = { kind: 'never' };
    if (parts.has('COUNT') && parts.has('UNTIL')) return kept(text);
    if (parts.has('COUNT')) {
        const value = parts.get('COUNT')!;
        if (!/^\d{1,3}$/.test(value) || Number(value) < 1) return kept(text);
        end = { kind: 'count', count: Number(value) };
    }
    if (parts.has('UNTIL')) {
        const date = readUntil(parts.get('UNTIL')!, options.timeZone);
        if (!date) return kept(text);
        end = { kind: 'until', date };
    }

    const rule: RecurrenceRule = { frequency, interval, end };
    if (parts.has('WKST')) {
        const code = CODES.indexOf(parts.get('WKST') as (typeof CODES)[number]);
        if (code < 0) return kept(text);
        rule.weekStart = code as Weekday;
    }

    const start = startDay(options.start, options.timeZone);
    const byDay = parts.get('BYDAY');
    const byMonthDay = parts.get('BYMONTHDAY');
    const bySetPos = parts.get('BYSETPOS');

    if (frequency === 'daily' || frequency === 'yearly') {
        if (byDay || byMonthDay || bySetPos) return kept(text);
    } else if (frequency === 'weekly') {
        if (byMonthDay || bySetPos) return kept(text);
        if (byDay) {
            const weekdays: Weekday[] = [];
            for (const code of byDay.split(',')) {
                const value = CODES.indexOf(code as (typeof CODES)[number]);
                if (value < 0 || weekdays.includes(value as Weekday)) return kept(text);
                weekdays.push(value as Weekday);
            }
            rule.weekdays = weekdays.sort((a, b) => a - b);
        } else if (start) {
            rule.weekdays = [start.weekday];
        }
    } else {
        const monthly = readMonthly(byDay, byMonthDay, bySetPos);
        if (monthly === 'kept') return kept(text);
        if (monthly) {
            if (start && !choicesOf(start).some((choice) => sameMonthly(choice, monthly))) {
                return kept(text);
            }
            rule.monthly = monthly;
        } else if (start) {
            rule.monthly = { kind: 'day', day: start.d };
        }
    }
    return { kind: 'rule', rule };
}

function readMonthly(
    byDay: string | undefined,
    byMonthDay: string | undefined,
    bySetPos: string | undefined,
): RecurrenceMonthly | null | 'kept' {
    if (byMonthDay) {
        if (byDay || bySetPos || !/^\d{1,2}$/.test(byMonthDay)) return 'kept';
        const day = Number(byMonthDay);
        return day >= 1 && day <= 31 ? { kind: 'day', day } : 'kept';
    }
    if (bySetPos) {
        // A weekday list has no order (RFC 5545), so another calendar's order is the same rule.
        return bySetPos === '-1' && byDay?.split(',').sort().join(',') === 'FR,MO,TH,TU,WE'
            ? { kind: 'position', position: -1, weekday: 'workday' }
            : 'kept';
    }
    if (byDay) {
        const match = /^(-1|\+?[1-4])(SU|MO|TU|WE|TH|FR|SA)$/.exec(byDay);
        if (!match) return 'kept';
        return {
            kind: 'position',
            position: Number(match[1]) as RecurrencePosition,
            weekday: CODES.indexOf(match[2] as (typeof CODES)[number]) as Weekday,
        };
    }
    return null;
}

function writeUntil(date: string, start: Day | null, timeZone: string | undefined): string {
    if (!start?.hasTime) return date.replaceAll('-', '');
    // The last second of the chosen day in the zone: the next day's first minute, less a second.
    const day = readIsoDay(date);
    if (!day) return date.replaceAll('-', '');
    const next = new Date(Date.UTC(2000, 0, 1));
    next.setUTCFullYear(day.y, day.m - 1, day.d + 1);
    const nextIso = `${pad(next.getUTCFullYear(), 4)}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
    const instant = new Date(
        new Date(wallToInstant({ date: nextIso, time: '00:00' }, timeZone)).getTime() - 1000,
    );
    return instant
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
}

/**
 * The rule's text, its parts in a fixed order (`FREQ`, `INTERVAL` only over 1, `BYDAY`,
 * `BYMONTHDAY`, `BYSETPOS`, `COUNT` or `UNTIL`, `WKST`), so the same rule is always the same text.
 * `UNTIL` takes the start's kind: a date for a start that is a date (or none), else the last second
 * of the chosen day in `timeZone`, as UTC. `WKST` is the rule's own when it has one, else it is
 * written when `weekStart` (Monday, 1, when not given) is not Monday and a weekly rule has an
 * interval over 1 and more than one day, where it changes which weeks are hit.
 */
export function formatRecurrence(
    rule: RecurrenceRule,
    options: RecurrenceStartOptions & { weekStart?: Weekday } = {},
): string {
    const parts = [`FREQ=${rule.frequency.toUpperCase()}`];
    if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
    if (rule.frequency === 'weekly' && rule.weekdays && rule.weekdays.length > 0) {
        const ordered = [...new Set(rule.weekdays)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
        parts.push(`BYDAY=${ordered.map((value) => CODES[value]).join(',')}`);
    }
    if (rule.frequency === 'monthly' && rule.monthly) {
        const monthly = rule.monthly;
        if (monthly.kind === 'day') parts.push(`BYMONTHDAY=${monthly.day}`);
        else if (monthly.weekday === 'workday') parts.push('BYDAY=MO,TU,WE,TH,FR', 'BYSETPOS=-1');
        else parts.push(`BYDAY=${monthly.position}${CODES[monthly.weekday]}`);
    }
    if (rule.end.kind === 'count') parts.push(`COUNT=${rule.end.count}`);
    if (rule.end.kind === 'until') {
        const start = startDay(options.start, options.timeZone);
        parts.push(`UNTIL=${writeUntil(rule.end.date, start, options.timeZone)}`);
    }
    const weekStart = options.weekStart ?? 1;
    if (rule.weekStart !== undefined) parts.push(`WKST=${CODES[rule.weekStart]}`);
    else if (
        weekStart !== 1 &&
        rule.frequency === 'weekly' &&
        rule.interval > 1 &&
        (rule.weekdays?.length ?? 0) > 1
    ) {
        parts.push(`WKST=${CODES[weekStart]}`);
    }
    return parts.join(';');
}

/** One of the field's presets: its id and the rule's text (`''` for no repeat). */
export interface RecurrencePreset {
    id: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
    text: string;
}

/**
 * The presets that follow from the start: no repeat, every day, every week on the start's weekday,
 * every month on the start's place in the month (or on the last such weekday when it is in the
 * month's last seven days), and every year on its date. Only no repeat for a start that cannot
 * be read.
 */
export function recurrencePresets(
    start: string,
    options: { timeZone?: string } = {},
): RecurrencePreset[] {
    const day = startDay(start, options.timeZone);
    const none: RecurrencePreset = { id: 'none', text: '' };
    if (!day) return [none];
    return [
        none,
        { id: 'daily', text: 'FREQ=DAILY' },
        { id: 'weekly', text: `FREQ=WEEKLY;BYDAY=${CODES[day.weekday]}` },
        { id: 'monthly', text: `FREQ=MONTHLY;BYDAY=${positionOf(day)}${CODES[day.weekday]}` },
        { id: 'yearly', text: 'FREQ=YEARLY' },
    ];
}

/**
 * Whether the start is off the rule's pattern: a weekly rule whose weekdays do not hold the
 * start's. RFC 5545 still counts the start as the first time. A monthly or yearly rule the field
 * edits always holds its start, so this is `false` for them, and for a start that cannot be read.
 */
export function recurrenceOffStart(
    rule: RecurrenceRule,
    start: string,
    options: { timeZone?: string } = {},
): boolean {
    const day = startDay(start, options.timeZone);
    if (!day || rule.frequency !== 'weekly' || !rule.weekdays) return false;
    return !rule.weekdays.includes(day.weekday);
}

/**
 * The rule rewritten for a start moved from `from` to `to` (decision 7 of the approved page): a
 * weekly rule whose only day is `from`'s weekday takes `to`'s; a monthly rule on `from`'s day takes
 * `to`'s day, on `from`'s place in the month takes `to`'s, and on the last working day keeps it
 * when `to` is one and takes `to`'s place otherwise. A yearly rule, and a rule that leaves its day
 * to the start, follow by themselves. A last date is rewritten in the new start's kind when the
 * start gains or loses a time. Anything else, a kept rule and `''` come back as given, the same
 * string.
 */
export function followStart(
    text: string,
    from: string,
    to: string,
    options: { timeZone?: string; weekStart?: Weekday } = {},
): string {
    const fromDay = startDay(from, options.timeZone);
    const toDay = startDay(to, options.timeZone);
    if (!fromDay || !toDay) return text;
    const reading = parseRecurrence(text, { start: from, timeZone: options.timeZone });
    if (reading.kind !== 'rule') return text;
    // What the text writes itself, not what the old start filled in.
    const written = parseRecurrence(text, { timeZone: options.timeZone });
    if (written.kind !== 'rule') return text;
    const rule = { ...written.rule };
    let moved = false;
    if (rule.frequency === 'weekly' && rule.weekdays?.length === 1) {
        if (rule.weekdays[0] === fromDay.weekday && fromDay.weekday !== toDay.weekday) {
            rule.weekdays = [toDay.weekday];
            moved = true;
        }
    }
    if (rule.frequency === 'monthly' && rule.monthly) {
        const next = followMonthly(rule.monthly, toDay);
        if (!sameMonthly(next, rule.monthly)) {
            rule.monthly = next;
            moved = true;
        }
    }
    // A last date takes the start's kind (RFC 5545, 3.3.10), so a start that gains or loses its
    // time rewrites it even where no day moves.
    if (rule.end.kind === 'until' && fromDay.hasTime !== toDay.hasTime) moved = true;
    if (!moved) return text;
    return formatRecurrence(rule, {
        start: to,
        timeZone: options.timeZone,
        weekStart: options.weekStart,
    });
}

function followMonthly(monthly: RecurrenceMonthly, to: Day): RecurrenceMonthly {
    const [day, position, workday] = choicesOf(to);
    if (monthly.kind === 'day') return day!;
    if (monthly.weekday === 'workday') return workday ?? position!;
    return position!;
}

/** The labels a rule is described in: what `describeRecurrence` reads. */
export type RecurrenceDescribeLabels = Pick<
    UiLabels,
    | 'recurrenceDaily'
    | 'recurrenceEveryDays'
    | 'recurrenceWeekly'
    | 'recurrenceEveryWeeks'
    | 'recurrenceMonthly'
    | 'recurrenceEveryMonths'
    | 'recurrenceYearly'
    | 'recurrenceEveryYears'
    | 'recurrenceOnWeekdays'
    | 'recurrenceOnMonthDay'
    | 'recurrenceOnPosition'
    | 'recurrencePositionFirst'
    | 'recurrencePositionSecond'
    | 'recurrencePositionThird'
    | 'recurrencePositionFourth'
    | 'recurrencePositionLast'
    | 'recurrenceWorkday'
    | 'recurrenceOnDate'
    | 'recurrenceTimesOne'
    | 'recurrenceTimes'
    | 'recurrenceUntil'
>;

function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
    try {
        return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    } catch {
        return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' });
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

function capitalise(text: string, locale: string | undefined): string {
    const first = text.charAt(0);
    try {
        return first.toLocaleUpperCase(locale) + text.slice(1);
    } catch {
        return first.toUpperCase() + text.slice(1);
    }
}

/** A weekday's name in `locale`, `long` or `short`; 7 January 2001 was a Sunday. */
export function recurrenceWeekdayName(
    weekday: Weekday,
    options: { locale?: string; width?: 'long' | 'short' } = {},
): string {
    return dateFormat(wordingLocale(options.locale), {
        weekday: options.width ?? 'long',
    }).format(new Date(Date.UTC(2001, 0, 7 + weekday)));
}

/**
 * A day as `describeRecurrence` names it, from `'YYYY-MM-DD'`: in full (`'30 June 2027'` in
 * `en-GB`) or, with `year: false`, its day and month only. The text as given when it is no date.
 */
export function formatRecurrenceDate(
    date: string,
    options: { locale?: string; year?: boolean } = {},
): string {
    const day = readIsoDay(date);
    if (!day) return date;
    const when = new Date(0);
    when.setUTCFullYear(day.y, day.m - 1, day.d);
    const locale = wordingLocale(options.locale);
    return options.year === false
        ? dateFormat(locale, { day: 'numeric', month: 'long' }).format(when)
        : dateFormat(locale, { dateStyle: 'long' }).format(when);
}

const POSITION_KEYS: Record<RecurrencePosition, keyof RecurrenceDescribeLabels> = {
    1: 'recurrencePositionFirst',
    2: 'recurrencePositionSecond',
    3: 'recurrencePositionThird',
    4: 'recurrencePositionFourth',
    [-1]: 'recurrencePositionLast',
};

/** The word for a weekday's place in its month, from the label contract. */
export function recurrencePositionWord<L extends RecurrenceDescribeLabels>(
    position: RecurrencePosition,
    labels?: L,
): string {
    return (labels ?? RECURRENCE_FIELD_LABELS)[POSITION_KEYS[position]];
}

const FREQUENCY_KEYS: Record<
    RecurrenceFrequency,
    [keyof RecurrenceDescribeLabels, keyof RecurrenceDescribeLabels]
> = {
    daily: ['recurrenceDaily', 'recurrenceEveryDays'],
    weekly: ['recurrenceWeekly', 'recurrenceEveryWeeks'],
    monthly: ['recurrenceMonthly', 'recurrenceEveryMonths'],
    yearly: ['recurrenceYearly', 'recurrenceEveryYears'],
};

/**
 * The rule in plain words, built from the label contract's templates (`labels`, the English
 * defaults when not given) in three steps, each wrapping the last: the frequency and interval,
 * what it falls on, how it ends. Weekday names and dates come from `Intl` in `locale` (the
 * document's language when not given); a weekly rule's weekdays are listed in the week's order
 * from `weekStart` (Monday, 1, when not given), joined as a list. A rule that leaves its day to the
 * start, and a yearly rule, name the start's; with no readable `start` that part is left out.
 */
export function describeRecurrence<L extends RecurrenceDescribeLabels>(
    rule: RecurrenceRule,
    options: RecurrenceStartOptions & { locale?: string; labels?: L; weekStart?: Weekday } = {},
): string {
    const labels: RecurrenceDescribeLabels = options.labels ?? RECURRENCE_FIELD_LABELS;
    const locale = wordingLocale(options.locale);
    const start = startDay(options.start, options.timeZone);
    const [one, many] = FREQUENCY_KEYS[rule.frequency];
    let sentence =
        rule.interval === 1 ? labels[one] : formatLabel(labels[many], { count: rule.interval });

    if (rule.frequency === 'weekly') {
        const weekdays = rule.weekdays ?? (start ? [start.weekday] : []);
        if (weekdays.length > 0) {
            const first = options.weekStart ?? 1;
            const ordered = [...weekdays].sort(
                (a, b) => ((a - first + 7) % 7) - ((b - first + 7) % 7),
            );
            sentence = formatLabel(labels.recurrenceOnWeekdays, {
                rule: sentence,
                weekdays: listFormat(locale).format(
                    ordered.map((weekday) => recurrenceWeekdayName(weekday, { locale })),
                ),
            });
        }
    } else if (rule.frequency === 'monthly') {
        const monthly = rule.monthly ?? (start ? { kind: 'day' as const, day: start.d } : null);
        if (monthly?.kind === 'day') {
            sentence = formatLabel(labels.recurrenceOnMonthDay, {
                rule: sentence,
                day: monthly.day,
            });
        } else if (monthly) {
            sentence = formatLabel(labels.recurrenceOnPosition, {
                rule: sentence,
                position: recurrencePositionWord(monthly.position, labels),
                weekday:
                    monthly.weekday === 'workday'
                        ? labels.recurrenceWorkday
                        : recurrenceWeekdayName(monthly.weekday, { locale }),
            });
        }
    } else if (rule.frequency === 'yearly' && start) {
        sentence = formatLabel(labels.recurrenceOnDate, {
            rule: sentence,
            date: formatRecurrenceDate(start.iso, { locale, year: false }),
        });
    }

    if (rule.end.kind === 'count') {
        sentence =
            rule.end.count === 1
                ? formatLabel(labels.recurrenceTimesOne, { rule: sentence })
                : formatLabel(labels.recurrenceTimes, { rule: sentence, count: rule.end.count });
    } else if (rule.end.kind === 'until') {
        sentence = formatLabel(labels.recurrenceUntil, {
            rule: sentence,
            date: formatRecurrenceDate(rule.end.date, { locale }),
        });
    }
    return capitalise(sentence, locale);
}

/**
 * The start's day as `'YYYY-MM-DD'`, read as the functions above read it, or `null` for a start
 * that cannot be read. A last date before it is refused by the field.
 */
export function recurrenceStartDate(
    start: string,
    options: { timeZone?: string } = {},
): string | null {
    return startDay(start, options.timeZone)?.iso ?? null;
}
