import { describe, expect, it } from 'vitest';
import { nextSort, sortDirectionLabel, sortDirections } from './sort';
import type { DataTableColumn } from './types';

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

describe('nextSort with a first direction', () => {
    // Fails if: a column whose first direction is descending still starts ascending.
    it('cycles descending, ascending, none', () => {
        const first = nextSort(null, 'hours', 'with-none', 'desc');
        expect(first).toEqual({ column: 'hours', direction: 'desc' });
        const second = nextSort(first, 'hours', 'with-none', 'desc');
        expect(second).toEqual({ column: 'hours', direction: 'asc' });
        expect(nextSort(second, 'hours', 'with-none', 'desc')).toBeNull();
        expect(nextSort({ column: 'job', direction: 'asc' }, 'hours', 'with-none', 'desc')).toEqual(
            { column: 'hours', direction: 'desc' },
        );
    });

    it('cycles descending, ascending, descending under asc-desc', () => {
        const first = nextSort(null, 'hours', 'asc-desc', 'desc');
        const second = nextSort(first, 'hours', 'asc-desc', 'desc');
        const third = nextSort(second, 'hours', 'asc-desc', 'desc');
        expect([first, second, third].map((sort) => sort?.direction)).toEqual([
            'desc',
            'asc',
            'desc',
        ]);
    });

    it('is ascending when it is said or left out', () => {
        expect(nextSort(null, 'job', 'with-none', 'asc')).toEqual(nextSort(null, 'job'));
        expect(nextSort(null, 'job', 'with-none', undefined)).toEqual(nextSort(null, 'job'));
    });
});

describe('sortDirections', () => {
    const DUE: DataTableColumn = { key: 'due', label: 'Due', sortable: true, sortFirst: 'desc' };
    const JOB: DataTableColumn = { key: 'job', label: 'Job', sortable: true };
    const DATES: DataTableColumn = {
        key: 'dates',
        label: 'Dates',
        sortChoices: [
            { column: 'due', label: 'Due' },
            { column: 'received', label: 'Received' },
        ],
    };

    it('lists ascending first unless the column says otherwise', () => {
        expect(sortDirections('job', [JOB, DUE])).toEqual(['asc', 'desc']);
        expect(sortDirections('due', [JOB, DUE])).toEqual(['desc', 'asc']);
        expect(sortDirections('unknown', [JOB, DUE])).toEqual(['asc', 'desc']);
    });

    // Fails if: a choice stops taking its answer from the column it names, or the menu column's
    // own answer is lost for a choice whose column gives none.
    it("reads a choice's own column before the column that offers the choice", () => {
        const first = { ...DATES, sortFirst: 'desc' as const };
        expect(sortDirections('due', [DATES, DUE])).toEqual(['desc', 'asc']);
        expect(sortDirections('received', [DATES, DUE])).toEqual(['asc', 'desc']);
        expect(sortDirections('received', [first, DUE])).toEqual(['desc', 'asc']);
        expect(sortDirections('due', [first, { ...DUE, sortFirst: 'asc' }])).toEqual([
            'asc',
            'desc',
        ]);
    });

    it('takes the column that offers the choice by name, for a head given no other column', () => {
        expect(sortDirections('due', [], { ...DATES, sortFirst: 'desc' })).toEqual(['desc', 'asc']);
        expect(sortDirections('due', [DUE], DATES)).toEqual(['desc', 'asc']);
    });
});

describe('sortDirectionLabel', () => {
    const OLD_NEW = { asc: 'oldest first', desc: 'newest first' };
    const DUE: DataTableColumn = { key: 'due', label: 'Due', sortable: true, sortLabels: OLD_NEW };
    const DATES: DataTableColumn = {
        key: 'dates',
        label: 'Dates',
        sortChoices: [
            { column: 'due', label: 'Due' },
            { column: 'received', label: 'Received' },
        ],
    };

    it("gives the column's own words, and nothing for a column without them", () => {
        expect(sortDirectionLabel('due', 'asc', [DATES, DUE])).toBe('oldest first');
        expect(sortDirectionLabel('due', 'desc', [DATES, DUE])).toBe('newest first');
        expect(sortDirectionLabel('received', 'asc', [DATES, DUE])).toBeUndefined();
        expect(sortDirectionLabel('unknown', 'asc', [DATES, DUE])).toBeUndefined();
    });

    // Fails if: the words of the column that offers a choice outrank those of the column it names.
    it('falls back to the words of the column that offers the choice', () => {
        const own = { ...DATES, sortLabels: { asc: 'up', desc: 'down' } };
        expect(sortDirectionLabel('received', 'desc', [own, DUE])).toBe('down');
        expect(sortDirectionLabel('due', 'desc', [own, DUE])).toBe('newest first');
        expect(sortDirectionLabel('due', 'desc', [], own)).toBe('down');
    });
});
