import { describe, expect, it } from 'vitest';
import { formatShare, segmentShares } from './segmentShares';

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

describe('segmentShares', () => {
    it('gives tenths of a percent that add up to exactly 1 000', () => {
        const shares = segmentShares([25, 40, 110, 15, 20]);
        expect(shares).toEqual([119, 191, 524, 71, 95]);
        expect(sum(shares)).toBe(1000);
    });

    it('keeps shares that are already exact', () => {
        expect(segmentShares([41, 31, 18, 9.4, 0.6])).toEqual([410, 310, 180, 94, 6]);
    });

    it('gives a tie in the remainders to the earlier part', () => {
        expect(segmentShares([1, 1, 1])).toEqual([334, 333, 333]);
    });

    it('reads a negative value as 0', () => {
        expect(segmentShares([-5, 3, 1])).toEqual([0, 750, 250]);
    });

    it('gives all zero when there is nothing to share', () => {
        expect(segmentShares([0, 0, -2])).toEqual([0, 0, 0]);
        expect(segmentShares([])).toEqual([]);
    });

    it('gives a drawn part at least a tenth, taken from the largest', () => {
        expect(segmentShares([9999, 1])).toEqual([999, 1]);
        expect(segmentShares([100000, 1, 1])).toEqual([998, 1, 1]);
    });

    it('reads a value that is not a finite number as 0', () => {
        expect(segmentShares([Number.NaN, 1, Number.POSITIVE_INFINITY])).toEqual([0, 1000, 0]);
    });
});

describe('formatShare', () => {
    it('prints at most one decimal and drops a trailing zero', () => {
        expect(formatShare(6, 'en')).toBe('0.6%');
        expect(formatShare(410, 'en')).toBe('41%');
        expect(formatShare(94, 'en')).toBe('9.4%');
        expect(formatShare(1000, 'en')).toBe('100%');
    });

    it("writes the percent in the locale's own way", () => {
        expect(formatShare(520, 'de')).toBe('52 %');
        expect(formatShare(94, 'de')).toBe('9,4 %');
    });

    it('writes the runtime’s own percent for a tag Intl refuses, instead of throwing', () => {
        const runtime = new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.52);
        expect(formatShare(520, 'en_US')).toBe(runtime);
        expect(formatShare(520, '')).toBe(runtime);
    });
});
