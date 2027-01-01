import type { ChatLabels } from '../labels/chat';
import { formatLabel } from '../labels/format';
import type { Presence } from './presence';
import { dateFormatter, wallClock } from '../calendar/wallClock';

/**
 * The framework-free rules of the chat family: the rows a stream draws (day dividers, the "new"
 * divider, groups of one author's messages), the words a row's time and a day divider print, the
 * names and descriptions a screen reader hears, the typing line, how a list of messages changed,
 * the announcer that says what arrived, where focus goes when its message leaves, and the two DOM
 * helpers the stream needs: the place a reader keeps across a load of older messages, and the tab
 * stops inside a message's sanitised body. Both component packages call these, so they group,
 * word and announce alike.
 */

/** A key: what a message or a conversation is told apart by, and what the events carry. */
export type ChatKey = string | number;

/** A moment, as a `Date`, epoch milliseconds or an ISO string. */
export type ChatMoment = Date | number | string;

/** Who wrote a message. `id` is compared with the stream's `me`. */
export interface ChatAuthor {
    id: ChatKey;
    name: string;
    initials?: string;
    src?: string | null;
}

/** One reaction on a message: the emoji, its spoken name, the count, whether it is the reader's. */
export interface ChatReaction {
    emoji: string;
    label: string;
    count: number;
    mine?: boolean;
}

/** A file a message carries, drawn as a `CommentAttachment`. */
export interface ChatAttachment {
    name: string;
    href: string;
    size?: number | null;
    previewUrl?: string | null;
    type?: string;
}

/** Where an own message stands. */
export type ChatDeliveryState = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

/** The message a reply quotes. */
export interface ChatQuote {
    key: ChatKey;
    author: string;
    text: string;
}

/** One message of a conversation, or a system line ("Ingrid added Ivo"). The caller's fields. */
export interface ChatMessageItem {
    key: ChatKey;
    /** `system` draws a line of what happened; a message when left out. */
    kind?: 'message' | 'system';
    /** The author, or for a system line the actor. */
    author?: ChatAuthor;
    /** When it was written. */
    date: ChatMoment;
    /** The body as sanitised HTML; the caller sanitises it. */
    html?: string;
    /** The body as plain text, drawn as text; also what a system line says after its actor. */
    text?: string;
    /** When it was edited; drawn as "(edited)". */
    edited?: ChatMoment;
    /** Draws "This message was deleted." in its place; its reactions and quote go. */
    deleted?: boolean;
    /** The message it answers. */
    replyTo?: ChatQuote;
    reactions?: ChatReaction[];
    attachments?: ChatAttachment[];
    /** An own message's delivery state. */
    state?: ChatDeliveryState;
    /** The ids of the people the message mentions; the reader's id there draws "Mentions you." */
    mentions?: ChatKey[];
}

/** The face of a conversation: a person, with an optional presence. */
export interface ChatFace {
    name: string;
    initials?: string;
    src?: string | null;
    presence?: Presence;
}

/** One conversation the list draws as a row. Every field is the caller's. */
export interface ChatConversationItem {
    key: ChatKey;
    name: string;
    /** A direct conversation, a group, or a named room (a conversation on a record is a room). */
    kind: 'direct' | 'group' | 'room';
    /** The other person (direct), or the people (group). */
    faces?: ChatFace[];
    /** A room's glyph, by the caller's own key; drawn through the `icon` slot. */
    icon?: string;
    /** The record a room is about, on a third line. */
    record?: string;
    /** The last message: its author, whether it is the reader's, its text and its date. */
    last?: { author?: string; own?: boolean; text: string; date: ChatMoment };
    unread?: number;
    mentions?: number;
    muted?: boolean;
    pinned?: boolean;
}

/** What the day words and a row's time need besides the moment. */
export interface ChatDateOptions {
    /** The present, in epoch milliseconds: it decides what "today" is. */
    now: number;
    /** BCP 47 tag. Left out: the document's `lang`, else the runtime's. */
    locale?: string;
    /** IANA zone the calendar day is read in. Left out: the runtime's. */
    timeZone?: string;
}

/** Within this distance of the bottom, in pixels, the stream follows new messages. */
export const CHAT_FOLLOW_THRESHOLD = 24;
/** The grouping window, in minutes, when the stream is given none. */
export const CHAT_GROUP_WITHIN = 5;
/** How long arrivals are collected before one sentence says them, in milliseconds. */
export const CHAT_BURST_MS = 1000;
/** The longest arriving text that is read out, in characters. */
export const CHAT_ANNOUNCE_LENGTH = 140;
/** A count over this reads "99+". */
export const CHAT_COUNT_LIMIT = 99;

const DAY_MS = 86_400_000;

/** The moment as epoch milliseconds, `NaN` when it does not parse. */
export function chatTime(value: ChatMoment | null | undefined): number {
    if (value === null || value === undefined) return Number.NaN;
    return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function documentLocale(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    return document.documentElement.lang || undefined;
}

/** Days between the calendar days of `time` and `now` in `zone`: 0 today, 1 yesterday. */
function daysBefore(time: number, now: number, zone: string | undefined): number {
    const a = wallClock(time, zone);
    const b = wallClock(now, zone);
    return Math.round(
        (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / DAY_MS,
    );
}

/** The calendar day of `time` in `zone`, as a string a divider is keyed by. */
export function chatDayKey(value: ChatMoment, timeZone?: string): string {
    const time = chatTime(value);
    if (!Number.isFinite(time)) return '';
    const at = wallClock(time, timeZone);
    return `${at.year}-${at.month}-${at.day}`;
}

/**
 * A day divider's words: "Today", "Yesterday", the weekday within the six days before ("Tuesday"),
 * then the short weekday, the day and the short month ("Tue 16 Dec"), with the year outside the
 * current year. `null` for a value that does not parse.
 */
export function formatChatDay(
    value: ChatMoment,
    options: ChatDateOptions,
    labels: Pick<ChatLabels, 'chatToday' | 'chatYesterday'>,
): { text: string; iso: string } | null {
    const time = chatTime(value);
    if (!Number.isFinite(time) || !Number.isFinite(options.now)) return null;
    const locale = options.locale ?? documentLocale();
    const zone = options.timeZone;
    const iso = new Date(time).toISOString();
    const days = daysBefore(time, options.now, zone);
    if (days === 0) return { text: labels.chatToday, iso };
    if (days === 1) return { text: labels.chatYesterday, iso };
    if (days > 1 && days < 7) {
        return { text: dateFormatter(locale, zone, { weekday: 'long' }).format(time), iso };
    }
    const sameYear = wallClock(time, zone).year === wallClock(options.now, zone).year;
    const format: Intl.DateTimeFormatOptions = sameYear
        ? { weekday: 'short', day: 'numeric', month: 'short' }
        : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
    return { text: dateFormatter(locale, zone, format).format(time), iso };
}

/**
 * A conversation row's time: the clock today ("09:41"), "Yesterday", the short weekday within the
 * six days before ("Tue"), then the day and the short month ("12 Dec"), with the year outside the
 * current year. `null` for a value that does not parse.
 */
export function formatChatRowTime(
    value: ChatMoment,
    options: ChatDateOptions,
    labels: Pick<ChatLabels, 'chatYesterday'>,
): { text: string; iso: string } | null {
    const time = chatTime(value);
    if (!Number.isFinite(time) || !Number.isFinite(options.now)) return null;
    const locale = options.locale ?? documentLocale();
    const zone = options.timeZone;
    const iso = new Date(time).toISOString();
    const days = daysBefore(time, options.now, zone);
    let format: Intl.DateTimeFormatOptions;
    if (days <= 0) format = { hour: '2-digit', minute: '2-digit' };
    else if (days === 1) return { text: labels.chatYesterday, iso };
    else if (days < 7) format = { weekday: 'short' };
    else if (wallClock(time, zone).year === wallClock(options.now, zone).year) {
        format = { day: 'numeric', month: 'short' };
    } else format = { day: 'numeric', month: 'short', year: 'numeric' };
    return { text: dateFormatter(locale, zone, format).format(time), iso };
}

/** A message's clock time ("09:41"), and its machine value. `null` when it does not parse. */
export function formatChatClock(
    value: ChatMoment,
    options: Omit<ChatDateOptions, 'now'>,
): { text: string; iso: string } | null {
    const time = chatTime(value);
    if (!Number.isFinite(time)) return null;
    const locale = options.locale ?? documentLocale();
    return {
        text: dateFormatter(locale, options.timeZone, {
            hour: '2-digit',
            minute: '2-digit',
        }).format(time),
        iso: new Date(time).toISOString(),
    };
}

/** One row a stream draws, in order. */
export type ChatRow =
    | { kind: 'day'; key: string; date: ChatMoment }
    | { kind: 'new'; key: string }
    | {
          kind: 'message';
          key: ChatKey;
          message: ChatMessageItem;
          /** The first row of its group: the face and the name are drawn. */
          first: boolean;
          /** The last row of its group. */
          last: boolean;
          own: boolean;
      }
    | { kind: 'system'; key: ChatKey; message: ChatMessageItem };

/** Whether two ids or keys name the same one: `7` and `'7'` do, as the streams read them. */
function sameKey(a: ChatKey | undefined | null, b: ChatKey | undefined | null): boolean {
    return (
        a !== undefined && a !== null && b !== undefined && b !== null && String(a) === String(b)
    );
}

/** What {@link chatGroups} needs besides the messages. */
export interface ChatGroupOptions {
    /** The reader's id: whose messages are own, and whose never draw the "new" divider. */
    me?: ChatKey;
    /** Minutes between two messages of one group, at most. Default {@link CHAT_GROUP_WITHIN}. */
    groupWithin?: number;
    /** The key of the last message the reader has seen; the "new" divider follows it. */
    lastSeen?: ChatKey | null;
    /** IANA zone the day dividers are read in. */
    timeZone?: string;
}

/**
 * The rows a stream draws for `messages` (oldest first): a day divider before the first message
 * of each calendar day, the "new" divider before the first message after `lastSeen` that someone
 * else wrote (none when `lastSeen` is not loaded), and each message marked as the first or the
 * last of its group. A group is one author's messages with nothing between them, each within
 * `groupWithin` minutes of the one before, never across a divider; a system line breaks it. Ids
 * and keys are compared as strings, so `7` and `'7'` are one.
 */
export function chatGroups(
    messages: readonly ChatMessageItem[],
    options: ChatGroupOptions = {},
): ChatRow[] {
    const within = Math.max(0, options.groupWithin ?? CHAT_GROUP_WITHIN) * 60_000;
    const seenAt =
        options.lastSeen === undefined || options.lastSeen === null
            ? -1
            : messages.findIndex((message) => sameKey(message.key, options.lastSeen));
    let newAt = -1;
    if (seenAt >= 0) {
        for (let index = seenAt + 1; index < messages.length; index += 1) {
            const message = messages[index]!;
            if (message.kind === 'system') continue;
            if (sameKey(message.author?.id, options.me)) continue;
            newAt = index;
            break;
        }
    }
    const rows: ChatRow[] = [];
    let day = '';
    let open: { row: Extract<ChatRow, { kind: 'message' }>; time: number } | null = null;
    const close = () => {
        if (open) open.row.last = true;
        open = null;
    };
    messages.forEach((message, index) => {
        const thisDay = chatDayKey(message.date, options.timeZone);
        if (thisDay !== day) {
            close();
            day = thisDay;
            rows.push({ kind: 'day', key: `day-${thisDay}`, date: message.date });
        }
        if (index === newAt) {
            close();
            rows.push({ kind: 'new', key: 'new' });
        }
        if (message.kind === 'system') {
            close();
            rows.push({ kind: 'system', key: message.key, message });
            return;
        }
        const time = chatTime(message.date);
        const author = message.author?.id;
        const before: { row: Extract<ChatRow, { kind: 'message' }>; time: number } | null = open;
        const joins =
            before !== null &&
            author !== undefined &&
            sameKey(before.row.message.author?.id, author) &&
            Number.isFinite(time) &&
            time >= before.time &&
            time - before.time <= within;
        if (!joins) close();
        const row: Extract<ChatRow, { kind: 'message' }> = {
            kind: 'message',
            key: message.key,
            message,
            first: !joins,
            last: false,
            own: sameKey(author, options.me),
        };
        rows.push(row);
        open = { row, time };
    });
    close();
    return rows;
}

/**
 * The keys of the messages that draw their delivery state: the reader's latest own message, and
 * every own message that is still sending or has failed. Ids are compared as strings.
 */
export function chatStateShown(
    messages: readonly ChatMessageItem[],
    me: ChatKey | undefined,
): Set<ChatKey> {
    const shown = new Set<ChatKey>();
    if (me === undefined) return shown;
    let latest: ChatKey | undefined;
    for (const message of messages) {
        if (message.kind === 'system' || !sameKey(message.author?.id, me)) continue;
        latest = message.key;
        if (message.state === 'sending' || message.state === 'failed') shown.add(message.key);
    }
    if (latest !== undefined) shown.add(latest);
    return shown;
}

/** A delivery state's word. */
export function chatStateText(
    state: ChatDeliveryState,
    labels: Pick<
        ChatLabels,
        'chatSending' | 'chatSent' | 'chatDelivered' | 'chatRead' | 'chatNotSent'
    >,
): string {
    switch (state) {
        case 'sending':
            return labels.chatSending;
        case 'sent':
            return labels.chatSent;
        case 'delivered':
            return labels.chatDelivered;
        case 'read':
            return labels.chatRead;
        default:
            return labels.chatNotSent;
    }
}

/** A count as a row prints it: "99+" above {@link CHAT_COUNT_LIMIT}. */
export function chatCountText(count: number, format: (value: number) => string = String): string {
    return count > CHAT_COUNT_LIMIT ? `${format(CHAT_COUNT_LIMIT)}+` : format(count);
}

/**
 * The preview line of a conversation row: the last message's author part ("Jonas: ", "You: ")
 * and its text. A row without `last` has none.
 */
export function chatPreview(
    conversation: ChatConversationItem,
    labels: Pick<ChatLabels, 'chatListAuthor' | 'chatListYou'>,
): { author: string; text: string } | null {
    const last = conversation.last;
    if (!last) return null;
    const author = last.own
        ? labels.chatListYou
        : last.author
          ? formatLabel(labels.chatListAuthor, { author: last.author })
          : '';
    return { author, text: last.text };
}

/**
 * A conversation row's name, its parts in a fixed order joined with a comma: the name (with the
 * presence word of a direct conversation's person), the kind of a room or group, the unread count,
 * the mentions, muted, the preview and the time. A part the row does not have is skipped.
 */
export function chatConversationName(
    conversation: ChatConversationItem,
    parts: { time: string; presence?: string },
    labels: ChatLabels,
): string {
    const out: string[] = [conversation.name];
    if (conversation.kind === 'direct' && parts.presence) out.push(parts.presence);
    if (conversation.kind === 'room') out.push(labels.chatListRoom);
    if (conversation.kind === 'group') out.push(labels.chatListGroup);
    if ((conversation.unread ?? 0) > 0) {
        out.push(formatLabel(labels.chatListUnread, { count: conversation.unread! }));
    }
    if ((conversation.mentions ?? 0) > 0) {
        out.push(formatLabel(labels.chatListMentions, { count: conversation.mentions! }));
    }
    if (conversation.muted) out.push(labels.chatListMuted);
    if (conversation.record) out.push(conversation.record);
    const preview = chatPreview(conversation, labels);
    if (preview) out.push(`${preview.author}${preview.text}`.trim());
    out.push(parts.time);
    return out.filter((part) => part.trim() !== '').join(', ');
}

/**
 * The text of a message for a screen reader and a quote: its plain text, or its HTML with the
 * tags taken out and the whitespace folded. A document parser reads the HTML where there is one.
 */
export function chatPlainText(message: Pick<ChatMessageItem, 'html' | 'text'>): string {
    if (message.text !== undefined) return message.text.replace(/\s+/g, ' ').trim();
    const html = message.html ?? '';
    if (html === '') return '';
    if (typeof DOMParser !== 'undefined') {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
    }
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** `text` cut at `length` characters, with an ellipsis when it was cut. */
export function chatCut(text: string, length = CHAT_ANNOUNCE_LENGTH): string {
    const chars = Array.from(text);
    return chars.length <= length ? text : `${chars.slice(0, length).join('').trimEnd()}…`;
}

/** The typing line for the names given: one, two, or several. Empty for none. */
export function chatTypingText(
    names: readonly string[],
    labels: Pick<ChatLabels, 'chatTypingOne' | 'chatTypingTwo' | 'chatTypingMany'>,
): string {
    if (names.length === 0) return '';
    if (names.length === 1) return formatLabel(labels.chatTypingOne, { name: names[0]! });
    if (names.length === 2) {
        return formatLabel(labels.chatTypingTwo, { first: names[0]!, second: names[1]! });
    }
    return labels.chatTypingMany;
}

/** A reaction chip's name: the emoji's spoken name, the count, and what a press does. */
export function chatReactionName(
    reaction: ChatReaction,
    labels: Pick<ChatLabels, 'chatReaction' | 'chatReactionMine'>,
    format: (value: number) => string = String,
): string {
    return formatLabel(reaction.mine ? labels.chatReactionMine : labels.chatReaction, {
        emoji: reaction.label,
        count: format(reaction.count),
    });
}

/**
 * A message's description: the divider words before it ("Today", "New"), "edited" with when, its
 * delivery state, and its reactions' count. Parts it does not have are skipped.
 */
export function chatMessageDescription(
    message: ChatMessageItem,
    parts: { before?: readonly string[]; edited?: string; state?: string },
    labels: Pick<ChatLabels, 'chatEditedAt' | 'chatReactions'>,
): string {
    const out = [...(parts.before ?? [])];
    if (parts.edited) out.push(formatLabel(labels.chatEditedAt, { time: parts.edited }));
    if (parts.state) out.push(parts.state);
    const reactions = message.deleted ? [] : (message.reactions ?? []);
    const count = reactions.reduce((sum, reaction) => sum + Math.max(0, reaction.count), 0);
    if (count > 0) out.push(formatLabel(labels.chatReactions, { count }));
    return out.filter((part) => part.trim() !== '').join(', ');
}

/** Whether the scroller's bottom is within `threshold` pixels. */
export function chatAtBottom(
    scroller: { scrollTop: number; scrollHeight: number; clientHeight: number },
    threshold = CHAT_FOLLOW_THRESHOLD,
): boolean {
    return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= threshold;
}

/** How a list of messages changed: rows put before the first, after the last, or neither. */
export interface ChatListChange {
    /** The messages put before the first one there was. */
    prepended: number;
    /** The messages put after the last one there was. */
    appended: ChatKey[];
    /** Neither: a different conversation, or rows taken out or moved. */
    replaced: boolean;
}

/**
 * How `after` differs from `before`: messages put before the first (older ones loaded) and after
 * the last (new ones arrived), with the rows in between in the same order, or `replaced` when the
 * two do not line up that way. A message taken out of the middle is not a replacement: the rest
 * are compared without it. From an empty list, the messages are a replacement (a conversation
 * loaded) unless `emptyShown` says the empty list was drawn as a conversation of its own, whose
 * first messages then arrive.
 */
export function chatListChange(
    before: readonly ChatKey[],
    after: readonly ChatKey[],
    options: { emptyShown?: boolean } = {},
): ChatListChange {
    if (before.length === 0) {
        const arrived = options.emptyShown === true;
        return { prepended: 0, appended: [...after], replaced: !arrived && after.length > 0 };
    }
    const kept = new Set(after);
    const survivors = before.filter((key) => kept.has(key));
    if (survivors.length === 0) return { prepended: 0, appended: [], replaced: true };
    const start = after.indexOf(survivors[0]!);
    for (let index = 0; index < survivors.length; index += 1) {
        if (after[start + index] !== survivors[index]) {
            // Moved rows: compare the order the survivors are in.
            const order = after.filter((key) => survivors.includes(key));
            if (order.some((key, at) => key !== survivors[at])) {
                return { prepended: 0, appended: [], replaced: true };
            }
            break;
        }
    }
    const lastAt = after.indexOf(survivors[survivors.length - 1]!);
    return { prepended: start, appended: after.slice(lastAt + 1), replaced: false };
}

/**
 * Where focus goes when the message that held it, `key`, is no longer drawn: the next message
 * that was after it, else the one before it, else `undefined` (the composer's turn). `key` itself
 * while it is still there.
 */
export function chatRefocus(
    before: readonly ChatKey[],
    after: readonly ChatKey[],
    key: ChatKey,
): ChatKey | undefined {
    const now = new Set(after);
    if (now.has(key)) return key;
    const at = before.indexOf(key);
    if (at < 0) return after[after.length - 1];
    for (let index = at + 1; index < before.length; index += 1) {
        if (now.has(before[index]!)) return before[index];
    }
    for (let index = at - 1; index >= 0; index -= 1) {
        if (now.has(before[index]!)) return before[index];
    }
    return undefined;
}

/** What the announcer is told about one message that arrived. */
export interface ChatArrival {
    author: string;
    text: string;
    mentionsMe: boolean;
}

/**
 * The sentence for a burst of arrivals from others: away from the bottom, the count alone; at the
 * bottom, one message's author and text (cut, "Mentions you." first when it names the reader), or
 * the count and who wrote them. Empty for none.
 */
export function chatArrivalSentence(
    arrivals: readonly ChatArrival[],
    atBottom: boolean,
    labels: Pick<
        ChatLabels,
        'chatArrivedOne' | 'chatArrivedMany' | 'chatArrivedBelow' | 'chatMentionsYou'
    >,
    locale?: string,
): string {
    if (arrivals.length === 0) return '';
    if (!atBottom) return formatLabel(labels.chatArrivedBelow, { count: arrivals.length });
    if (arrivals.length === 1) {
        const one = arrivals[0]!;
        const said = formatLabel(labels.chatArrivedOne, {
            author: one.author,
            text: chatCut(one.text),
        });
        return one.mentionsMe ? `${labels.chatMentionsYou} ${said}` : said;
    }
    const names = [...new Set(arrivals.map((arrival) => arrival.author))];
    let joined: string;
    try {
        joined = new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);
    } catch {
        joined = names.join(', ');
    }
    return formatLabel(labels.chatArrivedMany, { count: arrivals.length, names: joined });
}

/** The announcer a stream keeps: arrivals collected for a burst, then said once. */
export interface ChatAnnouncer {
    /** Adds arrivals; `atBottom` is the reader's place when they arrived. */
    add(arrivals: readonly ChatArrival[], atBottom: boolean): void;
    /** Says `text` at once, after anything waiting, in one sentence with it. */
    now(text: string): void;
    /** Drops what waits and the timer: another conversation is drawn. The announcer goes on. */
    reset(): void;
    /** Drops what waits and the timer. */
    dispose(): void;
}

/**
 * An announcer that collects arrivals for `waitMs` (default {@link CHAT_BURST_MS}) and then calls
 * `say` once with {@link chatArrivalSentence}. `now` says a sentence at once, joined to a burst
 * still waiting, so `say` is called once. The reader's place is the one when the first of
 * the burst arrived. `sentence` builds the words, so the labels stay the caller's.
 */
export function createChatAnnouncer(options: {
    say: (text: string) => void;
    sentence: (arrivals: readonly ChatArrival[], atBottom: boolean) => string;
    waitMs?: number;
}): ChatAnnouncer {
    let waiting: ChatArrival[] = [];
    let bottom = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const take = () => {
        timer = undefined;
        const text = options.sentence(waiting, bottom);
        waiting = [];
        return text;
    };
    const flush = () => {
        const text = take();
        if (text !== '') options.say(text);
    };
    const drop = () => {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        waiting = [];
    };
    return {
        add(arrivals, atBottom) {
            if (arrivals.length === 0) return;
            if (waiting.length === 0) bottom = atBottom;
            waiting.push(...arrivals);
            timer ??= setTimeout(flush, options.waitMs ?? CHAT_BURST_MS);
        },
        now(text) {
            let burst = '';
            if (timer !== undefined) {
                clearTimeout(timer);
                burst = take();
            }
            // One write: the status a stream keeps shows one sentence, so a second one in the same
            // tick would replace the burst before it was read.
            const joined = [burst, text].filter((part) => part !== '').join(' ');
            if (joined !== '') options.say(joined);
        },
        reset: drop,
        dispose: drop,
    };
}

/** The place a reader keeps: the message at the top of the view and its offset from the top. */
export interface ChatAnchor {
    key: string;
    offset: number;
}

/**
 * The first element marked `[data-chat-key]` whose bottom is below the scroller's top, and its
 * offset from that top, read before older messages are put above it. `null` when there is none.
 */
export function captureChatAnchor(scroller: HTMLElement): ChatAnchor | null {
    const top = scroller.getBoundingClientRect().top;
    for (const element of scroller.querySelectorAll<HTMLElement>('[data-chat-key]')) {
        const box = element.getBoundingClientRect();
        if (box.bottom > top) {
            return { key: element.dataset.chatKey ?? '', offset: box.top - top };
        }
    }
    return null;
}

/** Scrolls so the anchor's element is again `offset` from the scroller's top. */
export function restoreChatAnchor(scroller: HTMLElement, anchor: ChatAnchor | null): void {
    if (!anchor) return;
    const element = Array.from(scroller.querySelectorAll<HTMLElement>('[data-chat-key]')).find(
        (item) => item.dataset.chatKey === anchor.key,
    );
    if (!element) return;
    const now = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += now - anchor.offset;
}

const BODY_STOPS = 'a[href], area[href], button, input, select, textarea, [tabindex]';

/**
 * Takes the controls inside a sanitised body out of the tab order (`tabbable` false) or gives them
 * back (true). Only the focused message's controls are tab stops: a body's links would otherwise
 * make every message a stop. An element that had a `tabindex` of its own gets it back.
 */
export function chatBodyTabStops(body: Element, tabbable: boolean): void {
    for (const element of body.querySelectorAll<HTMLElement>(BODY_STOPS)) {
        if (tabbable) {
            const own = element.getAttribute('data-chat-tabindex');
            if (own === null) continue;
            if (own === '') element.removeAttribute('tabindex');
            else element.setAttribute('tabindex', own);
            element.removeAttribute('data-chat-tabindex');
        } else {
            if (!element.hasAttribute('data-chat-tabindex')) {
                element.setAttribute('data-chat-tabindex', element.getAttribute('tabindex') ?? '');
            }
            element.setAttribute('tabindex', '-1');
        }
    }
}
