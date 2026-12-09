import { describe, expect, it } from 'vitest';
import { nextSort } from './sort';

describe('nextSort', () => {
    it('starts ascending on an unsorted table', () => {
        expect(nextSort(null, 'name')).toEqual({ column: 'name', direction: 'asc' });
    });

    it('starts ascending when another column is the active sort', () => {
        expect(nextSort({ column: 'city', direction: 'desc' }, 'name')).toEqual({
            column: 'name',
            direction: 'asc',
        });
    });

    it('flips ascending to descending, then clears', () => {
        expect(nextSort({ column: 'name', direction: 'asc' }, 'name')).toEqual({
            column: 'name',
            direction: 'desc',
        });
        expect(nextSort({ column: 'name', direction: 'desc' }, 'name')).toBeNull();
    });

    // Fails if: the cycle without none returns to none, or the default stops clearing.
    it('cycles ascending and descending without none under asc-desc', () => {
        expect(nextSort({ column: 'due', direction: 'desc' }, 'due', 'asc-desc')).toEqual({
            column: 'due',
            direction: 'asc',
        });
        expect(nextSort({ column: 'due', direction: 'asc' }, 'due', 'asc-desc')).toEqual({
            column: 'due',
            direction: 'desc',
        });
        expect(nextSort(null, 'due', 'asc-desc')).toEqual({ column: 'due', direction: 'asc' });
        expect(nextSort({ column: 'job', direction: 'desc' }, 'due', 'asc-desc')).toEqual({
            column: 'due',
            direction: 'asc',
        });
        expect(nextSort({ column: 'due', direction: 'desc' }, 'due')).toBeNull();
        expect(nextSort({ column: 'due', direction: 'desc' }, 'due', 'with-none')).toBeNull();
    });
});
