import { describe, expect, it } from 'vitest';
import { moveItem, reorderKeyAction, reorderTarget } from './reorder';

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
