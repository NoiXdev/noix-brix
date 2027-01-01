import { describe, expect, it } from 'vitest';
import { MESSAGE_LIST_LABELS } from '../labels/message-list';
import {
    formatMessageDate,
    isAppendedList,
    labelParts,
    MESSAGE_LIST_NARROW,
    MESSAGE_LIST_SKELETON_ROWS,
    messageListKeyTarget,
    messageRangeSelection,
    messageRowName,
    messageSelectionBar,
    type MessageListItem,
} from './messageList';

const NOW = Date.parse('2026-12-18T10:00:00Z');
const berlin = { now: NOW, locale: 'en-GB', timeZone: 'Europe/Berlin' };

describe('formatMessageDate', () => {
    it('prints a two-digit time for a moment on the same calendar day', () => {
        expect(formatMessageDate('2026-12-18T08:42:00Z', berlin)?.text).toBe('09:42');
    });

    it('prints the day and a short month earlier in the same year', () => {
        expect(formatMessageDate('2026-12-17T12:00:00Z', berlin)?.text).toBe('17 Dec');
    });

    it('prints the year for a moment in another year', () => {
        expect(formatMessageDate('2025-12-31T12:00:00Z', berlin)?.text).toBe('31 Dec 2025');
    });

    it('reads the midnight boundaries in the zone, not in UTC', () => {
        // 23:30 UTC on the 17th is 00:30 on the 18th in Berlin: today.
        expect(formatMessageDate('2026-12-17T23:30:00Z', berlin)?.text).toBe('00:30');
        // 22:30 UTC on the 17th is 23:30 on the 17th in Berlin: yesterday.
        expect(formatMessageDate('2026-12-17T22:30:00Z', berlin)?.text).toBe('17 Dec');
        // The same moment in UTC is the 17th, not today.
        expect(
            formatMessageDate('2026-12-17T23:30:00Z', { ...berlin, timeZone: 'UTC' })?.text,
        ).toBe('17 Dec');
    });

    it('follows the same rule for a future date', () => {
        expect(formatMessageDate('2026-12-18T15:05:00Z', berlin)?.text).toBe('16:05');
        expect(formatMessageDate('2027-01-02T12:00:00Z', berlin)?.text).toBe('2 Jan 2027');
    });

    it('retries without a zone or a locale the runtime does not know', () => {
        expect(
            formatMessageDate('2026-12-17T12:00:00Z', { ...berlin, timeZone: 'Nowhere/Here' })
                ?.text,
        ).toBe('17 Dec');
        expect(
            formatMessageDate('2026-12-17T12:00:00Z', { ...berlin, locale: 'not a locale!' }),
        ).not.toBeNull();
    });

    it('gives the ISO value for the datetime attribute', () => {
        expect(formatMessageDate(Date.parse('2026-12-17T12:00:00Z'), berlin)?.iso).toBe(
            '2026-12-17T12:00:00.000Z',
        );
        expect(formatMessageDate(new Date('2026-12-17T12:00:00Z'), berlin)?.iso).toBe(
            '2026-12-17T12:00:00.000Z',
        );
    });

    it('returns null for a value that is not a time', () => {
        expect(formatMessageDate('not a date', berlin)).toBeNull();
        expect(formatMessageDate(Number.NaN, berlin)).toBeNull();
        expect(formatMessageDate('2026-12-17', { ...berlin, now: Number.NaN })).toBeNull();
    });
});

describe('messageListKeyTarget', () => {
    it('goes to the first row on ArrowDown and to the last on ArrowUp with no active row', () => {
        expect(messageListKeyTarget('ArrowDown', -1, 5, 3)).toBe(0);
        expect(messageListKeyTarget('ArrowUp', -1, 5, 3)).toBe(4);
    });

    it('moves by one and clamps at both ends', () => {
        expect(messageListKeyTarget('ArrowDown', 2, 5, 3)).toBe(3);
        expect(messageListKeyTarget('ArrowDown', 4, 5, 3)).toBe(4);
        expect(messageListKeyTarget('ArrowUp', 2, 5, 3)).toBe(1);
        expect(messageListKeyTarget('ArrowUp', 0, 5, 3)).toBe(0);
    });

    it('goes to the ends on Home and End', () => {
        expect(messageListKeyTarget('Home', 3, 5, 3)).toBe(0);
        expect(messageListKeyTarget('End', 1, 5, 3)).toBe(4);
        expect(messageListKeyTarget('Home', -1, 5, 3)).toBe(0);
        expect(messageListKeyTarget('End', -1, 5, 3)).toBe(4);
    });

    it('pages by the rows that fit, at least one, and clamps', () => {
        expect(messageListKeyTarget('PageDown', 1, 10, 3)).toBe(4);
        expect(messageListKeyTarget('PageDown', 8, 10, 3)).toBe(9);
        expect(messageListKeyTarget('PageUp', 7, 10, 3)).toBe(4);
        expect(messageListKeyTarget('PageUp', 1, 10, 3)).toBe(0);
        expect(messageListKeyTarget('PageDown', 1, 10, 0)).toBe(2);
    });

    it('treats PageDown and PageUp with no active row as ArrowDown and ArrowUp', () => {
        expect(messageListKeyTarget('PageDown', -1, 10, 3)).toBe(0);
        expect(messageListKeyTarget('PageUp', -1, 10, 3)).toBe(9);
    });

    it('moves nothing with no rows or for any other key', () => {
        expect(messageListKeyTarget('ArrowDown', -1, 0, 3)).toBeUndefined();
        expect(messageListKeyTarget('Enter', 1, 5, 3)).toBeUndefined();
        expect(messageListKeyTarget('ArrowLeft', 1, 5, 3)).toBeUndefined();
    });
});

describe('messageRangeSelection', () => {
    const loaded = ['a', 'b', 'c', 'd', 'e'];

    it('keeps the base in its order, then adds the range in row order', () => {
        expect(messageRangeSelection(['x', 'b'], loaded, 'a', 'c')).toEqual(['x', 'b', 'a', 'c']);
    });

    it('reads the range in either direction', () => {
        expect(messageRangeSelection([], loaded, 'd', 'b')).toEqual(['b', 'c', 'd']);
    });

    it('takes the target alone with no anchor, or one that is not loaded', () => {
        expect(messageRangeSelection(['a'], loaded, null, 'c')).toEqual(['a', 'c']);
        expect(messageRangeSelection([], loaded, 'gone', 'c')).toEqual(['c']);
    });

    it('drops what a longer range had added when the target moves back', () => {
        const base = ['e'];
        expect(messageRangeSelection(base, loaded, 'a', 'd')).toEqual(['e', 'a', 'b', 'c', 'd']);
        expect(messageRangeSelection(base, loaded, 'a', 'b')).toEqual(['e', 'a', 'b']);
    });
});

describe('messageSelectionBar', () => {
    it('stays shut with nothing checked', () => {
        expect(messageSelectionBar(['a', 'b'], [], {})).toEqual({
            open: false,
            count: 0,
            head: { checked: false, disabled: false },
            note: false,
        });
    });

    it('counts every checked key, loaded or not, and draws the box indeterminate', () => {
        const bar = messageSelectionBar(['a', 'b'], ['a', 'z'], {});
        expect(bar.open).toBe(true);
        expect(bar.count).toBe(2);
        expect(bar.head.checked).toBe('indeterminate');
    });

    it('draws the note only when every loaded row is checked and more exist', () => {
        expect(messageSelectionBar(['a', 'b'], ['a', 'b'], {}).note).toBe(false);
        expect(messageSelectionBar(['a', 'b'], ['a', 'b'], { hasMore: true }).note).toBe(true);
        expect(messageSelectionBar(['a', 'b'], ['a', 'b'], { total: 3 }).note).toBe(true);
        expect(messageSelectionBar(['a', 'b'], ['a', 'b'], { total: 2 }).note).toBe(false);
        expect(messageSelectionBar(['a', 'b'], ['a'], { hasMore: true }).note).toBe(false);
    });

    it('disables the box with no rows loaded', () => {
        expect(messageSelectionBar([], [], {}).head).toEqual({ checked: false, disabled: true });
    });
});

describe('messageRowName', () => {
    const item: MessageListItem = {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Gravel bike: chain still skipping',
        preview: 'Picked it up on Tuesday.',
        date: NOW,
        unread: true,
        flagged: true,
        attachments: 1,
        reply: 'forwarded',
        threadCount: 3,
    };

    it('names every part in the fixed order, never the preview', () => {
        expect(messageRowName(item, '09:42', MESSAGE_LIST_LABELS)).toBe(
            'Unread, Flagged, Mara Linden, Gravel bike: chain still skipping, 09:42, ' +
                'Attachments: 1, Forwarded, 3 in the thread',
        );
    });

    it('skips the parts a message does not have', () => {
        expect(
            messageRowName(
                { key: 'm2', sender: 'Pavel Idris', subject: 'Handlebar tape colour', date: NOW },
                '12 Dec',
                MESSAGE_LIST_LABELS,
            ),
        ).toBe('Pavel Idris, Handlebar tape colour, 12 Dec');
        expect(
            messageRowName(
                { ...item, unread: false, flagged: false, attachments: 0, reply: 'answered' },
                '',
                { ...MESSAGE_LIST_LABELS },
            ),
        ).toBe('Mara Linden, Gravel bike: chain still skipping, Answered, 3 in the thread');
        expect(
            messageRowName({ ...item, threadCount: 1 }, '09:42', MESSAGE_LIST_LABELS),
        ).not.toMatch(/thread/);
    });

    it('takes its words from the labels it is given', () => {
        expect(
            messageRowName(item, '09:42', {
                ...MESSAGE_LIST_LABELS,
                messageListUnread: 'Ungelesen',
                messageListThread: '{count} im Verlauf',
            }),
        ).toMatch(/^Ungelesen, .*, 3 im Verlauf$/);
    });
});

describe('isAppendedList', () => {
    it('is true when the new list starts with every old key in order', () => {
        expect(isAppendedList(['a', 'b'], ['a', 'b', 'c'])).toBe(true);
        expect(isAppendedList(['a', 'b'], ['a', 'b'])).toBe(true);
    });

    it('is false for a new order, a removal, a shorter list or an empty start', () => {
        expect(isAppendedList(['a', 'b'], ['b', 'a', 'c'])).toBe(false);
        expect(isAppendedList(['a', 'b'], ['a'])).toBe(false);
        expect(isAppendedList([], ['a'])).toBe(false);
    });
});

describe('labelParts', () => {
    it('splits a template round one placeholder', () => {
        expect(labelParts('{count} selected', 'count', '3')).toEqual({
            before: '',
            value: '3',
            after: ' selected',
        });
        expect(labelParts('Zaznaczone: {count}', 'count', '3')).toEqual({
            before: 'Zaznaczone: ',
            value: '3',
            after: '',
        });
    });

    it('keeps a template that does not name the placeholder whole', () => {
        expect(labelParts('Some selected', 'count', '3')).toEqual({
            before: 'Some selected',
            value: '',
            after: '',
        });
    });
});

describe('constants', () => {
    it('names the narrow width and the first skeleton count', () => {
        expect(MESSAGE_LIST_NARROW).toBe(400);
        expect(MESSAGE_LIST_SKELETON_ROWS).toBe(8);
    });
});
