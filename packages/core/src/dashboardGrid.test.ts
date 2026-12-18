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
