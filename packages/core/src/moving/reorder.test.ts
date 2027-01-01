import { describe, expect, it } from 'vitest';
import {
    boardTarget,
    carryEscapeGuard,
    carryPlaceOf,
    carryPlaceOfTarget,
    groupPlaces,
    groupTarget,
    isHeldCarryKey,
    nearestGroupPlace,
    moveItem,
    placeCarried,
    reorderKeyAction,
    reorderTarget,
    type SortableGroupList,
} from './reorder';

describe('moveItem', () => {
    it('moves one item and returns a copy', () => {
        const items = ['frame', 'wheels', 'lube', 'brakes', 'ride'];
        const moved = moveItem(items, 2, 1);
        expect(moved).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
        expect(items).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        expect(moved).not.toBe(items);
    });

    it('moves down and to either end', () => {
        expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    });

    it('returns an unchanged copy for a move to the same place or out of range', () => {
        const items = ['a', 'b'];
        expect(moveItem(items, 1, 1)).toEqual(['a', 'b']);
        expect(moveItem(items, 1, 1)).not.toBe(items);
        expect(moveItem(items, 5, 0)).toEqual(['a', 'b']);
        expect(moveItem(items, 0, -1)).toEqual(['a', 'b']);
    });
});

describe('reorderTarget', () => {
    const free = [false, false, false, false, false];

    it('moves one place and clamps at both ends', () => {
        expect(reorderTarget(2, 'ArrowUp', free)).toBe(1);
        expect(reorderTarget(2, 'ArrowDown', free)).toBe(3);
        expect(reorderTarget(0, 'ArrowUp', free)).toBe(0);
        expect(reorderTarget(4, 'ArrowDown', free)).toBe(4);
    });

    it('goes to the first and the last place', () => {
        expect(reorderTarget(2, 'Home', free)).toBe(0);
        expect(reorderTarget(2, 'End', free)).toBe(4);
    });

    it('stops in front of a fixed item', () => {
        expect(reorderTarget(2, 'ArrowUp', [false, true, false])).toBe(2);
        expect(reorderTarget(0, 'ArrowDown', [false, true, false])).toBe(0);
    });

    it('goes home to the first free place after a fixed first item', () => {
        expect(reorderTarget(1, 'Home', [true, false, false])).toBe(1);
        expect(reorderTarget(2, 'Home', [true, false, false])).toBe(1);
        expect(reorderTarget(0, 'End', [false, false, true])).toBe(1);
        expect(reorderTarget(4, 'Home', [false, true, false, false, false])).toBe(2);
    });

    it('never moves a fixed item', () => {
        expect(reorderTarget(1, 'ArrowDown', [false, true, false])).toBe(1);
        expect(reorderTarget(1, 'Home', [false, true, false])).toBe(1);
    });
});

describe('reorderKeyAction', () => {
    it('lifts on Space or Enter and does nothing else at rest', () => {
        expect(reorderKeyAction(' ', false)).toBe('lift');
        expect(reorderKeyAction('Enter', false)).toBe('lift');
        for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Escape', 'Tab', 'a'])
            expect(reorderKeyAction(key, false), key).toBeNull();
    });

    it('drops, cancels, moves and drops on Tab while lifted', () => {
        expect(reorderKeyAction(' ', true)).toBe('drop');
        expect(reorderKeyAction('Enter', true)).toBe('drop');
        expect(reorderKeyAction('Escape', true)).toBe('cancel');
        expect(reorderKeyAction('Tab', true)).toBe('tab-drop');
        for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End'])
            expect(reorderKeyAction(key, true), key).toBe('move');
        expect(reorderKeyAction('ArrowLeft', true)).toBeNull();
        expect(reorderKeyAction('a', true)).toBeNull();
    });
});

describe('boardTarget', () => {
    // Waiting holds 3, On the bench 5, Waiting for parts 0, Ready 2; nothing is collapsed.
    const counts = [3, 5, 0, 2];
    const open = [false, false, false, false];

    it('moves within a column and clamps at both ends', () => {
        expect(boardTarget({ column: 1, index: 2 }, 'ArrowUp', counts, open, false)).toEqual({
            column: 1,
            index: 1,
        });
        expect(boardTarget({ column: 1, index: 0 }, 'ArrowUp', counts, open, false)).toEqual({
            column: 1,
            index: 0,
        });
        expect(boardTarget({ column: 1, index: 4 }, 'ArrowDown', counts, open, true)).toEqual({
            column: 1,
            index: 4,
        });
    });

    it('crosses to the nearest index of the neighbouring column', () => {
        expect(boardTarget({ column: 1, index: 4 }, 'ArrowLeft', counts, open, false)).toEqual({
            column: 0,
            index: 2,
        });
        expect(boardTarget({ column: 0, index: 1 }, 'ArrowRight', counts, open, false)).toEqual({
            column: 1,
            index: 1,
        });
        expect(boardTarget({ column: 0, index: 0 }, 'ArrowLeft', counts, open, false)).toEqual({
            column: 0,
            index: 0,
        });
    });

    it('skips a collapsed column, and an empty one unless carrying', () => {
        expect(
            boardTarget(
                { column: 0, index: 0 },
                'ArrowRight',
                counts,
                [false, true, false, false],
                false,
            ),
        ).toEqual({ column: 3, index: 0 });
        expect(boardTarget({ column: 1, index: 0 }, 'ArrowRight', counts, open, false)).toEqual({
            column: 3,
            index: 0,
        });
        expect(boardTarget({ column: 1, index: 0 }, 'ArrowRight', counts, open, true)).toEqual({
            column: 2,
            index: 0,
        });
        expect(boardTarget({ column: 3, index: 0 }, 'ArrowRight', counts, open, false)).toEqual({
            column: 3,
            index: 0,
        });
    });

    it('may land one past the last card while carrying', () => {
        expect(boardTarget({ column: 1, index: 4 }, 'ArrowRight', counts, open, true)).toEqual({
            column: 2,
            index: 0,
        });
        expect(boardTarget({ column: 1, index: 4 }, 'ArrowLeft', counts, open, true)).toEqual({
            column: 0,
            index: 3,
        });
        expect(
            boardTarget({ column: 0, index: 2 }, 'ArrowRight', [3, 1], [false, false], true),
        ).toEqual({
            column: 1,
            index: 1,
        });
    });
});

describe('placeCarried', () => {
    const id = (item: string) => item;
    const at = (after: string | null, before: string | null, slot: number) => ({
        after,
        before,
        slot,
    });

    it('puts the carried item after its neighbour among the others as they are now', () => {
        expect(
            placeCarried(['frame', 'wheels', 'brakes'], 'lube', at('wheels', 'brakes', 2), id),
        ).toEqual(['frame', 'wheels', 'lube', 'brakes']);
        // The caller removed an item before it: it stays beside its neighbour.
        expect(placeCarried(['wheels', 'brakes'], 'lube', at('wheels', 'brakes', 2), id)).toEqual([
            'wheels',
            'lube',
            'brakes',
        ]);
    });

    it('falls back to the item after it, then to its last index', () => {
        expect(placeCarried(['wheels', 'brakes'], 'lube', at('frame', 'wheels', 1), id)).toEqual([
            'lube',
            'wheels',
            'brakes',
        ]);
        expect(placeCarried(['frame', 'ride'], 'lube', at('wheels', 'brakes', 1), id)).toEqual([
            'frame',
            'lube',
            'ride',
        ]);
        expect(placeCarried(['frame'], 'lube', at('wheels', null, 4), id)).toEqual([
            'frame',
            'lube',
        ]);
    });

    it('stays first with no item before it', () => {
        expect(placeCarried(['new', 'frame'], 'lube', at(null, 'frame', 0), id)).toEqual([
            'lube',
            'new',
            'frame',
        ]);
    });

    it('reads a place from a shown order and never changes its input', () => {
        const shown = ['frame', 'lube', 'wheels'];
        expect(carryPlaceOf(shown, 1, id)).toEqual(at('frame', 'wheels', 1));
        expect(carryPlaceOf(shown, 0, id)).toEqual(at(null, 'lube', 0));
        expect(carryPlaceOf(shown, 2, id)).toEqual(at('lube', null, 2));
        const others = ['frame', 'wheels'];
        placeCarried(others, 'lube', at('frame', 'wheels', 1), id);
        expect(others).toEqual(['frame', 'wheels']);
    });
});

describe('carryPlaceOfTarget', () => {
    const id = (item: string) => item;

    it('reads the place a drag target names among the others, and placeCarried lands there', () => {
        const others = ['frame', 'wheels', 'brakes', 'ride'];
        const place = carryPlaceOfTarget(others, { index: 2, before: 'brakes' }, id);
        expect(place).toEqual({ after: 'wheels', before: 'brakes', slot: 2 });
        expect(placeCarried(others, 'lube', place, id)).toEqual([
            'frame',
            'wheels',
            'lube',
            'brakes',
            'ride',
        ]);
    });

    it('reads the first place and the end', () => {
        const others = ['frame', 'wheels'];
        expect(carryPlaceOfTarget(others, { index: 0, before: 'frame' }, id)).toEqual({
            after: null,
            before: 'frame',
            slot: 0,
        });
        expect(carryPlaceOfTarget(others, { index: 2, before: null }, id)).toEqual({
            after: 'wheels',
            before: null,
            slot: 2,
        });
        expect(carryPlaceOfTarget([], { index: 0, before: null }, id)).toEqual({
            after: null,
            before: null,
            slot: 0,
        });
    });

    it('clamps an index outside the others, and reads one that is not a number as the end', () => {
        const others = ['frame', 'wheels'];
        expect(carryPlaceOfTarget(others, { index: 9, before: null }, id).slot).toBe(2);
        expect(carryPlaceOfTarget(others, { index: -3, before: 'frame' }, id).slot).toBe(0);
        // A fractional index is truncated, never read as an item that is not there.
        expect(carryPlaceOfTarget(others, { index: 1.7, before: 'wheels' }, id)).toEqual({
            after: 'frame',
            before: 'wheels',
            slot: 1,
        });
        expect(carryPlaceOfTarget(others, { index: Number.NaN, before: null }, id)).toEqual({
            after: 'wheels',
            before: null,
            slot: 2,
        });
    });
});

describe('carryEscapeGuard', () => {
    const inside = () => {
        const root = document.createElement('div');
        const button = document.createElement('button');
        root.append(button);
        document.body.append(root);
        return { root, button };
    };
    const escape = (target: Element, repeat = false) => {
        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
            repeat,
        });
        target.dispatchEvent(event);
        return event;
    };

    it('cancels an Escape aimed inside the root while armed, and none outside or after', () => {
        const { root, button } = inside();
        const guard = carryEscapeGuard(() => root);
        guard.arm();
        expect(escape(button).defaultPrevented).toBe(true);
        expect(escape(document.body).defaultPrevented).toBe(false);
        guard.disarm();
        expect(escape(button).defaultPrevented).toBe(false);
        guard.dispose();
    });

    it('keeps cancelling a held Escape until its keyup', () => {
        const { root, button } = inside();
        const guard = carryEscapeGuard(() => root);
        guard.arm();
        guard.holdEscape();
        guard.disarm();
        expect(escape(button, true).defaultPrevented).toBe(true);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        expect(escape(button).defaultPrevented).toBe(false);
        guard.dispose();
    });

    it('ends the carry itself on an Escape from anywhere inside, and hides it from the page', () => {
        const { root, button } = inside();
        const ended: KeyboardEvent[] = [];
        const heard: Event[] = [];
        root.addEventListener('keydown', (event) => heard.push(event));
        const guard = carryEscapeGuard(
            () => root,
            (event) => ended.push(event),
        );
        guard.arm();
        const pressed = escape(button);
        expect(pressed.defaultPrevented).toBe(true);
        expect(ended).toEqual([pressed]);
        expect(heard).toHaveLength(0);
        expect(escape(document.body).defaultPrevented).toBe(false);
        expect(ended).toHaveLength(1);
        guard.dispose();
    });

    it('never cancels an Escape that ends nothing: a lost keyup does not swallow the next one', () => {
        const { root, button } = inside();
        const guard = carryEscapeGuard(() => root);
        guard.arm();
        guard.holdEscape();
        guard.disarm();
        // The keyup never arrives (the window lost the focus while the key was down).
        expect(escape(button).defaultPrevented).toBe(false);
        guard.dispose();
    });

    it('ends a hold on the keydown of another key, and on a blur of the window', () => {
        const { root, button } = inside();
        const guard = carryEscapeGuard(() => root);
        guard.holdEscape();
        button.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        expect(escape(button, true).defaultPrevented).toBe(false);
        guard.holdEscape();
        window.dispatchEvent(new Event('blur'));
        expect(escape(button, true).defaultPrevented).toBe(false);
        guard.dispose();
    });

    it('leaves no listener behind once disposed', () => {
        const { root, button } = inside();
        const guard = carryEscapeGuard(() => root);
        guard.arm();
        guard.holdEscape();
        guard.dispose();
        expect(escape(button, true).defaultPrevented).toBe(false);
    });
});

describe('isHeldCarryKey', () => {
    it('names a repeated Space or Enter, and no arrow and no Escape', () => {
        expect(isHeldCarryKey({ key: ' ', repeat: true })).toBe(true);
        expect(isHeldCarryKey({ key: 'Enter', repeat: true })).toBe(true);
        // A held Escape is the guard's: at rest it ends nothing and is not the families' to cancel.
        expect(isHeldCarryKey({ key: 'Escape', repeat: true })).toBe(false);
        expect(isHeldCarryKey({ key: ' ', repeat: false })).toBe(false);
        expect(isHeldCarryKey({ key: 'ArrowDown', repeat: true })).toBe(false);
    });
});

/** A list of a group: `F` is a fixed item, `f` a free one, with the carried item left out. */
function groupList(id: string, marks: string, accepts = true): SortableGroupList {
    return { id, fixed: [...marks].map((mark) => mark === 'F'), accepts };
}

describe('groupPlaces', () => {
    it('home list: the free run', () => {
        expect(groupPlaces(groupList('a', 'FfF'), { list: 'a', index: 1 })).toEqual([1, 2]);
    });
    it('home list, no fixed item', () => {
        expect(groupPlaces(groupList('a', 'ff'), { list: 'a', index: 0 })).toEqual([0, 1, 2]);
    });
    it('another list, a gap beside a fixed end is closed', () => {
        const home = { list: 'a', index: 0 };
        expect(groupPlaces(groupList('b', 'Ff'), home)).toEqual([1, 2]);
        expect(groupPlaces(groupList('b', 'fF'), home)).toEqual([0, 1]);
    });
    it('another list, between two fixed items is closed', () => {
        expect(groupPlaces(groupList('b', 'fFFf'), { list: 'a', index: 0 })).toEqual([0, 1, 3, 4]);
    });
    it('only a fixed item offers nothing', () => {
        expect(groupPlaces(groupList('b', 'F'), { list: 'a', index: 0 })).toEqual([]);
    });
    it('an empty list is one place', () => {
        expect(groupPlaces(groupList('b', ''), { list: 'a', index: 0 })).toEqual([0]);
    });
    it('a refused list offers nothing', () => {
        expect(groupPlaces(groupList('b', 'ff', false), { list: 'a', index: 0 })).toEqual([]);
    });
    it('the home list ignores accepts', () => {
        expect(groupPlaces(groupList('a', 'ff', false), { list: 'a', index: 1 })).toEqual([
            0, 1, 2,
        ]);
    });
});

describe('nearestGroupPlace', () => {
    it('takes the nearest open place, the lower one on a tie', () => {
        const home = { list: 'a', index: 0 };
        expect(nearestGroupPlace(groupList('b', 'fFFf'), 2, home)).toBe(1);
        expect(nearestGroupPlace(groupList('b', 'Ff'), 0, home)).toBe(1);
    });
    it('clamps into the run on the home list', () => {
        expect(nearestGroupPlace(groupList('a', 'FfF'), 0, { list: 'a', index: 1 })).toBe(1);
        expect(nearestGroupPlace(groupList('a', 'FfF'), 3, { list: 'a', index: 1 })).toBe(2);
    });
    it('is null where there is no place', () => {
        expect(nearestGroupPlace(groupList('b', 'F'), 0, { list: 'a', index: 0 })).toBeNull();
    });
});

describe('groupTarget', () => {
    const home = { list: 'a', index: 0 };
    const lists = [groupList('a', 'ff'), groupList('b', ''), groupList('c', 'Ff')];
    it('ArrowDown moves one place within the list', () => {
        expect(groupTarget(lists, { list: 'a', index: 0 }, 'ArrowDown', home)).toEqual({
            list: 'a',
            index: 1,
        });
    });
    it("ArrowDown at a list's end enters the next list at its first place", () => {
        expect(groupTarget(lists, { list: 'a', index: 2 }, 'ArrowDown', home)).toEqual({
            list: 'b',
            index: 0,
        });
    });
    it('ArrowDown into a list whose first item is fixed stays', () => {
        expect(groupTarget(lists, { list: 'b', index: 0 }, 'ArrowDown', home)).toEqual({
            list: 'b',
            index: 0,
        });
    });
    it('a list with no place at all is skipped by ArrowDown', () => {
        const three = [
            groupList('a', 'ff'),
            groupList('b', ''),
            groupList('x', 'F'),
            groupList('d', 'f'),
        ];
        expect(groupTarget(three, { list: 'b', index: 0 }, 'ArrowDown', home)).toEqual({
            list: 'd',
            index: 0,
        });
    });
    it("ArrowUp at a list's start enters the previous list at its end", () => {
        expect(groupTarget(lists, { list: 'b', index: 0 }, 'ArrowUp', home)).toEqual({
            list: 'a',
            index: 2,
        });
    });
    it('ArrowUp clamps at a fixed neighbour', () => {
        const withD = [groupList('a', 'ff'), groupList('d', 'Ff')];
        expect(groupTarget(withD, { list: 'd', index: 1 }, 'ArrowUp', home)).toEqual({
            list: 'd',
            index: 1,
        });
    });
    it("clamps at the group's first and last place", () => {
        expect(groupTarget(lists, { list: 'a', index: 0 }, 'ArrowUp', home)).toEqual({
            list: 'a',
            index: 0,
        });
        expect(groupTarget(lists, { list: 'c', index: 2 }, 'ArrowDown', home)).toEqual({
            list: 'c',
            index: 2,
        });
    });
    it('a refused list is skipped by ArrowDown', () => {
        const refused = [groupList('a', 'ff'), groupList('b', '', false), groupList('d', 'f')];
        expect(groupTarget(refused, { list: 'a', index: 2 }, 'ArrowDown', home)).toEqual({
            list: 'd',
            index: 0,
        });
    });
    it('ArrowRight lands at the nearest index', () => {
        const withD = [groupList('a', 'ff'), groupList('d', 'f')];
        expect(groupTarget(withD, { list: 'a', index: 1 }, 'ArrowRight', home)).toEqual({
            list: 'd',
            index: 1,
        });
        expect(groupTarget(withD, { list: 'a', index: 2 }, 'ArrowRight', home)).toEqual({
            list: 'd',
            index: 1,
        });
    });
    it('ArrowRight skips a list with no place', () => {
        const skip = [groupList('a', 'ff'), groupList('x', 'F'), groupList('d', 'f')];
        expect(groupTarget(skip, { list: 'a', index: 0 }, 'ArrowRight', home)).toEqual({
            list: 'd',
            index: 0,
        });
        expect(groupTarget(skip, { list: 'd', index: 0 }, 'ArrowRight', home)).toEqual({
            list: 'd',
            index: 0,
        });
    });
    it('ArrowLeft and ArrowRight follow the reading direction', () => {
        const withD = [groupList('a', 'ff'), groupList('d', 'f')];
        expect(groupTarget(withD, { list: 'a', index: 0 }, 'ArrowLeft', home, 'rtl')).toEqual({
            list: 'd',
            index: 0,
        });
        expect(groupTarget(withD, { list: 'd', index: 0 }, 'ArrowRight', home, 'rtl')).toEqual({
            list: 'a',
            index: 0,
        });
    });
    it('Home and End walk the free run', () => {
        const run = [groupList('a', 'ff'), groupList('d', 'fFff')];
        expect(groupTarget(run, { list: 'd', index: 3 }, 'Home', home)).toEqual({
            list: 'd',
            index: 2,
        });
        expect(groupTarget(run, { list: 'd', index: 3 }, 'End', home)).toEqual({
            list: 'd',
            index: 4,
        });
    });
    it('ArrowUp from a middle gap never crosses', () => {
        const middle = [groupList('a', 'ff'), groupList('d', 'fFf')];
        expect(groupTarget(middle, { list: 'd', index: 2 }, 'ArrowUp', home)).toEqual({
            list: 'd',
            index: 2,
        });
        expect(groupTarget(middle, { list: 'd', index: 1 }, 'ArrowUp', home)).toEqual({
            list: 'd',
            index: 0,
        });
    });
    it('returning to the home list lands in its run', () => {
        // The home list is free, fixed, free with the carried item first: without it, fixed, free.
        const back = [groupList('a', 'Ff'), groupList('d', 'fff')];
        expect(groupTarget(back, { list: 'd', index: 2 }, 'ArrowLeft', home)).toEqual({
            list: 'a',
            index: 0,
        });
    });
});
