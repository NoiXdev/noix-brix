import { describe, expect, it } from 'vitest';
import {
    formatLogTime,
    isLogHeading,
    logLineText,
    logPieces,
    logPlainText,
    logRowOffset,
    logSearch,
    logWindow,
} from './logView';

describe('logWindow', () => {
    const heights = Array.from({ length: 10_000 }, (_, i) => (i === 5000 ? 28 : 20));

    it('finds the rows in view of a long list, with a heading among them', () => {
        // Row 5 000 is a heading of 28px, so every row after it starts 8px later.
        const window = logWindow({
            heights,
            scrollTop: 5001 * 20 + 8,
            viewport: 200,
            overscan: 50,
        });
        expect(window.first).toBe(5001 - 50);
        expect(window.last).toBe(5001 + 9 + 50);
        expect(window.before).toBe((5001 - 50) * 20);
        expect(window.after).toBe((10_000 - (5001 + 9 + 50) - 1) * 20);
    });

    it('counts the heading in the spacer before the rows it passed', () => {
        const window = logWindow({ heights, scrollTop: 6000 * 20, viewport: 100, overscan: 0 });
        expect(window.before).toBe(window.first * 20 + 8);
        expect(window.before + window.after).toBe(
            10_000 * 20 +
                8 -
                heights.slice(window.first, window.last + 1).reduce((a, b) => a + b, 0),
        );
    });

    it('clamps at both ends', () => {
        expect(logWindow({ heights, scrollTop: -50, viewport: 100, overscan: 2 })).toMatchObject({
            first: 0,
            last: 6,
            before: 0,
        });
        const end = logWindow({ heights, scrollTop: 1e9, viewport: 100, overscan: 2 });
        expect(end.last).toBe(9999);
        expect(end.after).toBe(0);
    });

    it('answers nothing for an empty list', () => {
        expect(logWindow({ heights: [], scrollTop: 0, viewport: 100, overscan: 5 })).toEqual({
            first: 0,
            last: -1,
            before: 0,
            after: 0,
        });
    });

    it('gives where a row starts', () => {
        expect(logRowOffset(heights, 5001)).toBe(5000 * 20 + 28);
    });
});

describe('logSearch', () => {
    it('finds a word case-insensitively, as plain text', () => {
        expect(logSearch(['Chain', 'chain wear'], 'CHAIN')).toEqual([
            { line: 0, start: 0, end: 5 },
            { line: 1, start: 0, end: 5 },
        ]);
        expect(logSearch(['a.b axb'], '.')).toEqual([{ line: 0, start: 1, end: 2 }]);
    });

    it('stops at the hit limit', () => {
        const texts = Array.from({ length: 10 }, () => 'a a a');
        const hits = logSearch(texts, 'a', 7);
        expect(hits).toHaveLength(7);
        expect(hits.at(-1)).toEqual({ line: 2, start: 0, end: 1 });
    });

    it('searches without case a line that holds İ, whatever the runtime locale', () => {
        expect(logSearch(['İstanbul chain'], 'CHAIN')).toEqual([{ line: 0, start: 9, end: 14 }]);
    });

    it('finds every hit in a line without overlap, and nothing for an empty query', () => {
        expect(logSearch(['aaaa'], 'aa')).toEqual([
            { line: 0, start: 0, end: 2 },
            { line: 0, start: 2, end: 4 },
        ]);
        expect(logSearch(['anything'], '')).toEqual([]);
    });
});

describe('logPieces', () => {
    it('cuts segments at the hits and drops the role inside one', () => {
        const segments = [
            { text: 'Shelf ', role: '--syntax-invalid' as const },
            { text: 'B4 chain', bold: true },
        ];
        expect(logPieces(segments, [[3, 8]], 3)).toEqual([
            { text: 'She', role: '--syntax-invalid' },
            { text: 'lf ', hit: true, start: 3, current: true },
            { text: 'B4', bold: true, hit: true, start: 3, current: true },
            { text: ' chain', bold: true },
        ]);
    });

    it('leaves a line without hits as its segments', () => {
        expect(logPieces([{ text: 'Read 412 rows' }], [])).toEqual([{ text: 'Read 412 rows' }]);
    });
});

describe('the line helpers', () => {
    it('reads text and headings from every shape', () => {
        expect(logLineText('Read 412 rows')).toBe('Read 412 rows');
        expect(logLineText({ text: 'Shelf B4', tone: 'warning' })).toBe('Shelf B4');
        expect(isLogHeading({ kind: 'heading', text: 'Import' })).toBe(true);
        expect(isLogHeading({ text: 'Import' })).toBe(false);
    });

    it('prints a time in 24 hours, and an unreadable string as given', () => {
        expect(
            formatLogTime(Date.UTC(2026, 3, 2, 14, 5, 9), { locale: 'en-GB', timeZone: 'UTC' }),
        ).toBe('14:05:09');
        expect(formatLogTime('soon')).toBe('soon');
    });

    it('falls back to the runtime zone for a zone it does not know', () => {
        const time = Date.UTC(2026, 3, 2, 8, 0, 1);
        expect(formatLogTime(time, { timeZone: 'Workshop/Nowhere' })).toBe(formatLogTime(time, {}));
    });

    it('joins the plain text of every line', () => {
        expect(logPlainText(['\u001b[31mfail\u001b[0m', { kind: 'heading', text: 'Done' }])).toBe(
            'fail\nDone',
        );
    });
});
