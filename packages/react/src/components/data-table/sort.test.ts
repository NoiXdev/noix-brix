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
});
