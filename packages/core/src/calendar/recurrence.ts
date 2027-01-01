/*
 * The repeat rule of the recurrence field: a subset of the iCalendar repeat rule (RFC 5545, the
 * value of the `RRULE` property), read, written and described in plain words from the label
 * contract. No library, as `cron.ts`: the subset is small, everything outside it is kept as given
 * and never rewritten, and the sentence has to be the label contract's in every catalogue anyway.
 * The dates a rule the field edits falls on are computed by `expandRecurrence`, from the start,
 * the excluded dates and a zone, up to a limit; a kept rule is never expanded.
 *
 * What the field edits: every n days, weeks, months or years; chosen weekdays for a weekly rule; the
 * start's day of the month, or any weekday's or the working day's place (the first to the fourth,
 * or the last) for a monthly rule; a yearly rule on the start's date, or on such a place in any
 * month; and ending never, after a number of times, or on a last date. Anything else is `kept`:
 * several places or months, another day of the month, and every part it does not know.
 */
import type { Weekday } from './dateInput';
import type { UiLabels } from '../labels';
import { formatLabel } from '../labels/format';
import { RECURRENCE_FIELD_LABELS } from '../labels/recurrence-field';
import { dateFormatter } from './wallClock';
import { instantToWall, wallToInstant } from './zonedTime';

/** The largest interval the field edits: every 99 days, weeks, months or years. */
export const RECURRENCE_INTERVAL_MAX = 99;

/** The largest number of times the field edits. */
export const RECURRENCE_COUNT_MAX = 999;

/** How often a rule repeats. */
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

/** A weekday's place in its month: the first to the fourth, or the last (`-1`). */
export type RecurrencePosition = 1 | 2 | 3 | 4 | -1;

/**
 * What a monthly rule falls on: a day of the month, or a weekday's (or a working day's) place, any
 * weekday at any place; the working day's is written `BYDAY=MO,TU,WE,TH,FR;BYSETPOS=n`.
 */
export type RecurrenceMonthly =
    | { kind: 'day'; day: number }
    | { kind: 'position'; position: RecurrencePosition; weekday: Weekday | 'workday' };

/**
 * What a yearly rule falls on besides the start's date: a weekday's (or a working day's) place in
 * `month` (1 to 12), written `BYMONTH` with `BYDAY` (and `BYSETPOS` for the working day), as a
 * monthly rule writes its place.
 */
export interface RecurrenceYearly {
    month: number;
    position: RecurrencePosition;
    weekday: Weekday | 'workday';
}

/**
 * How a rule ends: never, after `count` times, or on a last `date` (`'YYYY-MM-DD'`). A last date
 * read from an `UNTIL` with a time also keeps that time as `at`: an instant (`'…Z'`) for a UTC
 * one, a wall date and time (`'YYYY-MM-DDTHH:MM:SS'`, read in the rule's zone) for a floating one.
 * `expandRecurrence` stops at that moment; `formatRecurrence` writes the end of `date`.
 */
export type RecurrenceEnd =
    | { kind: 'never' }
    | { kind: 'count'; count: number }
    | { kind: 'until'; date: string; at?: string };

/**
 * A rule the field can edit. `weekdays` (weekly) and `monthly` are left out by a rule that leaves
 * its day to the start, and `yearly` by a yearly rule on the start's date; `weekStart` is the
 * rule's own `WKST`, written back as it was read. Weekdays are numbered as `Date#getDay()` numbers
 * them, Sunday 0.
 */
export interface RecurrenceRule {
    frequency: RecurrenceFrequency;
    interval: number;
    weekdays?: Weekday[];
    monthly?: RecurrenceMonthly;
    yearly?: RecurrenceYearly;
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
    'BYMONTH',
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

function readUntil(
    value: string,
    timeZone: string | undefined,
): { date: string; at?: string } | null {
    const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value);
    if (!match) return null;
    const [, y, m, d, hh, mm, ss, utc] = match;
    if (hh !== undefined && utc) {
        const at = `${y}-${m}-${d}T${hh}:${mm}:${ss}Z`;
        const wall = instantToWall(at, timeZone);
        return wall && readIsoDay(wall.date) ? { date: wall.date, at } : null;
    }
    const date = dayOf(Number(y), Number(m), Number(d))?.iso;
    if (!date) return null;
    return hh === undefined ? { date } : { date, at: `${date}T${hh}:${mm}:${ss}` };
}

const kept = (text: string): RecurrenceReading => ({ kind: 'kept', text });

/**
 * Reads a rule's text: `{ kind: 'none' }` for `''`, `{ kind: 'rule', rule }` for a rule the field
 * can edit, and `{ kind: 'kept', text }` for any other text, never an error. A leading `RRULE:` is
 * read. A monthly or yearly place is read whatever the start's: any weekday or the working day, at
 * the first to the fourth or the last place, and for a yearly rule in any month. With `start`, a
 * rule that leaves its day to the start (`FREQ=WEEKLY` with no `BYDAY`) is filled from it, and a
 * monthly rule on a day of the month other than the start's is kept; without it, nothing is filled
 * and nothing is checked against a start. Still kept: several places (`BYDAY=1MO,3MO`), several
 * months, a negative or listed `BYMONTHDAY`, and every part the field does not know (`BYWEEKNO`).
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
        const until = readUntil(parts.get('UNTIL')!, options.timeZone);
        if (!until) return kept(text);
        end = { kind: 'until', ...until };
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
    const byMonth = parts.get('BYMONTH');
    if (byMonth !== undefined && frequency !== 'yearly') return kept(text);

    if (frequency === 'daily') {
        if (byDay || byMonthDay || bySetPos) return kept(text);
    } else if (frequency === 'yearly') {
        if (byMonth === undefined) {
            if (byDay || byMonthDay || bySetPos) return kept(text);
        } else {
            // A place in a month: the month with the monthly rule's own `BYDAY` forms.
            if (!/^\d{1,2}$/.test(byMonth) || byMonthDay || !byDay) return kept(text);
            const month = Number(byMonth);
            const place = readMonthly(byDay, undefined, bySetPos);
            if (
                month < 1 ||
                month > 12 ||
                !place ||
                place === 'kept' ||
                place.kind !== 'position'
            ) {
                return kept(text);
            }
            rule.yearly = { month, position: place.position, weekday: place.weekday };
        }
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
            // The day of the month stays the start's (R-6 of the stage 21 page); a place is free.
            if (start && monthly.kind === 'day' && monthly.day !== start.d) return kept(text);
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
        const place = /^(-1|\+?[1-4])$/.exec(bySetPos);
        return place && byDay?.split(',').sort().join(',') === 'FR,MO,TH,TU,WE'
            ? {
                  kind: 'position',
                  position: Number(place[1]) as RecurrencePosition,
                  weekday: 'workday',
              }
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

/** A weekday's place in its month as `BYDAY` (and `BYSETPOS` for the working day's). */
function placeParts(position: RecurrencePosition, weekday: Weekday | 'workday'): string[] {
    return weekday === 'workday'
        ? ['BYDAY=MO,TU,WE,TH,FR', `BYSETPOS=${position}`]
        : [`BYDAY=${position}${CODES[weekday]}`];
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
 * The rule's text, its parts in a fixed order (`FREQ`, `INTERVAL` only over 1, `BYMONTH`, `BYDAY`,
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
        else parts.push(...placeParts(monthly.position, monthly.weekday));
    }
    if (rule.frequency === 'yearly' && rule.yearly) {
        const yearly = rule.yearly;
        parts.push(`BYMONTH=${yearly.month}`, ...placeParts(yearly.position, yearly.weekday));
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
 * start's, a monthly rule on another day of the month or on a place the start is not on (the last
 * Friday for a Tuesday start), and a yearly rule on a place, in its month, the start is not on.
 * RFC 5545 still counts the start as the first time. `false` for a rule that leaves its day to the
 * start, a yearly rule on the start's date, and a start that cannot be read.
 */
export function recurrenceOffStart(
    rule: RecurrenceRule,
    start: string,
    options: { timeZone?: string } = {},
): boolean {
    const day = startDay(start, options.timeZone);
    if (!day) return false;
    if (rule.frequency === 'weekly') return !!rule.weekdays && !rule.weekdays.includes(day.weekday);
    if (rule.frequency === 'monthly' && rule.monthly) {
        const monthly = rule.monthly;
        return monthly.kind === 'day'
            ? monthly.day !== day.d
            : !onPlace(day, monthly.position, monthly.weekday);
    }
    if (rule.frequency === 'yearly' && rule.yearly) {
        return (
            rule.yearly.month !== day.m || !onPlace(day, rule.yearly.position, rule.yearly.weekday)
        );
    }
    return false;
}

/** Whether `day` is the day a place names in its own month. */
function onPlace(day: Day, position: RecurrencePosition, weekday: Weekday | 'workday'): boolean {
    return placeIn(day.y, day.m, position, weekday)?.d === day.d;
}

/**
 * The rule rewritten for a start moved from `from` to `to` (decision 7 of the approved page): a
 * weekly rule whose only day is `from`'s weekday takes `to`'s; a monthly rule on `from`'s day takes
 * `to`'s day; a monthly place that was `from`'s own (the place `from` is on) takes `to`'s, and a
 * working day's place keeps the working day at `to`'s place among them when `to` is one; a yearly
 * place that was `from`'s own, in `from`'s month, takes `to`'s month and place by the same rule. A
 * place the person chose, which `from` is not on, stays where it is. A yearly rule on the start's
 * date, and a rule that leaves its day to the start, follow by themselves. A last date is rewritten in the new start's kind when the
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
        const next = followMonthly(rule.monthly, fromDay, toDay);
        if (!sameMonthly(next, rule.monthly)) {
            rule.monthly = next;
            moved = true;
        }
    }
    if (rule.frequency === 'yearly' && rule.yearly && rule.yearly.month === fromDay.m) {
        const place = followMonthly({ kind: 'position', ...rule.yearly }, fromDay, toDay);
        if (
            place.kind === 'position' &&
            onPlace(fromDay, rule.yearly.position, rule.yearly.weekday)
        ) {
            const next: RecurrenceYearly = {
                month: toDay.m,
                position: place.position,
                weekday: place.weekday,
            };
            if (
                next.month !== rule.yearly.month ||
                next.position !== rule.yearly.position ||
                next.weekday !== rule.yearly.weekday
            ) {
                rule.yearly = next;
                moved = true;
            }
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

/** A monthly choice moved from `from` to `to`: only a place `from` is on moves. */
function followMonthly(monthly: RecurrenceMonthly, from: Day, to: Day): RecurrenceMonthly {
    const [day, position, workday] = choicesOf(to);
    if (monthly.kind === 'day') return day!;
    if (!onPlace(from, monthly.position, monthly.weekday)) return monthly;
    if (monthly.weekday === 'workday') {
        if (monthly.position === -1) return workday ?? position!;
        const index = workdayIndex(to);
        return index !== null && index <= 4
            ? { kind: 'position', position: index as RecurrencePosition, weekday: 'workday' }
            : (workday ?? position!);
    }
    return position!;
}

/** A working day's place among its month's working days, counted from 1; `null` on a weekend. */
function workdayIndex(day: Day): number | null {
    if (!WORKDAYS.includes(day.weekday)) return null;
    let index = 0;
    for (let d = 1; d <= day.d; d += 1) {
        if (WORKDAYS.includes(dayOf(day.y, day.m, d)!.weekday)) index += 1;
    }
    return index;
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
    | 'recurrenceOnPositionOfMonth'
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

/** A formatter of wall dates, which are held as UTC: core's cached one, so a list words fast. */
function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
    return dateFormatter(locale, 'UTC', options);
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

/** A month's name in `locale`, from its number (1 to 12): `'March'` for 3 in `en`. */
export function recurrenceMonthName(month: number, options: { locale?: string } = {}): string {
    return dateFormat(wordingLocale(options.locale), { month: 'long' }).format(
        new Date(Date.UTC(2001, month - 1, 1)),
    );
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
 * start, and a yearly rule on the start's date, name the start's; with no readable `start` that
 * part is left out. A yearly rule on a place in a month names the place and the month.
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
    } else if (rule.frequency === 'yearly' && rule.yearly) {
        sentence = formatLabel(labels.recurrenceOnPositionOfMonth, {
            rule: sentence,
            position: recurrencePositionWord(rule.yearly.position, labels),
            weekday:
                rule.yearly.weekday === 'workday'
                    ? labels.recurrenceWorkday
                    : recurrenceWeekdayName(rule.yearly.weekday, { locale }),
            month: recurrenceMonthName(rule.yearly.month, { locale }),
        });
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

// --- The dates a rule falls on. ---

/** The most dates `expandRecurrence` lists when no `limit` is given, and the field's preview. */
export const RECURRENCE_OCCURRENCE_LIMIT = 100;

/** The most periods (days, weeks, months or years) one expansion looks through. */
const PERIOD_SCAN_MAX = 20_000;

/** One date a rule falls on, as `expandRecurrence` lists it. */
export interface RecurrenceOccurrence {
    /** The day, `'YYYY-MM-DD'`, in the start's zone. */
    date: string;
    /** The wall time, `'HH:MM'`, when the start has a time. */
    time?: string;
    /** The instant, as `toISOString()` writes it, when the start has a time. */
    instant?: string;
    /**
     * The date in the start's kind: the day for a start that is a day, the wall date and time
     * (`'YYYY-MM-DDTHH:MM'`) for a start that is one, and the instant for a start that is an
     * instant. What the recurrence field writes into its excluded dates.
     */
    value: string;
    /** Whether one of the excluded dates names it. */
    excluded: boolean;
}

/**
 * Why `expandRecurrence` stopped: the rule's own end, the `limit` reached, the `horizon` passed,
 * or `'scan'` when it looked through its most periods (20,000) without reaching any of those.
 */
export type RecurrenceStop = 'end' | 'limit' | 'horizon' | 'scan';

/** What `expandRecurrence` returns: the dates in order, and why it stopped. */
export interface RecurrenceExpansion {
    occurrences: RecurrenceOccurrence[];
    stopped: RecurrenceStop;
}

/** The options of `expandRecurrence`. */
export interface RecurrenceExpandOptions {
    /** The event's start (`DTSTART`), in any form `parseRecurrence` reads. */
    start: string;
    /** The zone the dates repeat in; the runtime's when not given. */
    timeZone?: string;
    /**
     * The excluded dates (`EXDATE`): a day (`'YYYY-MM-DD'` or `'YYYYMMDD'`), which names every date
     * on that day; a wall date and time (`'YYYY-MM-DDTHH:MM'` or `'YYYYMMDDTHHMMSS'`), read in
     * `timeZone`; or an instant (with `Z` or an offset). Seconds are not compared.
     */
    exdates?: readonly string[];
    /** The most dates to list, excluded ones included; `RECURRENCE_OCCURRENCE_LIMIT` when not given. */
    limit?: number;
    /** The last day to list, `'YYYY-MM-DD'`; none when not given. */
    horizon?: string;
}

/** An excluded date, read: a day, a wall date and time, or an instant in epoch minutes. */
type Exclusion = { day: string } | { wall: string } | { minute: number };

function readExclusion(text: string): Exclusion | null {
    const value = text.trim();
    const basic = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i.exec(value);
    if (basic) {
        const [, y, m, d, hh, mm, ss, utc] = basic;
        if (hh === undefined) return { day: `${y}-${m}-${d}` };
        if (!utc) return { wall: `${y}-${m}-${d}T${hh}:${mm}` };
        return readExclusion(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return { day: value };
    if (/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
        const ms = new Date(value).getTime();
        return Number.isNaN(ms) ? null : { minute: Math.floor(ms / 60_000) };
    }
    const wall = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/.exec(value);
    return wall ? { wall: wall[1]! } : null;
}

function excludes(
    entry: Exclusion,
    occurrence: Pick<RecurrenceOccurrence, 'date' | 'time' | 'instant'>,
): boolean {
    if ('day' in entry) return entry.day === occurrence.date;
    if (occurrence.time === undefined) return false;
    if ('wall' in entry) return entry.wall === `${occurrence.date}T${occurrence.time}`;
    if (occurrence.instant === undefined) return false;
    return entry.minute === Math.floor(new Date(occurrence.instant).getTime() / 60_000);
}

/**
 * Whether an excluded date (`EXDATE`), in any form `expandRecurrence` reads, names `occurrence`:
 * what a list of dates asks to take an exclusion back out, whatever form it was written in.
 */
export function recurrenceExcludes(
    exdate: string,
    occurrence: Pick<RecurrenceOccurrence, 'date' | 'time' | 'instant'>,
): boolean {
    const entry = readExclusion(exdate);
    return entry !== null && excludes(entry, occurrence);
}

/** The day `n` days after `day`. */
function addDays(day: Day, n: number): Day {
    const date = new Date(0);
    date.setUTCFullYear(day.y, day.m - 1, day.d + n);
    return dayOf(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), day.hasTime)!;
}

/** The days of a month a place names: the nth or last given weekday, or the last working day. */
function placeIn(
    y: number,
    m: number,
    position: RecurrencePosition,
    weekday: Weekday | 'workday',
): Day | null {
    const first = dayOf(y, m, 1);
    if (!first) return null;
    const days: Day[] = [];
    for (let d = 1; d <= first.monthLength; d += 1) {
        const day = dayOf(y, m, d)!;
        if (weekday === 'workday' ? WORKDAYS.includes(day.weekday) : day.weekday === weekday) {
            days.push(day);
        }
    }
    return (position === -1 ? days[days.length - 1] : days[position - 1]) ?? null;
}

/** The days one period of the rule holds, in order, from the period `index` after the start's. */
function periodDays(rule: RecurrenceRule, start: Day, index: number): Day[] {
    const step = index * rule.interval;
    switch (rule.frequency) {
        case 'daily':
            return [addDays(start, step)];
        case 'weekly': {
            // The week is counted from the rule's week start, Monday when it names none (RFC 5545).
            const weekStart = rule.weekStart ?? 1;
            const first = addDays(start, -((start.weekday - weekStart + 7) % 7) + step * 7);
            const weekdays = rule.weekdays ?? [start.weekday];
            return Array.from({ length: 7 }, (_, offset) => addDays(first, offset)).filter((day) =>
                weekdays.includes(day.weekday),
            );
        }
        case 'monthly': {
            const months = start.y * 12 + (start.m - 1) + step;
            const y = Math.floor(months / 12);
            const m = (months % 12) + 1;
            const monthly = rule.monthly ?? { kind: 'day' as const, day: start.d };
            const day =
                monthly.kind === 'day'
                    ? dayOf(y, m, monthly.day)
                    : placeIn(y, m, monthly.position, monthly.weekday);
            return day ? [day] : [];
        }
        case 'yearly': {
            const y = start.y + step;
            const day = rule.yearly
                ? placeIn(y, rule.yearly.month, rule.yearly.position, rule.yearly.weekday)
                : dayOf(y, start.m, start.d);
            return day ? [day] : [];
        }
    }
}

/** The start read with its time: its day, its wall time and whether it was an instant. */
function startMoment(
    start: string,
    timeZone: string | undefined,
): { day: Day; time?: string; instant: boolean } | null {
    const text = start.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        const day = readIsoDay(text);
        return day ? { day, instant: false } : null;
    }
    if (/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
        const wall = instantToWall(text, timeZone);
        const day = wall ? readIsoDay(wall.date, true) : null;
        return day && wall ? { day, time: wall.time, instant: true } : null;
    }
    const wall = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(text);
    const day = wall ? readIsoDay(wall[1]!, true) : null;
    return day && wall ? { day, time: wall[2]!, instant: false } : null;
}

/**
 * The dates a rule falls on, from its start (`DTSTART`), in order: every date the rule makes, the
 * excluded ones (`EXDATE`) included and marked, so that a list can show them struck through.
 *
 * As RFC 5545 has it, the start is always the first date and counts towards `COUNT`, also when
 * it is off the rule's pattern; `COUNT` counts the dates the rule makes before any is excluded;
 * `UNTIL` is a last day, read in the start's zone, and with a time it is that moment for a start
 * with a time (a UTC one as an instant, a floating one in `timeZone`); and a date that does not exist (the 31st of a
 * short month, 29 February in a common year, a fifth weekday) is skipped, never moved. A weekly
 * rule's weeks are counted from its own week start, Monday when it names none. A rule that leaves
 * its day to the start takes the start's.
 *
 * A start with a time repeats at that wall time in `timeZone`, across the zone's changes of
 * offset. Each date's instant is core's `wallToInstant`: a wall time the zone skips (inside the
 * hour the clocks go forward) moves forward by the gap, and one it shows twice takes the earlier
 * instant. The date keeps its wall time as written.
 *
 * It lists at most `limit` dates and none after `horizon`, and says why it stopped: `'end'` when
 * the rule ran out, `'limit'` or `'horizon'` when it would go on, and `'scan'` when it looked through
 * its most periods without listing `limit` dates. A start that cannot be read gives
 * no dates. Pure: no document, no clock.
 */
export function expandRecurrence(
    rule: RecurrenceRule,
    options: RecurrenceExpandOptions,
): RecurrenceExpansion {
    const moment = startMoment(options.start, options.timeZone);
    if (!moment) return { occurrences: [], stopped: 'end' };
    const limit = Math.max(0, Math.floor(options.limit ?? RECURRENCE_OCCURRENCE_LIMIT));
    const exclusions = (options.exdates ?? [])
        .map(readExclusion)
        .filter((entry): entry is Exclusion => entry !== null);
    const until = rule.end.kind === 'until' ? rule.end.date : null;
    const untilMs = rule.end.kind === 'until' ? untilMoment(rule.end.at, options.timeZone) : null;
    const count = rule.end.kind === 'count' ? rule.end.count : Infinity;

    const occurrenceOf = (day: Day): RecurrenceOccurrence => {
        const occurrence: Omit<RecurrenceOccurrence, 'excluded'> =
            moment.time === undefined
                ? { date: day.iso, value: day.iso }
                : (() => {
                      const instant = wallToInstant(
                          { date: day.iso, time: moment.time },
                          options.timeZone,
                      );
                      const wall = `${day.iso}T${moment.time}`;
                      return {
                          date: day.iso,
                          time: moment.time,
                          instant,
                          value: moment.instant ? instant : wall,
                      };
                  })();
        const excluded = exclusions.some((entry) => excludes(entry, occurrence));
        return { ...occurrence, excluded };
    };

    const occurrences: RecurrenceOccurrence[] = [];
    // Whether the rule makes another date after the last one listed.
    const next = (day: Day): RecurrenceStop | null => {
        if (until !== null && day.iso > until) return 'end';
        if (untilMs !== null && moment.time !== undefined) {
            const instant = wallToInstant({ date: day.iso, time: moment.time }, options.timeZone);
            if (new Date(instant).getTime() > untilMs) return 'end';
        }
        if (occurrences.length >= count) return 'end';
        if (options.horizon !== undefined && day.iso > options.horizon) return 'horizon';
        if (occurrences.length >= limit) return 'limit';
        return null;
    };

    const first = next(moment.day);
    if (first) return { occurrences, stopped: first };
    occurrences.push(occurrenceOf(moment.day));
    for (let index = 0; index < PERIOD_SCAN_MAX; index += 1) {
        for (const day of periodDays(rule, moment.day, index)) {
            if (day.iso <= moment.day.iso) continue;
            const stop = next(day);
            if (stop) return { occurrences, stopped: stop };
            occurrences.push(occurrenceOf(day));
        }
    }
    // The scan ran out before the rule, the limit or the horizon did: a rule that falls on a day
    // too rarely to list another date within it.
    return { occurrences, stopped: 'scan' };
}

/** The moment an `UNTIL` with a time names, in epoch milliseconds; `null` for a last day. */
function untilMoment(at: string | undefined, timeZone: string | undefined): number | null {
    if (at === undefined) return null;
    if (at.endsWith('Z')) return new Date(at).getTime();
    const [date = '', clock = ''] = at.split('T');
    const seconds = Number(clock.slice(6, 8)) || 0;
    return (
        new Date(wallToInstant({ date, time: clock.slice(0, 5) }, timeZone)).getTime() +
        seconds * 1000
    );
}

/**
 * A date as a list of dates names it, from its wall date and time: the weekday, the day, the month
 * and the year, and the time when it has one (`'Tue, 19 Jan 2027, 18:00'` in `en-GB`). The zone
 * plays no part, so a server and a browser in different zones word it alike.
 */
export function formatRecurrenceOccurrence(
    occurrence: Pick<RecurrenceOccurrence, 'date' | 'time'>,
    options: { locale?: string } = {},
): string {
    const day = readIsoDay(occurrence.date);
    if (!day) return occurrence.date;
    const [hour = 0, minute = 0] = (occurrence.time ?? '').split(':').map(Number);
    const when = new Date(0);
    when.setUTCFullYear(day.y, day.m - 1, day.d);
    when.setUTCHours(hour, minute, 0, 0);
    const parts: Intl.DateTimeFormatOptions = {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    };
    if (occurrence.time !== undefined) Object.assign(parts, { hour: '2-digit', minute: '2-digit' });
    return dateFormat(wordingLocale(options.locale), parts).format(when);
}

/** The frequencies and end kinds a field offers; every one when not given. */
export interface RecurrenceLimits {
    frequencies?: readonly RecurrenceFrequency[];
    ends?: readonly RecurrenceEnd['kind'][];
}

/**
 * Whether a rule is within `limits`: its frequency among `frequencies` and its end's kind among
 * `ends`. A list not given, or given empty, limits nothing.
 */
export function recurrenceWithin(rule: RecurrenceRule, limits: RecurrenceLimits = {}): boolean {
    const { frequencies, ends } = limits;
    if (frequencies && frequencies.length > 0 && !frequencies.includes(rule.frequency)) {
        return false;
    }
    return !ends || ends.length === 0 || ends.includes(rule.end.kind);
}
