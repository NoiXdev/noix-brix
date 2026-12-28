import { describe, expect, it } from 'vitest';
import {
    VIRTUAL_ESTIMATED_ROW_HEIGHT,
    VIRTUAL_INITIAL_ROWS,
    VIRTUAL_OVERSCAN,
    frozenWidthsReady,
    refocusKeyAfterLeave,
    pageRows,
    placeholderSpan,
    reachesEnd,
    scrollTopFor,
    virtualRowCount,
    virtualWindow,
    type VirtualSegment,
} from './virtual';

/** The rule every window follows, written out in the test rather than read from the code. */
function expected(
    count: number,
    rowHeight: number,
    scrollTop: number,
    viewport: number,
    offset: number,
    overscan: number,
) {
    const furthest = Math.max(0, offset + count * rowHeight - viewport);
    const top = Math.min(Math.max(0, scrollTop), furthest);
    const visible: number[] = [];
    for (let i = 0; i < count; i++) {
        const from = offset + i * rowHeight;
        const to = from + rowHeight;
        if (to > top && from < top + viewport) {
            visible.push(i);
        }
    }
    const first = visible[0] ?? 0;
    const last = visible[visible.length - 1] ?? first - 1;
    return {
        start: Math.max(0, first - overscan),
        end: Math.min(count, last + 1 + overscan),
    };
}

function totalHeight(segments: VirtualSegment[], rowHeight: number): number {
    return segments.reduce(
        (sum, s) => sum + (s.type === 'gap' ? s.height : (s.end - s.start) * rowHeight),
        0,
    );
}

const base = { count: 20000, rowHeight: 32, viewportHeight: 640, offset: 40, overscan: 8 };

describe('virtualWindow', () => {
    it('draws the first rows at the top', () => {
        const win = virtualWindow({ ...base, scrollTop: 0 });
        const want = expected(20000, 32, 0, 640, 40, 8);
        expect(win.start).toBe(0);
        expect(win.end).toBe(want.end);
        expect(win.segments).toEqual([
            { type: 'rows', start: 0, end: want.end },
            { type: 'gap', height: (20000 - want.end) * 32 },
        ]);
    });

    it('draws a window in the middle with both gaps', () => {
        const win = virtualWindow({ ...base, scrollTop: 32000 });
        const want = expected(20000, 32, 32000, 640, 40, 8);
        expect(want.start).toBe(Math.floor((32000 - 40) / 32) - 8);
        expect(win.start).toBe(want.start);
        expect(win.end).toBe(want.end);
        expect(win.segments).toEqual([
            { type: 'gap', height: want.start * 32 },
            { type: 'rows', start: want.start, end: want.end },
            { type: 'gap', height: (20000 - want.end) * 32 },
        ]);
        expect(totalHeight(win.segments, 32)).toBe(20000 * 32);
    });

    it('clamps a scrollTop past the end', () => {
        const win = virtualWindow({ ...base, scrollTop: 10_000_000 });
        const want = expected(20000, 32, 10_000_000, 640, 40, 8);
        expect(win.start).toBe(want.start);
        expect(win.end).toBe(20000);
        expect(win.segments[win.segments.length - 1]).toEqual({
            type: 'rows',
            start: want.start,
            end: 20000,
        });
    });

    it('draws nothing but a gap-free empty list for count 0', () => {
        expect(virtualWindow({ ...base, count: 0, scrollTop: 0 })).toEqual({
            start: 0,
            end: 0,
            segments: [],
        });
    });

    it('keeps an index outside the run, with a gap on each side of it', () => {
        const win = virtualWindow({ ...base, scrollTop: 0, keep: [19999] });
        expect(win.segments).toEqual([
            { type: 'rows', start: 0, end: win.end },
            { type: 'gap', height: (19999 - win.end) * 32 },
            { type: 'rows', start: 19999, end: 20000 },
        ]);
    });

    it('merges a kept index that touches the run', () => {
        const plain = virtualWindow({ ...base, scrollTop: 0 });
        const win = virtualWindow({ ...base, scrollTop: 0, keep: [plain.end] });
        expect(win.segments[0]).toEqual({ type: 'rows', start: 0, end: plain.end + 1 });
        expect(win.segments).toHaveLength(2);
    });

    it('ignores kept indices out of range and repeats', () => {
        const win = virtualWindow({ ...base, scrollTop: 0, keep: [-1, 20000, 5, 5] });
        expect(win).toEqual(virtualWindow({ ...base, scrollTop: 0 }));
    });

    it('gives no gap of height 0', () => {
        for (const count of [0, 1, 2, 3, 20000]) {
            for (const scrollTop of [0, 1, 31, 32, 40, 500, 32000, 639_000, 640_040, 9e9]) {
                const win = virtualWindow({ ...base, count, scrollTop });
                for (const segment of win.segments) {
                    if (segment.type === 'gap') {
                        expect(segment.height).toBeGreaterThan(0);
                    } else {
                        expect(segment.end).toBeGreaterThan(segment.start);
                    }
                }
                expect(totalHeight(win.segments, 32)).toBe(count * 32);
            }
        }
    });

    it('is the same for every row height when nothing is measured', () => {
        expect(VIRTUAL_OVERSCAN).toBe(8);
        expect(VIRTUAL_INITIAL_ROWS).toBe(30);
        expect(VIRTUAL_ESTIMATED_ROW_HEIGHT).toBe(32);
    });
});

describe('scrollTopFor', () => {
    const sizes = { rowHeight: 32, viewportHeight: 640, offset: 40, stickyHeight: 33 };

    it('leaves a fully visible row where it is', () => {
        expect(scrollTopFor({ ...sizes, index: 10, scrollTop: 0 })).toBe(0);
    });

    it('scrolls down just enough to show a row below the view', () => {
        const top = scrollTopFor({ ...sizes, index: 100, scrollTop: 0 });
        expect(top).toBe(40 + 101 * 32 - 640);
    });

    it('scrolls up just enough to show a row above the view, below the sticky header', () => {
        expect(scrollTopFor({ ...sizes, index: 100, scrollTop: 10000 })).toBe(40 + 100 * 32 - 33);
        expect(scrollTopFor({ ...sizes, stickyHeight: 0, index: 100, scrollTop: 10000 })).toBe(
            40 + 100 * 32,
        );
    });

    it('never returns below 0', () => {
        expect(scrollTopFor({ ...sizes, offset: 0, index: 0, scrollTop: 500 })).toBe(0);
    });
});

describe('pageRows', () => {
    it('counts the rows that fit under the sticky header', () => {
        expect(pageRows(640, 33, 32)).toBe(Math.floor(607 / 32));
        expect(pageRows(640, 33, 32)).toBe(18);
    });

    it('moves at least one row', () => {
        expect(pageRows(20, 0, 32)).toBe(1);
        expect(pageRows(640, 0, 0)).toBe(1);
    });
});

describe('reachesEnd', () => {
    it('reaches the end within the threshold', () => {
        expect(reachesEnd(980, 1000, 20)).toBe(true);
        expect(reachesEnd(979, 1000, 20)).toBe(false);
        expect(reachesEnd(10, 10, 0)).toBe(true);
    });

    it('never asks for more of an empty list', () => {
        expect(reachesEnd(0, 0, 20)).toBe(false);
    });
});

describe('virtualRowCount', () => {
    it('counts the header and the body', () => {
        expect(virtualRowCount({ rows: 1000, loadingMore: false, footer: false })).toBe(1001);
        expect(virtualRowCount({ rows: 1000, loadingMore: false, footer: true })).toBe(1002);
        expect(
            virtualRowCount({ rows: 1000, rowCount: 20000, loadingMore: false, footer: false }),
        ).toBe(20001);
    });

    it('counts the loading row, and never fewer than the rows that carry an index', () => {
        expect(virtualRowCount({ rows: 1000, loadingMore: true, footer: false })).toBe(1002);
        expect(
            virtualRowCount({ rows: 1000, rowCount: 1000, loadingMore: true, footer: false }),
        ).toBe(1002);
        expect(
            virtualRowCount({ rows: 1000, rowCount: 10, loadingMore: false, footer: false }),
        ).toBe(1001);
    });

    // Fails if: the totals row is left out of the count, or counted when it is not drawn.
    it('counts the totals row beside the footer row', () => {
        expect(virtualRowCount({ rows: 10, loadingMore: false, footer: false, totals: true })).toBe(
            12,
        );
        expect(virtualRowCount({ rows: 10, loadingMore: false, footer: true, totals: true })).toBe(
            13,
        );
        expect(virtualRowCount({ rows: 10, loadingMore: false, footer: true, totals: false })).toBe(
            12,
        );
    });
});

describe('frozenWidthsReady', () => {
    it('is ready only when every width is a finite number above 0', () => {
        expect(frozenWidthsReady([])).toBe(false);
        expect(frozenWidthsReady([0, 40])).toBe(false);
        expect(frozenWidthsReady([NaN])).toBe(false);
        expect(frozenWidthsReady([40, 12.5])).toBe(true);
    });
});

describe('refocusKeyAfterLeave', () => {
    const was = ['a', 'b', 'c', 'd', 'e'];

    it("takes the stop now at the leaving stop's position", () => {
        expect(refocusKeyAfterLeave(was, was, 'c', ['a', 'b', 'd', 'e'])).toBe('d');
    });

    it('takes the new last stop when the last stop leaves', () => {
        expect(refocusKeyAfterLeave(was, was, 'e', ['a', 'b', 'c', 'd'])).toBe('d');
    });

    it('counts only the stops before a row that was no stop', () => {
        expect(refocusKeyAfterLeave(['a', 'c', 'e'], was, 'd', ['a', 'c', 'e'])).toBe('e');
    });

    it('matches a number key read back as text', () => {
        expect(refocusKeyAfterLeave([1, 2, 3], [1, 2, 3], '2', [1, 3])).toBe(3);
    });

    it('gives the last stop for a key it never saw, and nothing without stops', () => {
        expect(refocusKeyAfterLeave(was, was, 'z', ['a', 'b'])).toBe('b');
        expect(refocusKeyAfterLeave(was, was, 'a', [])).toBeUndefined();
    });
});

describe('placeholderSpan', () => {
    const window = (segments: VirtualSegment[]) => ({ start: 0, end: 0, segments });

    it('gives nothing while every drawn index is loaded', () => {
        expect(placeholderSpan(window([{ type: 'rows', start: 0, end: 40 }]), 1000)).toEqual([]);
    });

    it('gives the reserved part of a run that crosses the loaded end', () => {
        const drawn = window([
            { type: 'gap', height: 990 * 32 },
            { type: 'rows', start: 990, end: 1030 },
            { type: 'gap', height: 100 },
        ]);
        expect(placeholderSpan(drawn, 1000)).toEqual([{ start: 1000, end: 1030 }]);
    });

    it('gives a run wholly among the reserved rows, and keeps the runs in order', () => {
        const drawn = window([
            { type: 'rows', start: 0, end: 1 },
            { type: 'gap', height: 64 },
            { type: 'rows', start: 1500, end: 1540 },
        ]);
        expect(placeholderSpan(drawn, 1000)).toEqual([{ start: 1500, end: 1540 }]);
    });

    it('reads a loaded count of 0 as every drawn index reserved', () => {
        expect(placeholderSpan(window([{ type: 'rows', start: 0, end: 5 }]), 0)).toEqual([
            { start: 0, end: 5 },
        ]);
    });
});
