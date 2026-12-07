import { describe, expect, it } from 'vitest';
import { headSelection, withPageSelected, withRowSelected, type SelectionKey } from './selection';

describe('headSelection', () => {
    it('is disabled and unchecked on a page with no key to pick', () => {
        expect(headSelection([], [])).toEqual({ checked: false, disabled: true });
        // A chosen key on another page does not make an empty page "all".
        expect(headSelection([], [7])).toEqual({ checked: false, disabled: true });
    });

    it('reads none, some and all of the page keys', () => {
        expect(headSelection([1, 2], [])).toEqual({ checked: false, disabled: false });
        expect(headSelection([1, 2], [2, 9])).toEqual({
            checked: 'indeterminate',
            disabled: false,
        });
        expect(headSelection([1, 2], [9, 2, 1])).toEqual({ checked: true, disabled: false });
    });

    it('takes 0 and the empty string as keys, and compares keys by identity', () => {
        expect(headSelection([0, ''], [0, '']).checked).toBe(true);
        expect(headSelection([1], ['1']).checked).toBe(false);
    });
});

describe('withRowSelected', () => {
    it('adds the key at the end, once', () => {
        expect(withRowSelected([9, 1], 2, true)).toEqual([9, 1, 2]);
        expect(withRowSelected([9, 1], 1, true)).toEqual([9, 1]);
        expect(withRowSelected([], 0, true)).toEqual([0]);
    });

    it('removes the key and moves nothing else', () => {
        expect(withRowSelected([9, 1, 2], 1, false)).toEqual([9, 2]);
    });
});

describe('withPageSelected', () => {
    it('adds the missing page keys in row order, keeping every other key in its place', () => {
        expect(withPageSelected([9, 2], [1, 2, 3], true)).toEqual([9, 2, 1, 3]);
    });

    it('removes the page keys and keeps every other key', () => {
        expect(withPageSelected([9, 2, 1, 8], [1, 2, 3], false)).toEqual([9, 8]);
    });

    it('changes nothing for an empty page', () => {
        expect(withPageSelected([9], [], true)).toEqual([9]);
    });

    it('adds a page key once when the page lists it twice', () => {
        expect(withPageSelected([], ['a', 'a'], true)).toEqual(['a']);
        expect(withPageSelected(['z'], ['a', 'a'], true)).toEqual(['z', 'a']);
    });
});

describe('purity', () => {
    it('returns a new array and leaves its input as it was', () => {
        const selected: SelectionKey[] = [9, 1];
        const page: SelectionKey[] = [1, 2];

        const calls = [
            withRowSelected(selected, 2, true),
            withRowSelected(selected, 1, true),
            withRowSelected(selected, 1, false),
            withPageSelected(selected, page, true),
            withPageSelected(selected, page, false),
            withPageSelected(selected, [], true),
        ];
        headSelection(page, selected);

        for (const result of calls) {
            expect(result).not.toBe(selected);
        }
        expect(selected).toEqual([9, 1]);
        expect(page).toEqual([1, 2]);
    });
});
