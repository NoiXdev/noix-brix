import { describe, expect, it } from 'vitest';
import {
    foldRecipients,
    formatMessageHeaderDate,
    isSelfAddress,
    MESSAGE_HEADER_COLLAPSE_AFTER,
    MESSAGE_HEADER_NARROW,
    MESSAGE_HEADER_VISIBLE_ACTIONS,
    splitMessageActions,
} from './messageReader';

const people = (count: number, prefix = 'p') =>
    Array.from({ length: count }, (_, index) => ({
        name: `Person ${index + 1}`,
        address: `${prefix}${index + 1}@workshop.example`,
    }));

describe('foldRecipients', () => {
    it('shows the first collapseAfter of each list while folded and counts the rest', () => {
        const folded = foldRecipients({ to: people(1), cc: people(6, 'c') }, 3, false);
        expect(folded.lists.map((l) => [l.list, l.shown.length, l.hidden])).toEqual([
            ['to', 1, 0],
            ['cc', 3, 3],
        ]);
        expect(folded.hidden).toBe(3);
        expect(folded.toggle).toBe('cc');
    });

    it('puts the toggle at the end of the last list that folds, in both states', () => {
        const lists = { to: people(5), cc: people(1, 'c'), bcc: people(4, 'b') };
        expect(foldRecipients(lists, 3, false).toggle).toBe('bcc');
        expect(foldRecipients(lists, 3, false).hidden).toBe(3);
        const open = foldRecipients(lists, 3, true);
        expect(open.toggle).toBe('bcc');
        expect(open.hidden).toBe(0);
        expect(open.lists.map((l) => l.shown.length)).toEqual([5, 1, 4]);
    });

    it('leaves out a missing or empty list and has no toggle when nothing folds', () => {
        const folded = foldRecipients({ to: people(2), cc: [] }, 3, false);
        expect(folded.lists.map((l) => l.list)).toEqual(['to']);
        expect(folded.toggle).toBeNull();
    });

    it('folds every name at 0 and nothing above the length; a bad limit is the default', () => {
        expect(foldRecipients({ to: people(2) }, 0, false).lists[0]?.shown).toEqual([]);
        expect(foldRecipients({ to: people(2) }, 9, false).toggle).toBeNull();
        expect(foldRecipients({ to: people(5) }, Number.NaN, false).lists[0]?.shown).toHaveLength(
            MESSAGE_HEADER_COLLAPSE_AFTER,
        );
    });
});

describe('isSelfAddress', () => {
    it('compares without case or space, against one address or several', () => {
        expect(isSelfAddress('Bench@Workshop.example', ' bench@workshop.example ')).toBe(true);
        expect(isSelfAddress('a@x.example', ['b@x.example', 'A@X.example'])).toBe(true);
        expect(isSelfAddress('a@x.example', 'b@x.example')).toBe(false);
        expect(isSelfAddress('a@x.example')).toBe(false);
        expect(isSelfAddress(' ', [' '])).toBe(false);
    });
});

describe('formatMessageHeaderDate', () => {
    const now = Date.parse('2026-12-18T10:00:00Z');

    it('prints the time and the word for today on the day of now', () => {
        const date = formatMessageHeaderDate('2026-12-18T07:30:00Z', {
            now,
            locale: 'en-GB',
            timeZone: 'UTC',
        });
        expect(date?.text).toBe('07:30 · today');
        expect(date?.iso).toBe('2026-12-18T07:30:00.000Z');
    });

    it('prints the weekday, day, month, year and time on another day', () => {
        const text = formatMessageHeaderDate(Date.parse('2026-12-16T17:05:00Z'), {
            now,
            locale: 'en-GB',
            timeZone: 'UTC',
        })?.text;
        expect(text).toContain('Wed');
        expect(text).toContain('16 Dec 2026');
        expect(text).toContain('17:05');
    });

    it('reads the calendar day in the zone, and retries without an unknown zone', () => {
        // 23:30 UTC on the 17th is the 18th in Berlin.
        const late = formatMessageHeaderDate('2026-12-17T23:30:00Z', {
            now,
            locale: 'en-GB',
            timeZone: 'Europe/Berlin',
        });
        expect(late?.text).toBe('00:30 · today');
        expect(
            formatMessageHeaderDate(now, { now, locale: 'en-GB', timeZone: 'Not/AZone' }),
        ).not.toBeNull();
    });

    it('is null for a value that is not a time', () => {
        expect(formatMessageHeaderDate('soon', { now })).toBeNull();
    });
});

describe('splitMessageActions', () => {
    const six = ['reply', 'all', 'forward', 'move', 'delete', 'print'];

    it('draws the first five as buttons and the rest in More', () => {
        expect(splitMessageActions(six, MESSAGE_HEADER_VISIBLE_ACTIONS)).toEqual({
            shown: six.slice(0, 5),
            more: ['print'],
        });
    });

    it('folds to one and More, and moves nothing when every action fits', () => {
        expect(splitMessageActions(six, 1).shown).toEqual(['reply']);
        expect(splitMessageActions(six.slice(0, 3), 5)).toEqual({
            shown: six.slice(0, 3),
            more: [],
        });
        expect(splitMessageActions(six, 0).shown).toEqual(['reply']);
    });

    it('names the width the header folds under', () => {
        expect(MESSAGE_HEADER_NARROW).toBe(480);
    });
});
