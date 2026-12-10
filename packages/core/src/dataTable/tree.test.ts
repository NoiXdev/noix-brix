import { describe, expect, it } from 'vitest';
import { treeKeyAction, treeRows, type TreeRow } from './tree';

interface Part {
    id: number;
    p: number | null;
}

const keyOf = (row: Part) => row.id;
const parentOf = (row: Part) => row.p;

const rows: Part[] = [
    { id: 1, p: null },
    { id: 2, p: 1 },
    { id: 3, p: 2 },
    { id: 4, p: null },
    { id: 5, p: 9 },
];

const shape = (out: TreeRow<Part>[]) => out.map((t) => [t.key, t.level, t.position, t.setSize]);

describe('treeRows', () => {
    it('draws children under their parent and leaves out what a closed row holds', () => {
        const out = treeRows(rows, keyOf, parentOf, new Set([1]));
        // 3 is hidden under the closed 2; 5 names no row and is drawn at level 1.
        expect(shape(out)).toEqual([
            [1, 1, 1, 3],
            [2, 2, 1, 1],
            [4, 1, 2, 3],
            [5, 1, 3, 3],
        ]);
        expect(out[0]).toMatchObject({ hasChildren: true, open: true, parent: null });
        expect(out[1]).toMatchObject({ hasChildren: true, open: false, parent: 1 });
        expect(out[2]).toMatchObject({ hasChildren: false, open: false, parent: null });
        // An orphan's parent is the root: its key names no row.
        expect(out[3]).toMatchObject({ parent: null });
    });

    it('draws every level when every parent is open', () => {
        const out = treeRows(rows, keyOf, parentOf, new Set([1, 2]));
        expect(shape(out)).toEqual([
            [1, 1, 1, 3],
            [2, 2, 1, 1],
            [3, 3, 1, 1],
            [4, 1, 2, 3],
            [5, 1, 3, 3],
        ]);
    });

    it('draws nothing under a parent whose own parent is closed, even if it is open', () => {
        const out = treeRows(rows, keyOf, parentOf, new Set([2]));
        expect(out.map((t) => t.key)).toEqual([1, 4, 5]);
    });

    it('keeps the given order among siblings, wherever the children stand in the list', () => {
        const given: Part[] = [
            { id: 11, p: 1 },
            { id: 1, p: null },
            { id: 10, p: 1 },
        ];
        const out = treeRows(given, keyOf, parentOf, new Set([1]));
        expect(shape(out)).toEqual([
            [1, 1, 1, 1],
            [11, 2, 1, 2],
            [10, 2, 2, 2],
        ]);
    });

    it('breaks a cycle at the row that closes it, drawn at level 1, and never loops', () => {
        // a -> b -> a: 1's parent is 2 and 2's parent is 1. 1 comes first, so it is the root of
        // the cycle and 2 hangs under it; the edge back from 1 to 2 is the one left out.
        const cycle: Part[] = [
            { id: 1, p: 2 },
            { id: 2, p: 1 },
        ];
        const out = treeRows(cycle, keyOf, parentOf, new Set([1, 2]));
        expect(shape(out)).toEqual([
            [1, 1, 1, 1],
            [2, 2, 1, 1],
        ]);
        expect(out[0]).toMatchObject({ parent: null, hasChildren: true });
        expect(out[1]).toMatchObject({ parent: 1, hasChildren: false });
    });

    it('treats a row that names itself as its parent as a root', () => {
        const out = treeRows([{ id: 1, p: 1 }], keyOf, parentOf, new Set([1]));
        expect(out).toEqual([
            expect.objectContaining({ key: 1, level: 1, parent: null, hasChildren: false }),
        ]);
    });

    it('draws a deep branch with its true levels', () => {
        const deep: Part[] = Array.from({ length: 7 }, (_, i) => ({
            id: i + 1,
            p: i === 0 ? null : i,
        }));
        const out = treeRows(deep, keyOf, parentOf, new Set([1, 2, 3, 4, 5, 6]));
        expect(out.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it('gives nothing for no rows', () => {
        expect(treeRows([], keyOf, parentOf, new Set())).toEqual([]);
    });
});

describe('treeKeyAction', () => {
    const out = treeRows(rows, keyOf, parentOf, new Set([1]));
    const [open, closed, leafRoot] = out as [TreeRow<Part>, TreeRow<Part>, TreeRow<Part>];

    it('opens a closed row and moves into an open one on ArrowRight', () => {
        expect(treeKeyAction('ArrowRight', closed)).toBe('open');
        expect(treeKeyAction('ArrowRight', open)).toBe('first-child');
        expect(treeKeyAction('ArrowRight', leafRoot)).toBeNull();
    });

    it('closes an open row and moves to the parent otherwise on ArrowLeft', () => {
        expect(treeKeyAction('ArrowLeft', open)).toBe('close');
        expect(treeKeyAction('ArrowLeft', closed)).toBe('parent');
        expect(treeKeyAction('ArrowLeft', leafRoot)).toBeNull();
    });

    // Fails if: a right-to-left page keeps the physical keys (the treegrid pattern mirrors them).
    it('mirrors the side arrows for a right-to-left reading direction', () => {
        expect(treeKeyAction('ArrowLeft', closed, 'rtl')).toBe('open');
        expect(treeKeyAction('ArrowLeft', open, 'rtl')).toBe('first-child');
        expect(treeKeyAction('ArrowRight', open, 'rtl')).toBe('close');
        expect(treeKeyAction('ArrowRight', closed, 'rtl')).toBe('parent');
        expect(treeKeyAction('ArrowRight', closed, 'ltr')).toBe('open');
        expect(treeKeyAction('ArrowLeft', open, 'ltr')).toBe('close');
    });

    it('has nothing to say about any other key', () => {
        for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter', ' ', 'Escape']) {
            expect(treeKeyAction(key, closed)).toBeNull();
        }
    });
});

describe('treeRows on a deep chain', () => {
    // Fails if: the cycle walk or the drawing recurses or walks to the root once per row, which
    // overflowed the stack on a chain of five thousand rows.
    it('draws a chain of twenty thousand rows without overflowing', () => {
        const chain = Array.from({ length: 20000 }, (_, i) => ({
            id: i,
            p: i === 0 ? null : i - 1,
        }));
        const open = new Set(chain.map((r) => r.id));
        const out = treeRows(chain, keyOf, parentOf, open);
        expect(out).toHaveLength(20000);
        expect(out.at(-1)!.level).toBe(20000);
    });

    it('still breaks a long cycle at its first row', () => {
        const ring = Array.from({ length: 5000 }, (_, i) => ({ id: i, p: i === 0 ? 4999 : i - 1 }));
        const out = treeRows(ring, keyOf, parentOf, new Set(ring.map((r) => r.id)));
        expect(out[0]!.key).toBe(0);
        expect(out[0]!.level).toBe(1);
        expect(out).toHaveLength(5000);
    });
});
