import { describe, expect, it } from 'vitest';
import { treeNavVisible, type TreeNavNode } from './treeNav';
import {
    moveTreeNavRow,
    treeNavCarryHome,
    treeNavCarryKey,
    treeNavCarryResolve,
    treeNavCarryWords,
    treeNavPointerPlace,
    treeNavSubtree,
    type TreeNavCarryPlace,
} from './treeNavMove';

// The front desk's folders, as the approved page draws them.
const DESK: TreeNavNode[] = [
    { key: 'inbox', label: 'Inbox' },
    { key: 'suppliers', label: 'Suppliers' },
    { key: 'tyres', parentKey: 'suppliers', label: 'Tyres' },
    { key: 'brakes', parentKey: 'suppliers', label: 'Brakes and cables' },
    { key: 'frames', parentKey: 'suppliers', label: 'Frame builders' },
    { key: 'lugs', parentKey: 'frames', label: 'Lugs' },
    { key: 'customers', label: 'Customers' },
    { key: 'fitting', parentKey: 'customers', label: 'Fitting requests' },
    { key: 'bench', label: 'Bench notes' },
];

const order = (rows: readonly TreeNavNode[]) =>
    rows.map((row) => `${row.parentKey ?? '-'}/${row.key}`);

describe('treeNavSubtree', () => {
    it('holds the row and every row below it', () => {
        expect([...treeNavSubtree(DESK, 'suppliers')].sort()).toEqual(
            ['brakes', 'frames', 'lugs', 'suppliers', 'tyres'].sort(),
        );
        expect([...treeNavSubtree(DESK, 'bench')]).toEqual(['bench']);
        expect([...treeNavSubtree(DESK, 'nothing')]).toEqual([]);
    });

    it('survives a cycle', () => {
        const rows = [
            { key: 'a', parentKey: 'b', label: 'A' },
            { key: 'b', parentKey: 'a', label: 'B' },
        ];
        expect([...treeNavSubtree(rows, 'a')].sort()).toEqual(['a', 'b']);
    });
});

describe('moveTreeNavRow', () => {
    it('puts a row into another folder at an index among its new siblings', () => {
        const moved = moveTreeNavRow(DESK, { key: 'fitting', parentKey: 'suppliers', index: 2 });
        const kids = moved.filter((row) => row.parentKey === 'suppliers').map((row) => row.key);
        expect(kids).toEqual(['tyres', 'brakes', 'fitting', 'frames']);
        expect(moved.find((row) => row.key === 'fitting')!.parentKey).toBe('suppliers');
        // The input is never changed.
        expect(DESK.find((row) => row.key === 'fitting')!.parentKey).toBe('customers');
    });

    it('appends at the end and moves to the top with a null parent', () => {
        const end = moveTreeNavRow(DESK, { key: 'inbox', parentKey: 'customers', index: 1 });
        expect(end.filter((row) => row.parentKey === 'customers').map((row) => row.key)).toEqual([
            'fitting',
            'inbox',
        ]);
        const top = moveTreeNavRow(DESK, { key: 'lugs', parentKey: null, index: 0 });
        expect(treeNavVisible(top, []).map((row) => row.row.key)).toEqual([
            'lugs',
            'inbox',
            'suppliers',
            'customers',
            'bench',
        ]);
        expect(top.find((row) => row.key === 'lugs')!.parentKey).toBeNull();
    });

    it('takes the sub-rows along, because they name the moved row', () => {
        const moved = moveTreeNavRow(DESK, { key: 'frames', parentKey: 'customers', index: 0 });
        const drawn = treeNavVisible(moved, ['suppliers', 'customers', 'frames']);
        expect(drawn.map((row) => `${row.level}:${row.row.key}`)).toEqual([
            '1:inbox',
            '1:suppliers',
            '2:tyres',
            '2:brakes',
            '1:customers',
            '2:frames',
            '3:lugs',
            '2:fitting',
            '1:bench',
        ]);
    });

    it('clamps the index and refuses a move into the row itself or below it', () => {
        const far = moveTreeNavRow(DESK, { key: 'bench', parentKey: 'customers', index: 99 });
        expect(far.filter((row) => row.parentKey === 'customers').map((row) => row.key)).toEqual([
            'fitting',
            'bench',
        ]);
        expect(
            order(moveTreeNavRow(DESK, { key: 'suppliers', parentKey: 'lugs', index: 0 })),
        ).toEqual(order(DESK));
        expect(order(moveTreeNavRow(DESK, { key: 'gone', parentKey: null, index: 0 }))).toEqual(
            order(DESK),
        );
    });

    it('reads a parent no row has as the top', () => {
        const moved = moveTreeNavRow(DESK, { key: 'tyres', parentKey: 'nowhere', index: 1 });
        expect(treeNavVisible(moved, []).map((row) => row.row.key)).toEqual([
            'inbox',
            'tyres',
            'suppliers',
            'customers',
            'bench',
        ]);
    });
});

describe('the carry place', () => {
    it('is the row own place at home, held by its neighbours', () => {
        expect(treeNavCarryHome(DESK, 'brakes')).toEqual({
            parentKey: 'suppliers',
            after: 'tyres',
            before: 'frames',
            slot: 1,
        });
        expect(treeNavCarryHome(DESK, 'inbox')).toEqual({
            parentKey: null,
            after: null,
            before: 'suppliers',
            slot: 0,
        });
    });

    it('resolves to an index by its neighbours, so rows added under a carry keep it', () => {
        const place: TreeNavCarryPlace = {
            parentKey: 'suppliers',
            after: 'tyres',
            before: 'frames',
            slot: 1,
        };
        const added = [{ key: 'new', parentKey: 'suppliers', label: 'New' }, ...DESK];
        expect(treeNavCarryResolve(added, 'bench', place)).toEqual({
            parentKey: 'suppliers',
            index: 2,
        });
        const gone = DESK.filter((row) => row.key !== 'tyres');
        expect(treeNavCarryResolve(gone, 'bench', place)).toEqual({
            parentKey: 'suppliers',
            index: 1,
        });
    });

    it('falls back to the end of the top when the parent left the rows', () => {
        const place: TreeNavCarryPlace = {
            parentKey: 'customers',
            after: null,
            before: null,
            slot: 0,
        };
        const gone = DESK.filter((row) => row.parentKey !== 'customers' && row.key !== 'customers');
        expect(treeNavCarryResolve(gone, 'lugs', place)).toEqual({ parentKey: null, index: 3 });
    });

    it('says where it is: the folder, the position and the count', () => {
        expect(treeNavCarryWords(DESK, 'fitting', treeNavCarryHome(DESK, 'fitting'))).toEqual({
            folder: 'Customers',
            position: 1,
            count: 1,
        });
        expect(
            treeNavCarryWords(DESK, 'fitting', {
                parentKey: 'suppliers',
                after: 'brakes',
                before: 'frames',
                slot: 2,
            }),
        ).toEqual({ folder: 'Suppliers', position: 3, count: 4 });
        expect(treeNavCarryWords(DESK, 'inbox', treeNavCarryHome(DESK, 'inbox'))).toEqual({
            folder: null,
            position: 1,
            count: 4,
        });
    });
});

describe('treeNavCarryKey', () => {
    const OPEN = ['suppliers', 'customers'];
    /** Steps a carry of `key` through `keys`, from its home, and lists each resolved place. */
    function walk(key: string, keys: string[], open = OPEN, dir: 'ltr' | 'rtl' = 'ltr') {
        let place = treeNavCarryHome(DESK, key);
        let shown = [...open];
        const out: string[] = [];
        for (const pressed of keys) {
            const next = treeNavCarryKey(DESK, shown, key, place, pressed, dir);
            if (next === null) {
                out.push('none');
                continue;
            }
            place = next.place;
            if (next.open !== undefined) shown = [...shown, next.open];
            const at = treeNavCarryResolve(DESK, key, place);
            out.push(`${at.parentKey ?? '-'}@${at.index}${next.open ? `+${next.open}` : ''}`);
        }
        return out;
    }

    it('moves through the gaps on ArrowUp and ArrowDown, keeping the depth it can', () => {
        // Bench notes at the top, moving up past Customers' open folder.
        // Bench notes at the end of the top, moving up into Customers (open, so the only gap
        // under it is inside it), then past Frame builders (shut) and up through Suppliers.
        expect(walk('bench', ['ArrowUp', 'ArrowUp', 'ArrowUp'])).toEqual([
            'customers@0',
            'suppliers@3',
            'suppliers@2',
        ]);
    });

    it('clamps at the ends', () => {
        expect(walk('inbox', ['ArrowUp'])).toEqual(['-@0']);
        expect(walk('inbox', ['End', 'ArrowDown'])).toEqual(['-@3', '-@3']);
    });

    it('goes into the folder above on ArrowRight and out on ArrowLeft', () => {
        expect(walk('bench', ['ArrowRight', 'ArrowLeft', 'ArrowLeft'])).toEqual([
            'customers@1',
            '-@3',
            '-@3',
        ]);
    });

    it('opens a shut folder it goes into', () => {
        expect(walk('bench', ['ArrowRight'], ['suppliers'])).toEqual(['customers@1+customers']);
    });

    it('follows the reading direction for the depth keys', () => {
        expect(walk('bench', ['ArrowLeft'], OPEN, 'rtl')).toEqual(['customers@1']);
    });

    it('never passes into a shut folder on ArrowUp or ArrowDown', () => {
        // Frame builders is shut (its Lugs hidden): Tyres passes it as a sibling, then enters
        // Customers, which is open.
        expect(walk('tyres', ['ArrowDown', 'ArrowDown', 'ArrowDown'])).toEqual([
            'suppliers@1',
            'suppliers@2',
            'customers@0',
        ]);
    });

    it('never nests under a leaf on the way, only on ArrowRight', () => {
        // Tyres, first in Suppliers, steps up out of it: after Inbox, not into it.
        expect(walk('tyres', ['ArrowUp'])).toEqual(['-@1']);
        expect(walk('tyres', ['ArrowUp', 'ArrowRight'])).toEqual(['-@1', 'inbox@0']);
    });

    // Fails if: End keeps a deep row's depth instead of going to the end of the top level.
    it('takes End to the last place of the top level from any depth', () => {
        // Without Bench notes the last drawn row is Customers' child, at the tyres' own depth.
        const rows = DESK.filter((row) => row.key !== 'bench');
        const step = treeNavCarryKey(rows, OPEN, 'tyres', treeNavCarryHome(rows, 'tyres'), 'End');
        expect(treeNavCarryResolve(rows, 'tyres', step!.place)).toEqual({
            parentKey: null,
            index: 3,
        });
    });

    it('takes Home and End and refuses other keys', () => {
        expect(walk('fitting', ['Home', 'End', 'x'])).toEqual(['-@0', '-@4', 'none']);
    });
});

describe('treeNavPointerPlace', () => {
    // Every drawn row 30px high, from y 0.
    const OPEN = ['suppliers', 'customers'];
    const drawn = treeNavVisible(DESK, OPEN);
    const rects = drawn.map((_, index) => ({ top: index * 30, bottom: index * 30 + 30 }));
    const at = (key: string, y: number) => {
        const index = drawn.findIndex((row) => row.row.key === key);
        return index * 30 + y;
    };
    const place = (carried: string, y: number) => {
        const found = treeNavPointerPlace(DESK, drawn, rects, y, carried);
        if (found === null) return null;
        const resolved = treeNavCarryResolve(DESK, carried, found.place);
        return {
            to: `${resolved.parentKey ?? '-'}@${resolved.index}`,
            line: found.line && `${found.line.edge}:${found.line.key}`,
            into: found.into,
        };
    };

    it('reads the top quarter as before the row and the bottom quarter as after it', () => {
        expect(place('bench', at('brakes', 2))).toEqual({
            to: 'suppliers@1',
            line: 'before:brakes',
            into: null,
        });
        expect(place('bench', at('brakes', 28))).toEqual({
            to: 'suppliers@2',
            line: 'after:brakes',
            into: null,
        });
    });

    it('reads the middle half as into the row, at the end of its children', () => {
        expect(place('bench', at('frames', 15))).toEqual({
            to: 'frames@1',
            line: null,
            into: 'frames',
        });
    });

    it('reads after an open folder that shows children as before its first child', () => {
        expect(place('bench', at('customers', 28))).toEqual({
            to: 'customers@0',
            line: 'before:fitting',
            into: null,
        });
    });

    it('reads below the last row as the end of the top', () => {
        expect(place('tyres', drawn.length * 30 + 5)).toEqual({
            to: '-@4',
            line: 'after:bench',
            into: null,
        });
    });

    it('refuses the carried row and every row below it', () => {
        expect(place('suppliers', at('suppliers', 15))).toBeNull();
        expect(place('suppliers', at('brakes', 2))).toBeNull();
    });
});

// Fails if: a carried row goes into a folder whose children are not loaded yet, where the rows it
// does not hold would land round it.
describe('a folder that waits for its children', () => {
    const rows: TreeNavNode[] = [
        { key: 'inbox', label: 'Inbox' },
        { key: 'stock', label: 'Stock list', unloaded: true },
        { key: 'bench', label: 'Bench notes' },
    ];

    it('is never gone into by the keyboard, shut or open', () => {
        for (const open of [[], ['stock']]) {
            const home = treeNavCarryHome(rows, 'bench');
            const right = treeNavCarryKey(rows, open, 'bench', home, 'ArrowRight');
            expect(right?.open).toBeUndefined();
            expect(treeNavCarryResolve(rows, 'bench', right!.place)).toEqual({
                parentKey: null,
                index: 2,
            });
            const up = treeNavCarryKey(rows, open, 'bench', home, 'ArrowUp');
            expect(treeNavCarryResolve(rows, 'bench', up!.place)).toEqual({
                parentKey: null,
                index: 1,
            });
        }
    });

    it('is no pointer target: its halves are the places before and after it', () => {
        const drawn = treeNavVisible(rows, ['stock']);
        const rects = drawn.map((_, index) => ({ top: index * 30, bottom: index * 30 + 30 }));
        const middle = (y: number) => treeNavPointerPlace(rows, drawn, rects, 30 + y, 'bench');
        expect(middle(10)).toMatchObject({ line: { key: 'stock', edge: 'before' }, into: null });
        expect(middle(20)).toMatchObject({ line: { key: 'stock', edge: 'after' }, into: null });
    });

    it('is gone into once a row names it as its parent', () => {
        const held = [...rows, { key: 'chains', parentKey: 'stock', label: 'Chains' }];
        const home = treeNavCarryHome(held, 'bench');
        const right = treeNavCarryKey(held, ['stock'], 'bench', home, 'ArrowRight');
        expect(treeNavCarryResolve(held, 'bench', right!.place).parentKey).toBe('stock');
    });
});
