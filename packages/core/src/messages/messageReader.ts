import type { MessageDateOptions } from './messageList';
import { cached, dateFormatter, wallClock } from '../calendar/wallClock';

/**
 * The framework-free rules of the message reader's header: how the To, Cc and Bcc lists fold, which
 * address is the reader's own, the date it prints in full, and how its actions split between the
 * row and "More". Pure: every function returns a new value and writes nothing.
 */

/** One address of a message: the sender or a recipient. A name-less one is drawn as its address. */
export interface MessageAddress {
    /** The display name, if the message gave one. */
    name?: string;
    /** The address itself. */
    address: string;
}

/** The three recipient lists a header draws, in the order it draws them. */
export type MessageRecipientList = 'to' | 'cc' | 'bcc';

/** The order the header draws its recipient lists in. */
export const MESSAGE_RECIPIENT_LISTS: readonly MessageRecipientList[] = Object.freeze([
    'to',
    'cc',
    'bcc',
]);

/** How many names each recipient list shows while folded, by default. */
export const MESSAGE_HEADER_COLLAPSE_AFTER = 3;
/** How many actions the header draws as buttons before "More", by default. */
export const MESSAGE_HEADER_VISIBLE_ACTIONS = 5;
/** The header's own width, in px, under which its actions fold to one and "More". */
export const MESSAGE_HEADER_NARROW = 480;

/** What {@link foldRecipients} decides for the header's recipient lists. */
export interface FoldedRecipients {
    /** The lists that were given and are not empty, in drawing order, each with what it shows. */
    lists: { list: MessageRecipientList; shown: MessageAddress[]; hidden: number }[];
    /** The hidden recipients over every list: the toggle's count while folded. */
    hidden: number;
    /**
     * The list whose end carries the toggle: the last one that folds, in both states, so the button
     * never moves while it holds focus. `null` when no list is longer than `collapseAfter`.
     */
    toggle: MessageRecipientList | null;
}

/**
 * Folds the header's recipient lists: while folded each list shows its first `collapseAfter`
 * recipients and hides the rest; open, every list shows everything. A list that is missing or empty
 * is left out. A `collapseAfter` that is not a finite number of at least 0 is the default, 3.
 */
export function foldRecipients(
    lists: Partial<Record<MessageRecipientList, readonly MessageAddress[] | undefined>>,
    collapseAfter: number,
    expanded: boolean,
): FoldedRecipients {
    const limit =
        Number.isFinite(collapseAfter) && collapseAfter >= 0
            ? Math.floor(collapseAfter)
            : MESSAGE_HEADER_COLLAPSE_AFTER;
    const result: FoldedRecipients = { lists: [], hidden: 0, toggle: null };
    for (const list of MESSAGE_RECIPIENT_LISTS) {
        const given = lists[list];
        if (!given || given.length === 0) continue;
        const folds = given.length > limit;
        if (folds) result.toggle = list;
        const hidden = folds && !expanded ? given.length - limit : 0;
        result.hidden += hidden;
        result.lists.push({
            list,
            shown: hidden > 0 ? given.slice(0, limit) : [...given],
            hidden,
        });
    }
    return result;
}

/**
 * Whether `address` is one of the reader's own (`self`, one address or several), compared without
 * regard to case and surrounding space. The header draws such a recipient as "me".
 */
export function isSelfAddress(address: string, self?: string | readonly string[]): boolean {
    if (self === undefined) return false;
    const wanted = address.trim().toLowerCase();
    if (wanted === '') return false;
    const own = typeof self === 'string' ? [self] : self;
    return own.some((one) => one.trim().toLowerCase() === wanted);
}

/** The header's time on the day of `now`. */
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
/** The header's date on any other day: weekday, day, short month, year and time. */
const FULL: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
};

/** The document's `lang` where there is one and it is set. */
function documentLocale(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    return document.documentElement.lang || undefined;
}

/** The runtime's word for the present day ("today"), in `locale` where the runtime knows it. */
function todayWord(locale: string | undefined): string {
    const make = (tag: string | undefined) =>
        cached(JSON.stringify(['relative-auto', tag]), () =>
            tag === undefined
                ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
                : new Intl.RelativeTimeFormat(tag, { numeric: 'auto' }),
        );
    try {
        return make(locale).format(0, 'day');
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return make(undefined).format(0, 'day');
    }
}

/**
 * The date a message header prints, in full, and the machine value for its `datetime`. On the
 * calendar day of `now` in `timeZone` it is the time and the runtime's word for the day
 * ("08:30 · today"); otherwise the weekday, the day, a short month, the year and the time ("Wed
 * 18 Dec 2026, 09:42"). The wording is the runtime's (`Intl`); a locale or zone the runtime does not
 * know is left out and the call retried. Returns `null` for a value that is not a finite time.
 */
export function formatMessageHeaderDate(
    value: Date | number | string,
    options: MessageDateOptions,
): { text: string; iso: string } | null {
    const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
    if (!Number.isFinite(time) || !Number.isFinite(options.now)) return null;
    const date = new Date(time);
    const locale = options.locale ?? documentLocale();
    const zone = options.timeZone;
    const at = wallClock(time, zone);
    const present = wallClock(options.now, zone);
    const today = at.year === present.year && at.month === present.month && at.day === present.day;
    const text = today
        ? `${dateFormatter(locale, zone, TIME).format(date)} · ${todayWord(locale)}`
        : dateFormatter(locale, zone, FULL).format(date);
    return { text, iso: date.toISOString() };
}

/**
 * Splits the header's actions into the buttons it draws and the rows of its "More" menu: the first
 * `visible` are buttons and the rest go in the menu, but when every action fits none is moved, and
 * at least one is always a button. A `visible` that is not a finite number is the default, 5.
 */
export function splitMessageActions<T>(
    actions: readonly T[],
    visible: number,
): { shown: T[]; more: T[] } {
    const count = Number.isFinite(visible)
        ? Math.max(1, Math.floor(visible))
        : MESSAGE_HEADER_VISIBLE_ACTIONS;
    if (actions.length <= count) return { shown: [...actions], more: [] };
    return { shown: actions.slice(0, count), more: actions.slice(count) };
}
