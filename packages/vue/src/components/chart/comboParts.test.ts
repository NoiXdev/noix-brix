import { describe, expect, it } from 'vitest';
import { keepCurrentLabel, labelledCategories } from './comboParts';

const NONE = new Set<number>();

describe('the category labels that are drawn when not all fit', () => {
    it('keeps the last category and counts back from it', () => {
        expect(labelledCategories([0, 3, 6, 9], 12, NONE)).toEqual([2, 5, 8, 11]);
        // chart.js rounds an uneven distance, and its gaps are kept.
        expect(labelledCategories([0, 2, 5, 7, 10], 12, NONE)).toEqual([1, 4, 6, 9, 11]);
        expect(labelledCategories([0], 12, NONE)).toEqual([11]);
    });

    it('keeps the last incomplete category and counts both ways from it', () => {
        expect(labelledCategories([0, 3, 6, 9], 12, new Set([1, 6]))).toEqual([0, 3, 6, 9]);
        expect(labelledCategories([0, 3, 6, 9], 12, new Set([7]))).toEqual([1, 4, 7, 10]);
        expect(labelledCategories([0], 12, new Set([4]))).toEqual([4]);
    });

    it('leaves the labels alone where all of them fit, and where there are none', () => {
        expect(labelledCategories([0, 1, 2], 3, new Set([0]))).toEqual([0, 1, 2]);
        expect(labelledCategories([], 0, NONE)).toEqual([]);
    });

    it('writes the labels of the categories it chose into the axis', () => {
        const scale = {
            ticks: [
                { value: 0, label: 'Feb' },
                { value: 2, label: 'Apr' },
            ],
            getLabelForValue: (value: number) => ['Feb', 'Mar', 'Apr', 'May'][value]!,
        };
        keepCurrentLabel(scale, 4, NONE);
        expect(scale.ticks).toEqual([
            { value: 1, label: 'Mar' },
            { value: 3, label: 'May' },
        ]);
    });
});
