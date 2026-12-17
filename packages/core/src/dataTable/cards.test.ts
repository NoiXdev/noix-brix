import { describe, expect, it } from 'vitest';
import { cardParts, cardsQuery, sortEntries, sortEntryLabel } from './cards';
import type { DataTableColumn } from './types';

const JOB: DataTableColumn = { key: 'job', label: 'Job', sortable: true };
const CUSTOMER: DataTableColumn = { key: 'customer', label: 'Customer', sortable: true };
const BIKE: DataTableColumn = { key: 'bike', label: 'Bike', card: false };
const STAGE: DataTableColumn = { key: 'stage', label: 'Stage' };
const DUE: DataTableColumn = { key: 'due', label: 'Due', sortable: true };
const DRAWN = [JOB, CUSTOMER, BIKE, STAGE, DUE];

describe('cardsQuery', () => {
    it('asks "narrower than" a breakpoint name', () => {
        expect(cardsQuery('sm')).toBe('(max-width: 639px)');
        expect(cardsQuery('md')).toBe('(max-width: 767px)');
        expect(cardsQuery('2xl')).toBe('(max-width: 1535px)');
    });

    it('returns a media query as given, so one can force cards', () => {
        expect(cardsQuery('(min-width: 0px)')).toBe('(min-width: 0px)');
    });

    // Fails if: a misspelt name answers a query that never matches instead of throwing.
    it('throws on anything else, naming the accepted names', () => {
        expect(() => cardsQuery('phone')).toThrow(TypeError);
        expect(() => cardsQuery('phone')).toThrow(/sm, md, lg, xl, 2xl/);
    });
});

describe('cardParts', () => {
    it('takes the first drawn column as the title and no status by default', () => {
        const parts = cardParts(DRAWN);
        expect(parts.title).toBe(JOB);
        expect(parts.status).toBeNull();
        expect(parts.fields).toEqual([CUSTOMER, STAGE, DUE]);
    });

    it('names the title and the status, and keeps the fields in drawn order', () => {
        const parts = cardParts(DRAWN, { titleColumn: 'customer', statusColumn: 'stage' });
        expect(parts.title).toBe(CUSTOMER);
        expect(parts.status).toBe(STAGE);
        expect(parts.fields).toEqual([JOB, DUE]);
    });

    it('takes the link column as the title when no title column is named', () => {
        expect(cardParts(DRAWN, { linkColumn: 'due' }).title).toBe(DUE);
        expect(cardParts(DRAWN, { titleColumn: 'job', linkColumn: 'due' }).title).toBe(JOB);
    });

    // Fails if: a title or status column hidden in the column menu still draws, or leaves no title.
    it('passes over a named column that is not drawn', () => {
        const drawn = [CUSTOMER, STAGE, DUE];
        const parts = cardParts(drawn, { titleColumn: 'job', statusColumn: 'mechanic' });
        expect(parts.title).toBe(CUSTOMER);
        expect(parts.status).toBeNull();
        expect(parts.fields).toEqual([STAGE, DUE]);
    });

    it('draws the title and status whatever card says, and never the status as the title', () => {
        const parts = cardParts(DRAWN, { titleColumn: 'bike', statusColumn: 'job' });
        expect(parts.title).toBe(BIKE);
        expect(parts.status).toBe(JOB);
        expect(cardParts([STAGE, DUE], { statusColumn: 'stage' }).title).toBe(DUE);
        expect(cardParts([STAGE], { statusColumn: 'stage', titleColumn: 'stage' }).title).toBe(
            null,
        );
    });

    it('draws nothing with no column drawn', () => {
        expect(cardParts([])).toEqual({ title: null, status: null, fields: [] });
    });
});

describe('sortEntries and sortEntryLabel', () => {
    const MIXED: DataTableColumn = {
        key: 'who',
        label: 'Who',
        sortChoices: [
            { column: 'customer', label: 'Customer name' },
            { column: 'mechanic', label: 'Mechanic' },
        ],
    };

    it('lists the sortable columns and the choices, in drawn order, each column once', () => {
        expect(sortEntries([JOB, MIXED, STAGE, CUSTOMER, DUE])).toEqual([
            { column: 'job', label: 'Job' },
            { column: 'customer', label: 'Customer name' },
            { column: 'mechanic', label: 'Mechanic' },
            { column: 'due', label: 'Due' },
        ]);
        expect(sortEntries([STAGE])).toEqual([]);
    });

    it('names the sort in force by its entry, its column, else its key', () => {
        const entries = sortEntries([JOB, DUE]);
        expect(sortEntryLabel(null, entries)).toBeNull();
        expect(sortEntryLabel({ column: 'due', direction: 'asc' }, entries)).toBe('Due');
        expect(sortEntryLabel({ column: 'customer', direction: 'desc' }, entries, [CUSTOMER])).toBe(
            'Customer',
        );
        expect(sortEntryLabel({ column: 'total', direction: 'asc' }, entries)).toBe('total');
    });
});
