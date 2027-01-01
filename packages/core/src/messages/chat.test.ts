import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    captureChatAnchor,
    chatArrivalSentence,
    chatAtBottom,
    chatBodyTabStops,
    chatConversationName,
    chatCountText,
    chatCut,
    chatGroups,
    chatListChange,
    chatMessageDescription,
    chatPlainText,
    chatPreview,
    chatReactionName,
    chatRefocus,
    chatStateShown,
    chatStateText,
    chatTypingText,
    createChatAnnouncer,
    formatChatClock,
    formatChatDay,
    formatChatRowTime,
    restoreChatAnchor,
    type ChatConversationItem,
    type ChatMessageItem,
} from './chat';
import { CHAT_LABELS } from '../labels/chat';

const NOW = Date.parse('2026-12-18T10:00:00Z'); // a Friday
const berlin = { now: NOW, locale: 'en-GB', timeZone: 'Europe/Berlin' };
const jonas = { id: 'jonas', name: 'Jonas Brecht' };
const nora = { id: 'nora', name: 'Nora Feld' };

const message = (
    key: string,
    at: string,
    author = jonas,
    extra: Partial<ChatMessageItem> = {},
): ChatMessageItem => ({ key, date: at, author, text: key, ...extra });

describe('formatChatDay', () => {
    it('words today, yesterday, a weekday in the week, then a date', () => {
        const day = (at: string) => formatChatDay(at, berlin, CHAT_LABELS)?.text;
        expect(day('2026-12-18T08:00:00Z')).toBe('Today');
        expect(day('2026-12-17T08:00:00Z')).toBe('Yesterday');
        expect(day('2026-12-15T08:00:00Z')).toBe('Tuesday');
        expect(day('2026-12-08T08:00:00Z')).toBe('Tue 8 Dec');
        expect(day('2025-12-16T08:00:00Z')).toBe('Tue, 16 Dec 2025');
    });

    it('reads the day in the zone, and refuses a value that does not parse', () => {
        expect(formatChatDay('2026-12-17T23:30:00Z', berlin, CHAT_LABELS)?.text).toBe('Today');
        expect(formatChatDay('nonsense', berlin, CHAT_LABELS)).toBeNull();
    });
});

describe('formatChatRowTime', () => {
    it('prints a clock today, then yesterday, a short weekday and a date', () => {
        const at = (value: string) => formatChatRowTime(value, berlin, CHAT_LABELS)?.text;
        expect(at('2026-12-18T08:41:00Z')).toBe('09:41');
        expect(at('2026-12-17T08:00:00Z')).toBe('Yesterday');
        expect(at('2026-12-15T08:00:00Z')).toBe('Tue');
        expect(at('2026-12-11T08:00:00Z')).toBe('11 Dec');
        expect(at('2025-12-12T08:00:00Z')).toBe('12 Dec 2025');
    });

    it('formats a message clock', () => {
        expect(formatChatClock('2026-12-18T08:41:00Z', berlin)?.text).toBe('09:41');
    });
});

describe('chatGroups', () => {
    it('groups one author within the window and breaks at a gap, a system line and a day', () => {
        const rows = chatGroups(
            [
                message('a', '2026-12-17T08:00:00Z'),
                message('b', '2026-12-18T08:00:00Z'),
                message('c', '2026-12-18T08:04:00Z'),
                message('d', '2026-12-18T08:10:00Z'),
                { key: 's', kind: 'system', date: '2026-12-18T08:11:00Z', text: 'added Ivo' },
                message('e', '2026-12-18T08:12:00Z'),
            ],
            { timeZone: 'Europe/Berlin' },
        );
        expect(
            rows.map((row) =>
                row.kind === 'message' ? `${row.key}${row.first ? '*' : ''}` : row.kind,
            ),
        ).toEqual(['day', 'a*', 'day', 'b*', 'c', 'd*', 'system', 'e*']);
        const last = rows.filter((row) => row.kind === 'message' && row.last).map((row) => row.key);
        expect(last).toEqual(['a', 'c', 'd', 'e']);
    });

    it('never joins two authors, and takes the window from groupWithin', () => {
        const rows = chatGroups(
            [
                message('a', '2026-12-18T08:00:00Z'),
                message('b', '2026-12-18T08:00:30Z', nora),
                message('c', '2026-12-18T08:01:00Z', nora),
                message('d', '2026-12-18T08:03:00Z', nora),
            ],
            { groupWithin: 1, me: 'nora' },
        );
        const firsts = rows.flatMap((row) =>
            row.kind === 'message' && row.first ? [row.key] : [],
        );
        expect(firsts).toEqual(['a', 'b', 'd']);
        expect(rows.filter((row) => row.kind === 'message' && row.own).length).toBe(3);
    });

    it('puts the new divider before the first message from someone else after lastSeen', () => {
        const rows = chatGroups(
            [
                message('a', '2026-12-18T08:00:00Z'),
                message('b', '2026-12-18T08:01:00Z', nora),
                message('c', '2026-12-18T08:02:00Z'),
                message('d', '2026-12-18T08:03:00Z'),
            ],
            { lastSeen: 'a', me: 'nora' },
        );
        expect(rows.map((row) => (row.kind === 'message' ? row.key : row.kind))).toEqual([
            'day',
            'a',
            'b',
            'new',
            'c',
            'd',
        ]);
        expect(rows.find((row) => row.key === 'c')).toMatchObject({ first: true });
    });

    it('draws no new divider without a loaded lastSeen, or with nothing after it', () => {
        const messages = [message('a', '2026-12-18T08:00:00Z')];
        expect(chatGroups(messages, { lastSeen: 'gone' }).some((row) => row.kind === 'new')).toBe(
            false,
        );
        expect(chatGroups(messages, { lastSeen: 'a' }).some((row) => row.kind === 'new')).toBe(
            false,
        );
    });

    it('reads an id or a key given as a number as the same one written as a string', () => {
        const seven = { id: '7', name: 'Nora Feld' };
        const rows = chatGroups(
            [
                { key: 1, date: '2026-12-18T08:00:00Z', author: { id: 7, name: 'Nora Feld' } },
                message('b', '2026-12-18T08:01:00Z', seven),
                message('c', '2026-12-18T08:02:00Z'),
            ],
            { me: 7, lastSeen: '1' },
        );
        expect(
            rows.map((row) =>
                row.kind === 'message'
                    ? `${row.key}${row.first ? '*' : ''}${row.own ? 'o' : ''}`
                    : row.kind,
            ),
        ).toEqual(['day', '1*o', 'bo', 'new', 'c*']);
    });
});

describe('chatStateShown and chatStateText', () => {
    it('shows the latest own message and any sending or failed one', () => {
        const shown = chatStateShown(
            [
                message('a', '2026-12-18T08:00:00Z', nora, { state: 'failed' }),
                message('b', '2026-12-18T08:01:00Z', nora, { state: 'read' }),
                message('c', '2026-12-18T08:02:00Z', nora, { state: 'delivered' }),
                message('d', '2026-12-18T08:03:00Z'),
            ],
            'nora',
        );
        expect([...shown].sort()).toEqual(['a', 'c']);
        expect(chatStateShown([], undefined).size).toBe(0);
        // An id given as a number matches the same id written as a string, as the streams read it.
        const numbered = chatStateShown(
            [message('a', '2026-12-18T08:00:00Z', { id: '7', name: 'Nora Feld' })],
            7,
        );
        expect([...numbered]).toEqual(['a']);
        expect(chatStateText('read', CHAT_LABELS)).toBe('Read');
        expect(chatStateText('failed', CHAT_LABELS)).toBe('Not sent.');
    });
});

describe('the conversation row', () => {
    const room: ChatConversationItem = {
        key: 'team',
        name: 'Workshop team',
        kind: 'room',
        unread: 4,
        mentions: 1,
        last: { author: 'Jonas', text: 'The truing stand is free again', date: NOW },
    };

    it('writes the preview with the author, or You for the reader', () => {
        expect(chatPreview(room, CHAT_LABELS)).toEqual({
            author: 'Jonas: ',
            text: 'The truing stand is free again',
        });
        expect(
            chatPreview({ ...room, last: { ...room.last!, own: true } }, CHAT_LABELS)?.author,
        ).toBe('You: ');
        expect(chatPreview({ ...room, last: undefined }, CHAT_LABELS)).toBeNull();
    });

    it('names a row in the fixed order', () => {
        expect(chatConversationName(room, { time: '09:41' }, CHAT_LABELS)).toBe(
            'Workshop team, room, 4 unread, Mentions: 1, Jonas: The truing stand is free again, 09:41',
        );
        expect(
            chatConversationName(
                { key: 'm', name: 'Mara Linden', kind: 'direct', muted: true },
                { time: 'Tue', presence: 'Available' },
                CHAT_LABELS,
            ),
        ).toBe('Mara Linden, Available, muted, Tue');
    });

    it('caps a count at 99+', () => {
        expect(chatCountText(4)).toBe('4');
        expect(chatCountText(100)).toBe('99+');
    });
});

describe('words', () => {
    it('reads plain text from HTML and cuts a long one', () => {
        expect(chatPlainText({ html: '<p>Hi <b>there</b></p> <p>you</p>' })).toBe('Hi there you');
        expect(chatPlainText({ text: '  a\n b ' })).toBe('a b');
        expect(chatCut('x'.repeat(150)).length).toBe(141);
        expect(chatCut('short')).toBe('short');
    });

    it('words the typing line for one, two and several', () => {
        expect(chatTypingText([], CHAT_LABELS)).toBe('');
        expect(chatTypingText(['Ingrid'], CHAT_LABELS)).toBe('Ingrid is typing…');
        expect(chatTypingText(['Ingrid', 'Pavel'], CHAT_LABELS)).toBe(
            'Ingrid and Pavel are typing…',
        );
        expect(chatTypingText(['a', 'b', 'c'], CHAT_LABELS)).toBe('Several people are typing…');
    });

    it('names a reaction chip by whether it is the reader’s', () => {
        const thumbs = { emoji: '👍', label: 'Thumbs up', count: 2 };
        expect(chatReactionName({ ...thumbs, mine: true }, CHAT_LABELS)).toBe(
            'Thumbs up, 2, including you. Remove your reaction',
        );
        expect(chatReactionName(thumbs, CHAT_LABELS)).toBe('Thumbs up, 2. Add your reaction');
    });

    it('describes a message with its dividers, edit, state and reactions', () => {
        expect(
            chatMessageDescription(
                message('a', '2026-12-18T08:00:00Z', jonas, {
                    reactions: [
                        { emoji: '👍', label: 'Thumbs up', count: 2 },
                        { emoji: '🎉', label: 'Party', count: 1 },
                    ],
                }),
                { before: ['Today', 'New'], edited: '09:40', state: 'Read' },
                CHAT_LABELS,
            ),
        ).toBe('Today, New, edited 09:40, Read, Reactions: 3');
    });
});

describe('scrolling', () => {
    it('reads the bottom within the threshold', () => {
        expect(chatAtBottom({ scrollTop: 476, scrollHeight: 1000, clientHeight: 500 })).toBe(true);
        expect(chatAtBottom({ scrollTop: 470, scrollHeight: 1000, clientHeight: 500 })).toBe(false);
    });

    it('tells a prepend, an append and a replacement apart', () => {
        expect(chatListChange(['c', 'd'], ['a', 'b', 'c', 'd'])).toEqual({
            prepended: 2,
            appended: [],
            replaced: false,
        });
        expect(chatListChange(['c', 'd'], ['c', 'd', 'e'])).toEqual({
            prepended: 0,
            appended: ['e'],
            replaced: false,
        });
        expect(chatListChange(['c', 'd', 'e'], ['c', 'e', 'f']).appended).toEqual(['f']);
        expect(chatListChange(['c', 'd'], ['x', 'y']).replaced).toBe(true);
        expect(chatListChange(['c', 'd'], ['d', 'c']).replaced).toBe(true);
        expect(chatListChange([], ['a']).replaced).toBe(true);
    });

    it('takes the first message of a conversation drawn empty as an arrival', () => {
        expect(chatListChange([], ['a'], { emptyShown: true })).toEqual({
            prepended: 0,
            appended: ['a'],
            replaced: false,
        });
        expect(chatListChange([], [], { emptyShown: true }).replaced).toBe(false);
    });

    it('hands focus to the next message, else the one before, else nothing', () => {
        expect(chatRefocus(['a', 'b', 'c'], ['a', 'c'], 'b')).toBe('c');
        expect(chatRefocus(['a', 'b', 'c'], ['a', 'b'], 'c')).toBe('b');
        expect(chatRefocus(['a'], [], 'a')).toBeUndefined();
        expect(chatRefocus(['a', 'b'], ['a', 'b'], 'b')).toBe('b');
    });

    it('keeps the anchor’s offset across a prepend', () => {
        const scroller = document.createElement('div');
        const first = document.createElement('div');
        first.dataset.chatKey = 'b';
        scroller.append(first);
        let firstTop = 40;
        scroller.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
        first.getBoundingClientRect = () => ({ top: firstTop, bottom: firstTop + 20 }) as DOMRect;
        const anchor = captureChatAnchor(scroller);
        expect(anchor).toEqual({ key: 'b', offset: 40 });
        firstTop = 340; // 300px of older messages went in above it
        restoreChatAnchor(scroller, anchor);
        expect(scroller.scrollTop).toBe(300);
    });
});

describe('announcements', () => {
    afterEach(() => vi.useRealTimers());
    const one = {
        author: 'Jonas Brecht',
        text: 'Can you take W-1043 after lunch?',
        mentionsMe: false,
    };

    it('words one, several, below and a mention', () => {
        expect(chatArrivalSentence([one], true, CHAT_LABELS)).toBe(
            'Jonas Brecht: Can you take W-1043 after lunch?',
        );
        expect(chatArrivalSentence([{ ...one, mentionsMe: true }], true, CHAT_LABELS)).toBe(
            'Mentions you. Jonas Brecht: Can you take W-1043 after lunch?',
        );
        expect(
            chatArrivalSentence(
                [one, { ...one, author: 'Pavel Idris' }, one],
                true,
                CHAT_LABELS,
                'en',
            ),
        ).toBe('New messages: 3, from Jonas Brecht and Pavel Idris');
        expect(chatArrivalSentence([one, one], false, CHAT_LABELS)).toBe('New messages below: 2');
        expect(chatArrivalSentence([], true, CHAT_LABELS)).toBe('');
    });

    it('collects a burst for a second and says it once', () => {
        vi.useFakeTimers();
        const said: string[] = [];
        const announcer = createChatAnnouncer({
            say: (text) => said.push(text),
            sentence: (arrivals, atBottom) => chatArrivalSentence(arrivals, atBottom, CHAT_LABELS),
        });
        announcer.add([one], true);
        announcer.add([{ ...one, author: 'Pavel Idris' }], false);
        expect(said).toEqual([]);
        vi.advanceTimersByTime(1000);
        expect(said).toEqual(['New messages: 2, from Jonas Brecht and Pavel Idris']);
        announcer.add([one], true);
        announcer.now('Your message was not sent.');
        // One sentence: a second write in the same tick would replace the first in the status.
        expect(said.slice(1)).toEqual([
            'Jonas Brecht: Can you take W-1043 after lunch? Your message was not sent.',
        ]);
        announcer.add([one], true);
        announcer.reset();
        vi.advanceTimersByTime(2000);
        announcer.now('');
        expect(said).toHaveLength(2);
        announcer.add([one], true);
        announcer.dispose();
        vi.advanceTimersByTime(2000);
        expect(said).toHaveLength(2);
    });
});

describe('chatBodyTabStops', () => {
    it('takes a body’s controls out of the tab order and gives them back', () => {
        const body = document.createElement('div');
        body.innerHTML = '<a href="#x">one</a><span tabindex="0">two</span><b>three</b>';
        chatBodyTabStops(body, false);
        expect(body.querySelector('a')!.getAttribute('tabindex')).toBe('-1');
        expect(body.querySelector('span')!.getAttribute('tabindex')).toBe('-1');
        chatBodyTabStops(body, false);
        chatBodyTabStops(body, true);
        expect(body.querySelector('a')!.hasAttribute('tabindex')).toBe(false);
        expect(body.querySelector('span')!.getAttribute('tabindex')).toBe('0');
    });
});
