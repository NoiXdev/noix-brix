import { describe, expect, it } from 'vitest';
import { sparklineGeometry, sparklineRange } from './sparkline';

describe('sparklineGeometry', () => {
    it('empty, one value and all-null give no geometry', () => {
        const none = { lines: [], dots: [] };
        expect(sparklineGeometry([])).toEqual(none);
        expect(sparklineGeometry([4])).toEqual(none);
        expect(sparklineGeometry([null, null, null])).toEqual(none);
        expect(sparklineGeometry([null, 3, null])).toEqual(none);
    });

    it('all-equal values draw a flat line at mid-height', () => {
        expect(sparklineGeometry([5, 5, 5])).toEqual({ lines: ['0,12 50,12 100,12'], dots: [] });
        expect(sparklineGeometry([5, 5], [0, 0])).toEqual({ lines: ['0,12 100,12'], dots: [] });
    });

    it('the automatic domain pads both edges', () => {
        // The minimum sits at y = 22 and the maximum at y = 2: two units clear of the box.
        expect(sparklineGeometry([0, 10, 5])).toEqual({
            lines: ['0,22 50,2 100,12'],
            dots: [],
        });
    });

    it('NaN and Infinity are gaps', () => {
        const geometry = sparklineGeometry([1, 2, Number.NaN, 3, 4, Infinity, -Infinity, 5, 6]);
        expect(geometry.lines).toHaveLength(3);
        expect(geometry.dots).toEqual([]);
        // The x of a point is its index over the whole array, gaps included.
        expect(geometry.lines[1]!.startsWith('37.5,')).toBe(true);
    });

    it('a lone value between gaps is a dot', () => {
        const geometry = sparklineGeometry([1, 2, null, 5, null, 3, 4]);
        expect(geometry.lines).toHaveLength(2);
        expect(geometry.dots).toEqual(['M50,2 l0,0']);
    });

    it('two runs around a gap are two polylines', () => {
        expect(sparklineGeometry([0, 10, null, null, 10, 0])).toEqual({
            lines: ['0,22 20,2', '80,2 100,22'],
            dots: [],
        });
    });

    it('a fixed domain clamps out-of-range values', () => {
        expect(sparklineGeometry([-50, 50, 150], [0, 100])).toEqual({
            lines: ['0,22 50,12 100,2'],
            dots: [],
        });
    });

    it('a flat fixed domain and a bad one both fall back to something drawable', () => {
        expect(sparklineGeometry([1, 2], [3, 3]).lines).toEqual(['0,12 100,12']);
        expect(sparklineGeometry([0, 10], [Number.NaN, 5]).lines).toEqual(['0,22 100,2']);
    });
});

describe('sparklineGeometry at the edges', () => {
    // Fails if: a span past the largest number turns every share into NaN and the line into an
    // invalid points string.
    it('draws a span that overflows the number range', () => {
        expect(sparklineGeometry([-1e308, 0, 1e308])).toEqual({
            lines: ['0,22 50,12 100,2'],
            dots: [],
        });
    });

    // Fails if: a hole in a sparse array is skipped instead of breaking the run, so the line is
    // drawn across a gap that sparklineRange counts as one.
    it('treats a hole in a sparse array as a gap, as null is', () => {
        // eslint-disable-next-line no-sparse-arrays
        const sparse = [1, , 3, 4] as (number | null)[];
        expect(sparklineGeometry(sparse)).toEqual(sparklineGeometry([1, null, 3, 4]));
        expect(sparklineGeometry(sparse).dots).toHaveLength(1);
    });
});

describe('sparklineRange', () => {
    it('ignores non-finite values', () => {
        expect(sparklineRange([3, null, Number.NaN, 9, Infinity, -2])).toEqual({
            min: -2,
            max: 9,
            count: 3,
        });
    });

    it('is null without a finite value', () => {
        expect(sparklineRange([])).toBeNull();
        expect(sparklineRange([null, Number.NaN])).toBeNull();
    });
});
