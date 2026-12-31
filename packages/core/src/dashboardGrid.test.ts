import { describe, expect, it } from 'vitest';
import {
    cellAt,
    clampSize,
    dashboardKeyAction,
    dashboardMoveTarget,
    dashboardResizeTarget,
    firstFreePlace,
    moveTo,
    normaliseLayout,
    pushedCount,
    readingOrder,
    resizeTo,
    sizeLimits,
    type DashboardCell,
    type DashboardGridKey,
    type DashboardItem,
} from './dashboardGrid';

const base: DashboardItem[] = [
    { id: 'A', label: 'On the bench', x: 0, y: 0, w: 3, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 3 },
    { id: 'B', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
    { id: 'C', label: 'Parts below reorder level', x: 6, y: 0, w: 3, h: 2 },
    { id: 'D', label: 'Average turnaround', x: 9, y: 0, w: 3, h: 2 },
    { id: 'E', label: 'Jobs in, last 8 weeks', x: 0, y: 2, w: 8, h: 4 },
    { id: 'F', label: 'Due today', x: 8, y: 2, w: 4, h: 4 },
];

const at = (items: readonly DashboardItem[], id: string) => {
    const item = items.find((entry) => entry.id === id)!;
    return { x: item.x, y: item.y, w: item.w, h: item.h };
};

const noOverlap = (items: readonly DashboardItem[]) =>
    items.every((a, i) =>
        items.every(
            (b, j) =>
                i === j ||
                !(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h),
        ),
    );

describe('readingOrder', () => {
    it('sorts by row, then by column', () => {
        const shuffled = [base[5]!, base[2]!, base[4]!, base[0]!, base[3]!, base[1]!];
        expect(readingOrder(shuffled).map((item) => item.id)).toEqual([
            'A',
            'B',
            'C',
            'D',
            'E',
            'F',
        ]);
    });

    it('keeps the given order of two items on one cell', () => {
        const one = { id: 'p', label: 'p', x: 1, y: 1, w: 1, h: 1 };
        const two = { id: 'q', label: 'q', x: 1, y: 1, w: 1, h: 1 };
        expect(readingOrder([two, one]).map((item) => item.id)).toEqual(['q', 'p']);
    });
});

describe('moveTo', () => {
    it('pushes down what the moved widget lands on', () => {
        const next = moveTo(base, 'F', { x: 0, y: 2 }, 12);
        expect(at(next, 'F')).toEqual({ x: 0, y: 2, w: 4, h: 4 });
        expect(at(next, 'E')).toEqual({ x: 0, y: 6, w: 8, h: 4 });
        for (const id of ['A', 'B', 'C', 'D']) expect(at(next, id)).toEqual(at(base, id));
        expect(pushedCount(base, next, 'F')).toBe(1);
        expect(next.map((item) => item.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    });

    it('pushes a neighbour below a widget moved down onto it', () => {
        const next = moveTo(base, 'D', { x: 9, y: 2 }, 12);
        expect(at(next, 'D')).toEqual({ x: 9, y: 2, w: 3, h: 2 });
        expect(at(next, 'F')).toEqual({ x: 8, y: 4, w: 4, h: 4 });
        expect(pushedCount(base, next, 'D')).toBe(1);
    });

    it('pushes in a chain and leaves no overlap', () => {
        const next = moveTo(base, 'B', { x: 0, y: 2 }, 12);
        expect(at(next, 'B')).toEqual({ x: 0, y: 2, w: 3, h: 2 });
        expect(at(next, 'E').y).toBe(4);
        expect(noOverlap(next)).toBe(true);
        for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
            for (const x of [0, 4, 9]) {
                for (const y of [0, 1, 3, 7]) {
                    expect(noOverlap(moveTo(base, id, { x, y }, 12))).toBe(true);
                    expect(noOverlap(resizeTo(base, id, { w: x + 1, h: y + 1 }, 12))).toBe(true);
                }
            }
        }
    });

    it('clamps a cell past the last column and above the first row', () => {
        expect(at(moveTo(base, 'D', { x: 11, y: -3 }, 12), 'D')).toEqual({
            x: 9,
            y: 0,
            w: 3,
            h: 2,
        });
    });

    it('returns the normalised layout for an unknown id', () => {
        expect(moveTo(base, 'Z', { x: 0, y: 0 }, 12)).toEqual(base);
    });
});

describe('resizeTo', () => {
    it('pushes down what a taller widget now covers', () => {
        const next = resizeTo(base, 'A', { w: 3, h: 3 }, 12);
        expect(at(next, 'A')).toEqual({ x: 0, y: 0, w: 3, h: 3 });
        expect(at(next, 'E')).toEqual({ x: 0, y: 3, w: 8, h: 4 });
        expect(pushedCount(base, next, 'A')).toBe(1);
    });

    it('pushes down two widgets under a taller one', () => {
        const next = resizeTo(base, 'C', { w: 3, h: 3 }, 12);
        expect(at(next, 'C')).toEqual({ x: 6, y: 0, w: 3, h: 3 });
        expect(at(next, 'E').y).toBe(3);
        expect(at(next, 'F').y).toBe(3);
        expect(pushedCount(base, next, 'C')).toBe(2);
    });

    it('keeps the size within the limits', () => {
        expect(at(resizeTo(base, 'A', { w: 9, h: 9 }, 12), 'A')).toEqual({
            x: 0,
            y: 0,
            w: 4,
            h: 3,
        });
    });
});

describe('normaliseLayout', () => {
    const one = (item: Partial<DashboardItem>) =>
        normaliseLayout([{ id: 'a', label: 'a', x: 0, y: 0, w: 2, h: 2, ...item }], 12)[0]!;

    it('keeps a widget within the columns', () => {
        expect(one({ x: 10, w: 4 }).x).toBe(8);
        expect(one({ w: 20 }).w).toBe(12);
    });

    it('keeps a size within its limits', () => {
        expect(one({ w: 5, maxW: 4 }).w).toBe(4);
        expect(one({ minW: 20 }).w).toBe(12);
        expect(one({ h: 0 }).h).toBe(1);
    });

    it('reads a place that is not a number as 0 and rounds', () => {
        expect(one({ x: Number.NaN }).x).toBe(0);
        expect(one({ y: 2.6 }).y).toBe(3);
    });

    it('pushes the later of two overlapping widgets below the earlier', () => {
        const next = normaliseLayout(
            [
                { id: 'b', label: 'b', x: 1, y: 1, w: 2, h: 2 },
                { id: 'a', label: 'a', x: 0, y: 0, w: 2, h: 2 },
            ],
            12,
        );
        expect(next.map((item) => [item.id, item.y])).toEqual([
            ['b', 2],
            ['a', 0],
        ]);
    });

    it('returns a valid layout equal, as copies, with extra fields kept', () => {
        const kinds = base.map((item) => ({ ...item, kind: 'tile' }));
        const next = normaliseLayout(kinds, 12);
        expect(next).toEqual(kinds);
        next.forEach((item, index) => expect(item).not.toBe(kinds[index]));
        expect(next[0]!.kind).toBe('tile');
    });
});

describe('sizeLimits and clampSize', () => {
    it('defaults the limits to one cell and the columns', () => {
        expect(sizeLimits(base[1]!, 12)).toEqual({
            minW: 1,
            maxW: 12,
            minH: 1,
            maxH: Number.POSITIVE_INFINITY,
        });
        expect(sizeLimits({ ...base[1]!, maxH: Number.NaN, minW: 0 }, 12).maxH).toBe(
            Number.POSITIVE_INFINITY,
        );
    });

    it('names the limit an asked size passed', () => {
        expect(clampSize(base[0]!, { w: 3, h: 4 }, 12)).toEqual({
            w: 3,
            h: 3,
            limit: 'atMostTall',
        });
        expect(clampSize(base[0]!, { w: 1, h: 2 }, 12)).toEqual({
            w: 2,
            h: 2,
            limit: 'atLeastWide',
        });
        expect(clampSize(base[3]!, { w: 4, h: 2 }, 12)).toEqual({
            w: 3,
            h: 2,
            limit: 'atMostWide',
        });
        expect(clampSize(base[1]!, { w: 4, h: 0 }, 12).limit).toBe('atLeastTall');
        expect(clampSize(base[1]!, { w: 4, h: 3 }, 12).limit).toBeNull();
    });
});

describe('a compact grid', () => {
    const box = (id: string, x: number, y: number, w: number, h: number): DashboardItem => ({
        id,
        label: id,
        x,
        y,
        w,
        h,
    });
    /** One column of three with two gaps in it. */
    const gapped = [box('P', 0, 0, 4, 2), box('Q', 0, 3, 4, 2), box('R', 0, 8, 4, 1)];
    const rows = (items: readonly DashboardItem[]) =>
        Object.fromEntries(items.map((item) => [item.id, item.y]));

    it('closes the gaps, keeps the order of the input and passes no widget', () => {
        const next = normaliseLayout([gapped[2]!, gapped[0]!, gapped[1]!], 12, 'vertical');
        expect(next.map((item) => [item.id, item.y])).toEqual([
            ['R', 4],
            ['P', 0],
            ['Q', 2],
        ]);
        // Without it nothing moves up.
        expect(rows(normaliseLayout(gapped, 12))).toEqual({ P: 0, Q: 3, R: 8 });
        // A wide widget holds what is under it down, a gap beside its support included.
        const held = [box('S', 0, 0, 1, 2), box('W', 0, 5, 2, 1), box('T', 1, 9, 1, 1)];
        expect(rows(normaliseLayout(held, 2, 'vertical'))).toEqual({ S: 0, W: 2, T: 3 });
    });

    it('swaps two neighbours once the asked row is past the other, and never before', () => {
        expect(rows(moveTo(gapped, 'P', { x: 0, y: 1 }, 12, 'vertical'))).toEqual({
            P: 0,
            Q: 2,
            R: 4,
        });
        expect(rows(moveTo(gapped, 'P', { x: 0, y: 2 }, 12, 'vertical'))).toEqual({
            Q: 0,
            P: 2,
            R: 4,
        });
        // Far below everything it ends on the last widget, not where it was asked.
        expect(rows(moveTo(gapped, 'P', { x: 0, y: 40 }, 12, 'vertical'))).toEqual({
            Q: 0,
            R: 2,
            P: 3,
        });
    });

    it('returns the layout as it was for a widget that ends where it was', () => {
        // T could rise beside S while M is away; M put back must not leave it there.
        const start = [box('S', 0, 0, 1, 1), box('M', 0, 1, 2, 1), box('T', 1, 2, 1, 1)];
        expect(moveTo(start, 'M', { x: 0, y: 1 }, 2, 'vertical')).toEqual(start);
    });

    it('raises a widget made narrower than what held it', () => {
        const start = [box('S', 2, 0, 2, 2), box('W', 0, 2, 4, 1)];
        expect(rows(resizeTo(start, 'W', { w: 3, h: 1 }, 12, 'vertical'))).toEqual({ S: 0, W: 2 });
        expect(rows(resizeTo(start, 'W', { w: 2, h: 1 }, 12, 'vertical'))).toEqual({ S: 0, W: 0 });
        expect(rows(resizeTo(start, 'W', { w: 2, h: 1 }, 12))).toEqual({ S: 0, W: 2 });
    });

    it('counts only the widgets pushed down, not the ones that rose', () => {
        const start = normaliseLayout(gapped, 12, 'vertical');
        expect(pushedCount(start, moveTo(start, 'P', { x: 0, y: 2 }, 12, 'vertical'), 'P')).toBe(0);
        expect(pushedCount(start, moveTo(start, 'R', { x: 0, y: 0 }, 12, 'vertical'), 'R')).toBe(2);
    });

    it('walks ArrowDown over the rows the widget would rise from, and stops at the last place', () => {
        const step = (at: DashboardCell, key: DashboardGridKey) =>
            dashboardMoveTarget(gapped, 'P', at, key, 12, 'ltr', 'vertical');
        expect(step({ x: 0, y: 0 }, 'ArrowDown')).toEqual({ x: 0, y: 2 });
        expect(step({ x: 0, y: 2 }, 'ArrowDown')).toEqual({ x: 0, y: 3 });
        expect(step({ x: 0, y: 3 }, 'ArrowDown')).toEqual({ x: 0, y: 3 });
        expect(step({ x: 0, y: 3 }, 'ArrowUp')).toEqual({ x: 0, y: 2 });
        expect(step({ x: 0, y: 2 }, 'ArrowUp')).toEqual({ x: 0, y: 0 });
        expect(step({ x: 0, y: 0 }, 'ArrowUp')).toEqual({ x: 0, y: 0 });
        // Off the column nothing holds it, so it ends in row 0.
        expect(step({ x: 0, y: 3 }, 'End')).toEqual({ x: 8, y: 0 });
        expect(step({ x: 0, y: 3 }, 'ArrowRight')).toEqual({ x: 1, y: 3 });
    });

    /** Layouts from a fixed seed, so a failure is the same failure on every run. */
    function layouts(count: number): { items: DashboardItem[]; columns: number }[] {
        let seed = 331;
        const below = (n: number) => {
            seed = (seed * 48271) % 2147483647;
            return seed % n;
        };
        return Array.from({ length: count }, () => {
            const columns = 2 + below(4);
            const items = Array.from({ length: 2 + below(5) }, (_, index) => {
                const w = 1 + below(Math.min(3, columns));
                return box('ABCDEFG'[index]!, below(columns - w + 1), below(6), w, 1 + below(3));
            });
            return { items, columns };
        });
    }

    it('gives one valid, gapless layout per cell, and says the row the widget ends in', () => {
        for (const { items, columns } of layouts(400)) {
            const start = normaliseLayout(items, columns, 'vertical');
            const settled = (next: DashboardItem[]) => {
                expect(noOverlap(next)).toBe(true);
                expect(normaliseLayout(next, columns, 'vertical')).toEqual(next);
            };
            settled(start);
            const a = at(start, 'A');
            const floor = Math.max(...start.map((item) => item.y + item.h));
            for (let x = 0; x <= columns - a.w; x += 1) {
                const ends = new Set<number>();
                for (let y = 0; y <= floor + 1; y += 1) {
                    const next = moveTo(items, 'A', { x, y }, columns, 'vertical');
                    settled(next);
                    const end = at(next, 'A');
                    expect(end.x).toBe(x);
                    if (x !== a.x || end.y !== a.y) expect(end.y).toBeLessThanOrEqual(y);
                    // The cell it ends in gives the same layout when it is asked for itself.
                    expect(moveTo(items, 'A', { x, y: end.y }, columns, 'vertical')).toEqual(next);
                    ends.add(end.y);
                }
                // ArrowDown from the top visits every row it can end in, once, and then stays.
                const walked: number[] = [];
                let cell: DashboardCell = { x, y: 0 };
                for (;;) {
                    walked.push(cell.y);
                    const down = dashboardMoveTarget(
                        items,
                        'A',
                        cell,
                        'ArrowDown',
                        columns,
                        'ltr',
                        'vertical',
                    );
                    if (down.y === cell.y) break;
                    cell = down;
                }
                expect(walked).toEqual([...ends].sort((one, two) => one - two));
                // And ArrowUp walks the same rows back.
                for (const row of walked.slice(0, -1).reverse()) {
                    cell = dashboardMoveTarget(
                        items,
                        'A',
                        cell,
                        'ArrowUp',
                        columns,
                        'ltr',
                        'vertical',
                    );
                    expect(cell).toEqual({ x, y: row });
                }
            }
            for (let w = 1; w <= columns; w += 1) {
                for (let h = 1; h <= 4; h += 1) {
                    const next = resizeTo(items, 'A', { w, h }, columns, 'vertical');
                    settled(next);
                    const end = at(next, 'A');
                    if (end.w >= a.w) expect(end.y).toBe(a.y);
                    else expect(end.y).toBeLessThanOrEqual(a.y);
                    if (end.w === a.w && end.h === a.h) expect(next).toEqual(start);
                }
            }
        }
    });
});

describe('firstFreePlace', () => {
    it('finds the first cell a widget fits', () => {
        expect(firstFreePlace(base, { w: 4, h: 2 }, 12)).toEqual({ x: 0, y: 6 });
        expect(firstFreePlace([], { w: 3, h: 2 }, 12)).toEqual({ x: 0, y: 0 });
        expect(firstFreePlace([], { w: 13, h: 1 }, 12)).toEqual({ x: 0, y: 0 });
        expect(firstFreePlace([base[0]!], { w: 3, h: 2 }, 12)).toEqual({ x: 3, y: 0 });
    });
});

describe('cellAt', () => {
    const rect = { left: 0, top: 0, right: 1188, width: 1188 };

    it('snaps a point to the nearest grid line', () => {
        expect(cellAt({ x: 149, y: 33 }, rect, 12, 56, 12)).toEqual({ x: 1, y: 0 });
        expect(cellAt({ x: 151, y: 35 }, rect, 12, 56, 12)).toEqual({ x: 2, y: 1 });
    });

    it('counts the columns from the right edge in rtl', () => {
        expect(cellAt({ x: 1037, y: 0 }, rect, 12, 56, 12, 'rtl').x).toBe(2);
    });
});

describe('dashboardKeyAction', () => {
    it('reads the side arrows only while carried', () => {
        expect(dashboardKeyAction(' ', false)).toBe('lift');
        expect(dashboardKeyAction('Enter', false)).toBe('lift');
        expect(dashboardKeyAction('ArrowLeft', false)).toBeNull();
        expect(dashboardKeyAction('ArrowLeft', true)).toBe('move');
        expect(dashboardKeyAction('ArrowRight', true)).toBe('move');
        expect(dashboardKeyAction('Escape', true)).toBe('cancel');
        expect(dashboardKeyAction('Tab', true)).toBe('tab-drop');
        expect(dashboardKeyAction('x', true)).toBeNull();
    });
});

describe('dashboardMoveTarget', () => {
    it('moves one cell and stops at the ends', () => {
        expect(dashboardMoveTarget(base, 'D', { x: 9, y: 0 }, 'ArrowRight', 12)).toEqual({
            x: 9,
            y: 0,
        });
        expect(dashboardMoveTarget(base, 'D', { x: 9, y: 0 }, 'ArrowDown', 12)).toEqual({
            x: 9,
            y: 1,
        });
        expect(dashboardMoveTarget(base, 'D', { x: 9, y: 0 }, 'ArrowUp', 12)).toEqual({
            x: 9,
            y: 0,
        });
    });

    it('stops one row below the lowest other widget', () => {
        expect(dashboardMoveTarget(base, 'F', { x: 8, y: 6 }, 'ArrowDown', 12)).toEqual({
            x: 8,
            y: 6,
        });
        expect(dashboardMoveTarget(base, 'F', { x: 8, y: 9 }, 'ArrowDown', 12).y).toBe(9);
    });

    it('goes to the first and the last column the widget fits', () => {
        expect(dashboardMoveTarget(base, 'F', { x: 8, y: 2 }, 'Home', 12)).toEqual({
            x: 0,
            y: 2,
        });
        expect(dashboardMoveTarget(base, 'B', { x: 3, y: 0 }, 'End', 12)).toEqual({
            x: 9,
            y: 0,
        });
    });

    it('reads the side arrows in the reading direction', () => {
        expect(dashboardMoveTarget(base, 'B', { x: 3, y: 0 }, 'ArrowLeft', 12, 'rtl')).toEqual({
            x: 4,
            y: 0,
        });
        expect(dashboardMoveTarget(base, 'B', { x: 3, y: 0 }, 'ArrowLeft', 12)).toEqual({
            x: 2,
            y: 0,
        });
    });
});

describe('dashboardResizeTarget', () => {
    it('grows and shrinks one cell and names a limit it reaches', () => {
        expect(dashboardResizeTarget(base, 'A', { w: 3, h: 2 }, 'ArrowDown', 12)).toEqual({
            w: 3,
            h: 3,
            limit: null,
        });
        expect(dashboardResizeTarget(base, 'A', { w: 3, h: 3 }, 'ArrowDown', 12)).toEqual({
            w: 3,
            h: 3,
            limit: 'atMostTall',
        });
        expect(dashboardResizeTarget(base, 'A', { w: 3, h: 3 }, 'ArrowLeft', 12)).toEqual({
            w: 2,
            h: 3,
            limit: null,
        });
        expect(dashboardResizeTarget(base, 'A', { w: 2, h: 3 }, 'ArrowLeft', 12)).toEqual({
            w: 2,
            h: 3,
            limit: 'atLeastWide',
        });
        expect(dashboardResizeTarget(base, 'A', { w: 3, h: 2 }, 'Home', 12)).toEqual({
            w: 3,
            h: 2,
            limit: null,
        });
    });

    it('widens with ArrowLeft in rtl', () => {
        expect(dashboardResizeTarget(base, 'A', { w: 3, h: 2 }, 'ArrowLeft', 12, 'rtl').w).toBe(4);
    });
});
