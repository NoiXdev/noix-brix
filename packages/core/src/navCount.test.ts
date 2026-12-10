import { describe, expect, it } from 'vitest';
import { navCountTotal } from './navCount';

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

    it('is 0 for no rows', () => {
        expect(navCountTotal([])).toBe(0);
    });
});
