import { describe, expect, it } from 'vitest';
import { timelineDayHeading, timelineDayKey, timelineDays } from './timeline';

const BERLIN = 'Europe/Berlin';
const labels = { today: 'Today', yesterday: 'Yesterday' };

describe('timelineDays', () => {
    it('groups three entries on two days', () => {
        const items = [
            { id: 1, at: '2026-12-09T14:12:00Z' },
            { id: 2, at: '2026-12-09T09:05:00Z' },
            { id: 3, at: '2026-12-08T16:02:00Z' },
        ];
        const days = timelineDays(items, { timeZone: BERLIN });
        expect(days.map((d) => d.day)).toEqual(['2026-12-09', '2026-12-08']);
        expect(days.map((d) => d.items.map((i) => i.id))).toEqual([[1, 2], [3]]);
    });

    it('draws a day the feed returns to as a second group, in the given order', () => {
        const items = [
            { id: 'a', at: '2026-12-08T10:00:00Z' },
            { id: 'b', at: '2026-12-09T10:00:00Z' },
            { id: 'c', at: '2026-12-08T11:00:00Z' },
        ];
        const days = timelineDays(items, { timeZone: BERLIN });
        expect(days.map((d) => d.day)).toEqual(['2026-12-08', '2026-12-09', '2026-12-08']);
        expect(days.flatMap((d) => d.items.map((i) => i.id))).toEqual(['a', 'b', 'c']);
    });

    it('keeps entries with equal timestamps in the given order', () => {
        const at = Date.UTC(2026, 11, 9, 8, 0);
        const items = [
            { id: 3, at },
            { id: 1, at },
            { id: 2, at },
        ];
        expect(timelineDays(items, { timeZone: BERLIN })[0]!.items.map((i) => i.id)).toEqual([
            3, 1, 2,
        ]);
    });

    it('takes the day in the zone, not in UTC', () => {
        // 23:30 UTC on 25 October 2026 is 01:30 on the 26th in Berlin, the night summer time ends.
        const at = new Date('2026-10-25T23:30:00Z');
        expect(timelineDayKey(at, BERLIN)).toBe('2026-10-26');
        expect(timelineDayKey(at, 'UTC')).toBe('2026-10-25');
        expect(timelineDays([{ at }], { timeZone: BERLIN })[0]!.day).toBe('2026-10-26');
    });

    it('gives an instant that does not parse the empty day', () => {
        expect(timelineDayKey('not a time')).toBe('');
        expect(timelineDays([{ at: 'x' }, { at: 'y' }])).toHaveLength(1);
    });

    it('opens the new day at local midnight, not a moment before', () => {
        // 23:00 UTC on 9 December is midnight on the 10th in Berlin.
        expect(timelineDayKey('2026-12-09T23:00:00Z', BERLIN)).toBe('2026-12-10');
        expect(timelineDayKey('2026-12-09T22:59:59.999Z', BERLIN)).toBe('2026-12-09');
    });

    it('keeps the 25-hour day summer time ends on as one group', () => {
        // 25 October 2026 in Berlin runs from 22:00 UTC on the 24th to 23:00 UTC on the 25th.
        const items = [
            { id: 'late', at: '2026-10-25T22:59:00Z' },
            { id: 'early', at: '2026-10-24T22:00:00Z' },
        ];
        const days = timelineDays(items, { timeZone: BERLIN });
        expect(days).toHaveLength(1);
        expect(days[0]!.day).toBe('2026-10-25');
    });

    it('returns no groups for no entries', () => {
        expect(timelineDays([])).toEqual([]);
    });
});

describe('timelineDayHeading', () => {
    const now = Date.parse('2026-12-09T12:00:00Z');

    it('names today and yesterday with the given words', () => {
        expect(timelineDayHeading('2026-12-09', { now, timeZone: BERLIN, labels })).toBe('Today');
        expect(timelineDayHeading('2026-12-08', { now, timeZone: BERLIN, labels })).toBe(
            'Yesterday',
        );
    });

    it('measures today in the zone', () => {
        // 23:30 UTC on the 9th is already the 10th in Berlin.
        const late = Date.parse('2026-12-09T23:30:00Z');
        expect(timelineDayHeading('2026-12-10', { now: late, timeZone: BERLIN, labels })).toBe(
            'Today',
        );
        expect(timelineDayHeading('2026-12-09', { now: late, timeZone: BERLIN, labels })).toBe(
            'Yesterday',
        );
    });

    it('crosses a month and a year for yesterday', () => {
        const first = Date.parse('2027-01-01T12:00:00Z');
        expect(timelineDayHeading('2026-12-31', { now: first, timeZone: BERLIN, labels })).toBe(
            'Yesterday',
        );
    });

    it('writes an older day as the long date, without the year in the current year', () => {
        const text = timelineDayHeading('2026-12-05', {
            now,
            timeZone: BERLIN,
            locale: 'en-GB',
            labels,
        });
        expect(text).toBe('Saturday 5 December');
    });

    it('adds the year outside the current year', () => {
        const text = timelineDayHeading('2025-12-05', {
            now,
            timeZone: BERLIN,
            locale: 'en-GB',
            labels,
        });
        expect(text).toContain('2025');
        expect(text).toContain('Friday');
    });

    it('takes the locale', () => {
        expect(
            timelineDayHeading('2026-12-05', { now, timeZone: BERLIN, locale: 'de-DE', labels }),
        ).toBe('Samstag, 5. Dezember');
    });

    it("takes the document's lang when no locale is given", () => {
        expect(new Intl.DateTimeFormat().resolvedOptions().locale).not.toMatch(/^de/);
        document.documentElement.lang = 'de-DE';
        try {
            expect(timelineDayHeading('2026-12-05', { now, timeZone: BERLIN, labels })).toBe(
                'Samstag, 5. Dezember',
            );
        } finally {
            document.documentElement.lang = '';
        }
    });

    it('returns nothing for a key that is not a day', () => {
        expect(timelineDayHeading('', { now, labels })).toBe('');
    });
});
