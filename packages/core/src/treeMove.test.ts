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

    describe('with an accepts predicate', () => {
        const open = ['drivetrain', 'brakes'];
        // Only the two folders and the top take rows: a leaf holds nothing.
        const folders = new Set(['drivetrain', 'brakes']);
        const accepts = (parentKey: string | null) => parentKey === null || folders.has(parentKey);

        it('offers every place it allows exactly as without it', () => {
            let place = treeCarryHome(CATEGORIES, 'chains');
            for (const pressed of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
                const plain = treeCarryKey(CATEGORIES, open, 'chains', place, pressed)!;
                const asked = treeCarryKey(
                    CATEGORIES,
                    open,
                    'chains',
                    place,
                    pressed,
                    'ltr',
                    () => true,
                )!;
                expect(asked).toEqual(plain);
                place = plain.place;
            }
        });

        it('never goes into a row it refuses: the inward arrow stays put', () => {
            let place = treeCarryHome(CATEGORIES, 'chains');
            place = treeCarryKey(CATEGORIES, open, 'chains', place, 'ArrowDown')!.place;
            place = treeCarryKey(CATEGORIES, open, 'chains', place, 'ArrowDown')!.place;
            const into = treeCarryKey(
                CATEGORIES,
                open,
                'chains',
                place,
                'ArrowRight',
                'ltr',
                accepts,
            )!;
            expect(into.place).toEqual(place);
            expect(treeCarryResolve(CATEGORIES, 'chains', into.place).parentKey).toBe('drivetrain');
        });

        it('skips a refused place on the way down, to the next it allows', () => {
            // Only the top takes rows: from Chains in Drivetrain, ArrowLeft goes out to the top.
            const topOnly = (parentKey: string | null) => parentKey === null;
            const home = treeCarryHome(CATEGORIES, 'chains');
            const down = treeCarryKey(
                CATEGORIES,
                open,
                'chains',
                home,
                'ArrowDown',
                'ltr',
                topOnly,
            )!;
            expect(treeCarryResolve(CATEGORIES, 'chains', down.place).parentKey).toBeNull();
            // Between two siblings there is no level out, so the outward arrow keeps the place.
            const out = treeCarryKey(
                CATEGORIES,
                open,
                'chains',
                home,
                'ArrowLeft',
                'ltr',
                topOnly,
            )!;
            expect(out.place).toEqual(home);
        });

        it('stays where it is when no place is left in the direction', () => {
            const none = () => false;
            const home = treeCarryHome(CATEGORIES, 'chains');
            expect(
                treeCarryKey(CATEGORIES, open, 'chains', home, 'ArrowDown', 'ltr', none),
            ).toEqual({
                place: home,
            });
            // A key that is not a carry key is still nobody's.
            expect(treeCarryKey(CATEGORIES, open, 'chains', home, 'x', 'ltr', none)).toBeNull();
        });

        it("reads a refused row's halves as the places beside it, and a refused place as none", () => {
            const drawn = treeNavVisible(CATEGORIES, open);
            const rects = drawn.map((_, index) => ({ top: index * 40, bottom: index * 40 + 40 }));
            const at = drawn.findIndex((row) => row.row.key === 'rotors');
            const middle = treePointerPlace(
                CATEGORIES,
                drawn,
                rects,
                at * 40 + 15,
                'chains',
                accepts,
            )!;
            expect(middle.into).toBeNull();
            expect(middle.line).toEqual({ key: 'rotors', edge: 'before' });
            const lower = treePointerPlace(
                CATEGORIES,
                drawn,
                rects,
                at * 40 + 25,
                'chains',
                accepts,
            )!;
            expect(lower.line).toEqual({ key: 'rotors', edge: 'after' });
            // Only the top: a place inside Brakes is none at all.
            const topOnly = (parentKey: string | null) => parentKey === null;
            expect(
                treePointerPlace(CATEGORIES, drawn, rects, at * 40 + 15, 'chains', topOnly),
            ).toBeNull();
            // Without the predicate the middle half is into the leaf, as before.
            expect(treePointerPlace(CATEGORIES, drawn, rects, at * 40 + 15, 'chains')!.into).toBe(
                'rotors',
            );
        });
    });
});
