import { headSelection, type SelectionKey } from '../dataTable/selection';
import type { MessageListLabels } from '../labels/message-list';
import { formatLabel } from '../labels/format';
import { dateFormatter, wallClock } from '../calendar/wallClock';

/**
 * The framework-free rules of the message list: the date a row prints, the row a key moves to,
 * the range Shift checks, what the selection bar and the head's box draw, a row's accessible name,
 * and whether new rows were appended. Pure: every function returns a new value and writes nothing.
 */

/** One message the list draws as a row. Every field is the caller's; the list writes none. */
export interface MessageListItem {
    /** The row's key: what `active`, `selected` and the events carry. */
    key: SelectionKey;
    /** The first line's name: the sender, or in a folder of sent messages the recipients. */
    sender: string;
    /** The subject, on the second line. */
    subject: string;
    /** One line of the message, after the subject; the row's description for a screen reader. */
    preview?: string;
    /** When the message arrived, as a `Date`, epoch milliseconds or an ISO string. */
    date: Date | number | string;
    /** Draws the unread dot, the bold sender and subject, and the date in the full ink. */
    unread?: boolean;
    /** Draws the flag star. */
    flagged?: boolean;
    /** The number of attachments; 0 or absent draws no clip. */
    attachments?: number;
    /** Draws the answered or the forwarded arrow. */
    reply?: 'answered' | 'forwarded';
    /** The messages in the thread; drawn as a count when above 1. */
    threadCount?: number;
    /** A picture or initials, read only when the list's `faces` is on. */
    face?: { src?: string | null; initials?: string };
}

/** What {@link formatMessageDate} needs besides the moment it prints. */
export interface MessageDateOptions {
    /** The present, in epoch milliseconds: it decides what "today" and "this year" are. */
    now: number;
    /**
     * BCP 47 tag. Left out: the document's `lang` where there is a document and it is set, else
     * the runtime's.
     */
    locale?: string;
    /** IANA zone the calendar day is read in. Left out: the runtime's. */
    timeZone?: string;
}

/** A row's time for "today": two-digit hours and minutes. */
const TODAY: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
/** A row's date in the current calendar year: the day and a short month. */
const THIS_YEAR: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
/** A row's date in another year: the day, a short month and the year. */
const OTHER_YEAR: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

/** The document's `lang` where there is one and it is set. */
function documentLocale(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    return document.documentElement.lang || undefined;
}

/**
 * The text a message row prints for its date, and the machine value for its `datetime`. On the
 * calendar day of `now` in `timeZone` it is the time ("09:42"), in the same calendar year the day
 * and a short month ("17 Dec"), and otherwise the day, a short month and the year ("31 Dec 2025");
 * a future date follows the same rule. The wording is the runtime's (`Intl.DateTimeFormat`). A
 * locale or a zone the runtime does not know is left out and the call retried, so neither throws.
 * Returns `null` for a value that does not parse to a finite time.
 */
export function formatMessageDate(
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
    const format =
        at.year === present.year && at.month === present.month && at.day === present.day
            ? TODAY
            : at.year === present.year
              ? THIS_YEAR
              : OTHER_YEAR;
    return { text: dateFormatter(locale, zone, format).format(date), iso: date.toISOString() };
}

/** The keys that move the active row. */
export type MessageListKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End' | 'PageDown' | 'PageUp';

/**
 * The index of the row a key makes active, or `undefined` when the key moves nothing (any other
 * key, or no rows). `index` is the active row's, or -1 for none. The keys clamp at both ends, as
 * every listbox does: ArrowDown and ArrowUp by one, Home and End to the ends, PageDown and PageUp
 * by `pageRows` (at least one). With no active row ArrowDown and PageDown go to the first row,
 * ArrowUp and PageUp to the last.
 */
export function messageListKeyTarget(
    key: string,
    index: number,
    count: number,
    pageRows: number,
): number | undefined {
    if (count <= 0) return undefined;
    const last = count - 1;
    const none = index < 0;
    const from = Math.min(index, last);
    const page = Math.max(1, Math.floor(pageRows) || 1);
    switch (key as MessageListKey) {
        case 'ArrowDown':
            return none ? 0 : Math.min(from + 1, last);
        case 'ArrowUp':
            return none ? last : Math.max(from - 1, 0);
        case 'Home':
            return 0;
        case 'End':
            return last;
        case 'PageDown':
            return none ? 0 : Math.min(from + page, last);
        case 'PageUp':
            return none ? last : Math.max(from - page, 0);
        default:
            return undefined;
    }
}

/**
 * The selection Shift asks for: `base` as it is, in its order, then every loaded key from
 * `anchor` to `target` (in row order, either direction, both ends included) that `base` does not
 * hold. The range is derived from the anchor each time, never accumulated, so moving back from a
 * longer range drops what it had added. With no anchor, or one that is not loaded, the range is
 * the target alone.
 */
export function messageRangeSelection(
    base: readonly SelectionKey[],
    loaded: readonly SelectionKey[],
    anchor: SelectionKey | null,
    target: SelectionKey,
): SelectionKey[] {
    const from = anchor === null ? -1 : loaded.indexOf(anchor);
    const to = loaded.indexOf(target);
    const range =
        from < 0 || to < 0 ? [target] : loaded.slice(Math.min(from, to), Math.max(from, to) + 1);
    const result = [...base];
    const held = new Set(base);
    for (const key of range) {
        if (!held.has(key)) {
            held.add(key);
            result.push(key);
        }
    }
    return result;
}

/**
 * What the head draws for the loaded rows and the checked keys: whether the selection bar
 * replaces the head (`open`, while anything is checked), the count it names (every checked key,
 * loaded or not), the head box's state (the data table's {@link headSelection}), and whether the
 * caller's note under the bar is drawn: only while every loaded row is checked and more exist
 * than are loaded (`hasMore`, or a `total` above the loaded count).
 */
export function messageSelectionBar(
    loaded: readonly SelectionKey[],
    selected: readonly SelectionKey[],
    end: { hasMore?: boolean; total?: number },
): {
    open: boolean;
    count: number;
    head: { checked: boolean | 'indeterminate'; disabled: boolean };
    note: boolean;
} {
    const head = headSelection(loaded, selected);
    const more = end.hasMore === true || (end.total !== undefined && end.total > loaded.length);
    return {
        open: selected.length > 0,
        count: selected.length,
        head,
        note: head.checked === true && more,
    };
}

/**
 * A row's accessible name, its parts in a fixed order and joined with a comma: Unread, Flagged,
 * the sender, the subject, the date's text, the attachments, Answered or Forwarded, and the thread
 * (only above 1). A part the message does not have is skipped. The preview is never in the name:
 * it is the row's description.
 */
export function messageRowName(
    item: MessageListItem,
    dateText: string,
    labels: MessageListLabels,
): string {
    const parts: string[] = [];
    if (item.unread) parts.push(labels.messageListUnread);
    if (item.flagged) parts.push(labels.messageListFlagged);
    parts.push(item.sender, item.subject, dateText);
    if (item.attachments !== undefined && item.attachments > 0) {
        parts.push(formatLabel(labels.messageListAttachments, { count: item.attachments }));
    }
    if (item.reply === 'answered') parts.push(labels.messageListAnswered);
    if (item.reply === 'forwarded') parts.push(labels.messageListForwarded);
    if (item.threadCount !== undefined && item.threadCount > 1) {
        parts.push(formatLabel(labels.messageListThread, { count: item.threadCount }));
    }
    return parts.filter((part) => part.trim() !== '').join(', ');
}

/**
 * Whether `after` is `before` with rows added at its end: it starts with every key of `before`,
 * in order, and `before` is not empty. An append keeps the scroll position; anything else is a
 * new list.
 */
export function isAppendedList(
    before: readonly SelectionKey[],
    after: readonly SelectionKey[],
): boolean {
    if (before.length === 0 || after.length < before.length) return false;
    return before.every((key, index) => after[index] === key);
}

/**
 * A label template split round one placeholder, so the value can be drawn in its own element (a
 * bold number): `before`, the value, `after`. Other placeholders stay as written. A template that
 * does not name the placeholder is all `before`, and the value is not drawn.
 */
export function labelParts(
    template: string,
    name: string,
    value: string,
): { before: string; value: string; after: string } {
    const mark = `{${name}}`;
    const at = template.indexOf(mark);
    if (at < 0) return { before: template, value: '', after: '' };
    return {
        before: template.slice(0, at),
        value,
        after: template.slice(at + mark.length),
    };
}

/** The list's own width, in pixels, under which the selection slot is told it is narrow. */
export const MESSAGE_LIST_NARROW = 400;

/** The skeleton rows a first load draws on the server and before the list is measured. */
export const MESSAGE_LIST_SKELETON_ROWS = 8;
