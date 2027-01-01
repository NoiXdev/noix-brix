import { describe, expect, it } from 'vitest';
import { navCountTone, navCountTotal } from './navCount';

describe('navCountTotal', () => {
    it('sums the positive counts of the rows', () => {
        expect(navCountTotal([{ count: 12 }, { count: 3 }, {}])).toBe(15);
    });

    it('reaches into sections and groups', () => {
        expect(
            navCountTotal([
                { children: [{ count: 12 }, { children: [{ count: 3 }, { count: 4 }] }] },
                { count: 1 },
            ]),
        ).toBe(20);
    });

    it('adds nothing for zero, a negative count or one that is not a finite number', () => {
        expect(
            navCountTotal([
                { count: 0 },
                { count: -2 },
                { count: Number.NaN },
                { count: Number.POSITIVE_INFINITY },
                { count: 5 },
            ]),
        ).toBe(5);
    });

    // Fails if: a group's or a section's own count, which no row draws, is added to the total.
    it('counts only what is drawn: a node with children adds its children, not its own count', () => {
        expect(navCountTotal([{ count: 5, children: [{ count: 1 }] }, { count: 2 }])).toBe(3);
    });

    it('is 0 for no rows', () => {
        expect(navCountTotal([])).toBe(0);
    });
});

describe('navCountTone', () => {
    it('is danger when any drawn count is, reaching into sections and groups', () => {
        expect(
            navCountTone([
                { count: 2 },
                { children: [{ children: [{ count: 1, countTone: 'danger' }] }] },
            ]),
        ).toBe('danger');
    });

    it('is neutral when counts are drawn and none is danger', () => {
        expect(navCountTone([{}, { count: 3, countTone: 'neutral' }, { count: 1 }])).toBe(
            'neutral',
        );
    });

    // Fails if: a count that draws nothing, or a group's own count, gives the menu a tone.
    it('is undefined when nothing is drawn', () => {
        expect(
            navCountTone([
                { count: 0, countTone: 'danger' },
                { count: 4, countTone: 'danger', children: [{}] },
            ]),
        ).toBeUndefined();
        expect(navCountTone([])).toBeUndefined();
    });
});
