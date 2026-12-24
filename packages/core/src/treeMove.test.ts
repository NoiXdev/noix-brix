import { describe, expect, it } from 'vitest';
import { treeNavVisible } from './treeNav';
import {
    moveTreeRow,
    treeCarryHome,
    treeCarryKey,
    treeCarryResolve,
    treeCarryWords,
    treePointerPlace,
    treeSubtree,
    type TreeMoveNode,
} from './treeMove';
import * as navMove from './treeNavMove';

// The catalogue's part categories, as the stage 20 page draws them.
const CATEGORIES: TreeMoveNode[] = [
    { key: 'drivetrain', label: 'Drivetrain' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains' },
    { key: 'cassettes', parentKey: 'drivetrain', label: 'Cassettes' },
    { key: 'chainrings', parentKey: 'drivetrain', label: 'Chainrings' },
    { key: 'brakes', label: 'Brakes' },
    { key: 'pads', parentKey: 'brakes', label: 'Pads' },
    { key: 'rotors', parentKey: 'brakes', label: 'Rotors' },
    { key: 'wheels', label: 'Wheels' },
    { key: 'tools', label: 'Tools' },
];

const order = (rows: readonly TreeMoveNode[]) =>
    rows.map((row) => `${row.parentKey ?? '-'}/${row.key}`);

describe('the neutral tree move', () => {
    it('is what the tree navigation ships under its own names', () => {
        expect(navMove.moveTreeNavRow).toBe(moveTreeRow);
        expect(navMove.treeNavCarryHome).toBe(treeCarryHome);
        expect(navMove.treeNavCarryKey).toBe(treeCarryKey);
        expect(navMove.treeNavCarryResolve).toBe(treeCarryResolve);
        expect(navMove.treeNavCarryWords).toBe(treeCarryWords);
        expect(navMove.treeNavPointerPlace).toBe(treePointerPlace);
        expect(navMove.treeNavSubtree).toBe(treeSubtree);
    });

    it('moves a row under a leaf, which then holds it', () => {
        const moved = moveTreeRow(CATEGORIES, { key: 'chains', parentKey: 'rotors', index: 0 });
        expect(order(moved)).toEqual([
            '-/drivetrain',
            'drivetrain/cassettes',
            'drivetrain/chainrings',
            '-/brakes',
            'brakes/pads',
            'brakes/rotors',
            'rotors/chains',
            '-/wheels',
            '-/tools',
        ]);
        // The input is never changed.
        expect(CATEGORIES[1]!.parentKey).toBe('drivetrain');
    });

    it('never moves a row into its own sub-tree', () => {
        expect([...treeSubtree(CATEGORIES, 'drivetrain')].sort()).toEqual(
            ['cassettes', 'chainrings', 'chains', 'drivetrain'].sort(),
        );
        const same = moveTreeRow(CATEGORIES, { key: 'drivetrain', parentKey: 'chains', index: 0 });
        expect(order(same)).toEqual(order(CATEGORIES));
    });

    it('takes a carried row into the leaf above with the inward arrow, in the reading direction', () => {
        const open = ['drivetrain', 'brakes'];
        // Chains below Chainrings: the leaf above is Chainrings.
        let place = treeCarryHome(CATEGORIES, 'chains');
        place = treeCarryKey(CATEGORIES, open, 'chains', place, 'ArrowDown')!.place;
        place = treeCarryKey(CATEGORIES, open, 'chains', place, 'ArrowDown')!.place;
        expect(treeCarryResolve(CATEGORIES, 'chains', place)).toEqual({
            parentKey: 'drivetrain',
            index: 2,
        });
        const into = treeCarryKey(CATEGORIES, open, 'chains', place, 'ArrowRight')!;
        expect(treeCarryResolve(CATEGORIES, 'chains', into.place)).toEqual({
            parentKey: 'chainrings',
            index: 0,
        });
        // A leaf has no children to open.
        expect(into.open).toBeUndefined();
        expect(treeCarryWords(CATEGORIES, 'chains', into.place)).toEqual({
            folder: 'Chainrings',
            position: 1,
            count: 1,
        });
        // In a right-to-left page ArrowLeft is the inward arrow.
        const rtl = treeCarryKey(CATEGORIES, open, 'chains', place, 'ArrowLeft', 'rtl')!;
        expect(treeCarryResolve(CATEGORIES, 'chains', rtl.place).parentKey).toBe('chainrings');
    });

    it("reads a leaf's middle half as into it, and its quarters as beside it", () => {
        const drawn = treeNavVisible(CATEGORIES, ['drivetrain', 'brakes']);
        const rects = drawn.map((_, index) => ({ top: index * 40, bottom: index * 40 + 40 }));
        const at = drawn.findIndex((row) => row.row.key === 'rotors');
        const middle = treePointerPlace(CATEGORIES, drawn, rects, at * 40 + 20, 'chains')!;
        expect(middle.into).toBe('rotors');
        expect(middle.line).toBeNull();
        const top = treePointerPlace(CATEGORIES, drawn, rects, at * 40 + 4, 'chains')!;
        expect(top.into).toBeNull();
        expect(top.line).toEqual({ key: 'rotors', edge: 'before' });
        // Over the dragged row's own sub-tree there is no target.
        const own = drawn.findIndex((row) => row.row.key === 'cassettes');
        expect(treePointerPlace(CATEGORIES, drawn, rects, own * 40 + 20, 'drivetrain')).toBeNull();
    });
});
