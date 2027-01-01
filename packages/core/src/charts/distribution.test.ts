import { describe, expect, it } from 'vitest';
import { labelWidth } from './barChartScale';
import {
    BOX_PLOT_RING_OFFSET,
    HISTOGRAM_MAX_BINS,
    boxPlotLayout,
    boxSummary,
    orderedSummary,
    histogramBins,
    histogramLayout,
} from './distribution';

const tick = (value: number) => String(value);

describe('orderedSummary', () => {
    it('sorts five figures given out of order, and the outliers', () => {
        expect(
            orderedSummary({
                low: 4,
                q1: 3,
                median: 2,
                q3: 1,
                high: 0,
                outliers: [9, 7],
                count: 12,
            }),
        ).toEqual({ low: 0, q1: 1, median: 2, q3: 3, high: 4, outliers: [7, 9], count: 12 });
    });

    it('gives a summary in order back equal, and adds no count', () => {
        const summary = { low: 1, q1: 2, median: 3, q3: 4, high: 5, outliers: [] };
        expect(orderedSummary(summary)).toEqual(summary);
        expect('count' in orderedSummary(summary)).toBe(false);
    });
});

describe('boxSummary', () => {
    it('takes the quartiles by the inclusive method', () => {
        const summary = boxSummary([1, 2, 3, 4, 5, 6, 7, 8]);
        expect(summary).toMatchObject({ q1: 2.75, median: 4.5, q3: 6.25, low: 1, high: 8 });
        expect(summary!.outliers).toEqual([]);
        expect(summary!.count).toBe(8);
    });

    it('puts the whiskers at the furthest values within 1.5 times the box, outliers past them', () => {
        const summary = boxSummary([10, 1, 2, 3, 3, 4, 5, -9]);
        expect(summary!.low).toBe(1);
        expect(summary!.high).toBe(5);
        expect(summary!.outliers).toEqual([-9, 10]);
    });

    it('leaves out a value that is not a finite number, and has none for no values', () => {
        expect(boxSummary([2, Number.NaN, 4, Number.POSITIVE_INFINITY])!.count).toBe(2);
        expect(boxSummary([])).toBeNull();
        expect(boxSummary([Number.NaN])).toBeNull();
    });

    it('makes a box of one value all one figure', () => {
        expect(boxSummary([3])).toEqual({
            low: 3,
            q1: 3,
            median: 3,
            q3: 3,
            high: 3,
            outliers: [],
            count: 1,
        });
    });
});

describe('histogramBins', () => {
    const values = [12, 18, 22, 25, 31, 34, 38, 41, 44, 47, 52, 58, 63, 71, 88, 104];

    it('takes a round width by Freedman and Diaconis, starting on a multiple of it', () => {
        const bins = histogramBins(values);
        const width = bins[0]!.to - bins[0]!.from;
        expect(
            [1, 2, 2.5, 5].some(
                (factor) => Number.isInteger(width / factor) || width === factor * 10,
            ),
        ).toBe(true);
        expect(bins[0]!.from % width).toBe(0);
        expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(values.length);
        expect(bins.reduce((sum, bin) => sum + bin.share, 0)).toBe(1000);
        expect(bins.at(-1)!.to).toBeGreaterThan(104);
    });

    it('makes equal bins from the lowest to the highest for a count, the last holding its edge', () => {
        const bins = histogramBins([0, 5, 10], 2);
        expect(bins.map((bin) => [bin.from, bin.to, bin.count])).toEqual([
            [0, 5, 1],
            [5, 10, 2],
        ]);
    });

    it('counts between given edges and leaves out what falls outside them', () => {
        const bins = histogramBins([1, 5, 9, 15, 30], [10, 0, 20]);
        expect(bins.map((bin) => [bin.from, bin.to, bin.count])).toEqual([
            [0, 10, 3],
            [10, 20, 1],
        ]);
    });

    it('falls back to Sturges when the middle half is empty, and caps the bins', () => {
        const flat = histogramBins([5, 5, 5, 5, 9]);
        expect(flat.length).toBeGreaterThan(0);
        expect(flat.reduce((sum, bin) => sum + bin.count, 0)).toBe(5);
        const wide = histogramBins([...Array.from({ length: 200 }, () => 1), 1, 2, 1e6]);
        expect(wide.length).toBeLessThanOrEqual(HISTOGRAM_MAX_BINS);
        expect(histogramBins([])).toEqual([]);
    });
});

describe('boxPlotLayout', () => {
    const groups = [boxSummary([1, 2, 3, 4, 5]), null, boxSummary([2, 3, 4, 9])];

    it('draws a column per group, keeping a place for a group with no summary', () => {
        const layout = boxPlotLayout(groups, { names: ['A', 'B', 'C'], formatTick: tick });
        expect(layout.width).toBe(640);
        expect(layout.marks).toHaveLength(3);
        expect(layout.marks[1]).toBeNull();
        const first = layout.marks[0]!;
        expect(first.box.y).toBeLessThan(first.median.y1);
        expect(first.box.y + first.box.height).toBeGreaterThan(first.median.y1);
        expect(first.ring.x).toBeCloseTo(first.box.x - BOX_PLOT_RING_OFFSET, 5);
        expect(layout.ticks[0]!.anchor).toBe('end');
        expect(layout.scale.min).toBe(0);
    });

    it('mirrors right to left, the axis at the inline start', () => {
        const ltr = boxPlotLayout(groups, { names: ['A', 'B', 'C'], formatTick: tick });
        const rtl = boxPlotLayout(groups, { names: ['A', 'B', 'C'], formatTick: tick, rtl: true });
        expect(rtl.ticks[0]!.x).toBeCloseTo(640 - ltr.ticks[0]!.x, 5);
        expect(rtl.ticks[0]!.anchor).toBe('start');
        expect(rtl.marks[0]!.box.x + rtl.marks[0]!.box.width).toBeCloseTo(
            640 - ltr.marks[0]!.box.x,
            1,
        );
    });

    it('draws a row per group when horizontal, the names at the inline start', () => {
        const layout = boxPlotLayout(groups, {
            names: ['Tune-up', 'Brakes', 'Wheels'],
            formatTick: tick,
            orientation: 'horizontal',
            width: 320,
        });
        expect(layout.marks[0]!.label).toMatchObject({ x: 0, anchor: 'start' });
        expect(layout.marks[2]!.hit.y).toBeGreaterThan(layout.marks[0]!.hit.y);
        expect(layout.ticks[0]!.anchor).toBe('middle');
        expect(layout.horizontal).toBe(true);
    });

    it('cuts a long name on a row short with an ellipsis, one line in its capped column', () => {
        const names = ['E-bike service with battery check', 'Brakes', 'Wheels'];
        const layout = boxPlotLayout(groups, { names, formatTick: tick, width: 320 });
        const [line] = layout.marks[0]!.label.lines;
        expect(layout.marks[0]!.label.lines).toHaveLength(1);
        expect(line!.endsWith('\u2026')).toBe(true);
        expect(labelWidth(line!)).toBeLessThanOrEqual(320 * 0.35 - 12);
        expect(layout.marks[2]!.label.lines).toEqual(['Wheels']);
        // A column wide enough keeps the whole name.
        const wide = boxPlotLayout(groups, {
            names,
            formatTick: tick,
            width: 360,
            orientation: 'horizontal',
        });
        expect(wide.marks[2]!.label.lines).toEqual(['Wheels']);
    });

    it('takes rows by itself under the narrow width, unless an orientation is given', () => {
        const names = ['A', 'B', 'C'];
        expect(boxPlotLayout(groups, { names, formatTick: tick, width: 360 }).horizontal).toBe(
            true,
        );
        expect(boxPlotLayout(groups, { names, formatTick: tick, width: 640 }).horizontal).toBe(
            false,
        );
        const asked = boxPlotLayout(groups, {
            names,
            formatTick: tick,
            width: 360,
            orientation: 'vertical',
        });
        expect(asked.horizontal).toBe(false);
    });

    it('mirrors the rows right to left, the values growing towards the inline start', () => {
        const options = { names: ['A', 'B', 'C'], formatTick: tick, width: 360 };
        const ltr = boxPlotLayout(groups, options);
        const rtl = boxPlotLayout(groups, { ...options, rtl: true });
        expect(rtl.marks[0]!.label).toMatchObject({ x: 360, anchor: 'end' });
        expect(rtl.marks[0]!.median.x1).toBeCloseTo(360 - ltr.marks[0]!.median.x1, 1);
        expect(rtl.ticks[0]!.x).toBeGreaterThan(rtl.ticks.at(-1)!.x);
    });

    it('does not hold 0 on the value axis when the values are far from it', () => {
        const heavy = [boxSummary([9.5, 10.2, 11, 12.4, 14])];
        const layout = boxPlotLayout(heavy, { names: ['Weight'], formatTick: tick });
        expect(layout.scale.min).toBeGreaterThan(0);
        expect(layout.scale.min).toBeLessThanOrEqual(9.5);
        expect(layout.scale.max).toBeGreaterThanOrEqual(14);
    });

    it('rings the whisker caps where the box is narrower than they are', () => {
        const many = Array.from({ length: 30 }, () => boxSummary([1, 2, 3, 4, 5]));
        const layout = boxPlotLayout(many, {
            names: many.map((_, at) => `G${at}`),
            formatTick: tick,
            width: 640,
            orientation: 'vertical',
        });
        const mark = layout.marks[0]!;
        const centre = mark.box.x + mark.box.width / 2;
        expect(mark.box.width).toBeLessThan(18);
        expect(mark.ring.x).toBeCloseTo(centre - 9 - BOX_PLOT_RING_OFFSET, 1);
    });
});

describe('histogramLayout', () => {
    it('draws a bar per bin 1px apart, rings it 2px out and thins the edges', () => {
        const bins = histogramBins(
            Array.from({ length: 60 }, (_, at) => at),
            30,
        );
        const layout = histogramLayout(bins, { formatTick: tick, formatEdge: tick, width: 300 });
        expect(layout.marks).toHaveLength(30);
        const [a, b] = layout.marks;
        expect(b!.bar.x - (a!.bar.x + a!.bar.width)).toBeCloseTo(1, 0);
        expect(a!.ring.x).toBeCloseTo(a!.bar.x - 2, 5);
        expect(layout.edges.length).toBeLessThan(31);
        expect(layout.scale.step % 1).toBe(0);
    });

    it('mirrors right to left', () => {
        const bins = histogramBins([1, 2, 3, 4], 2);
        const rtl = histogramLayout(bins, { formatTick: tick, formatEdge: tick, rtl: true });
        expect(rtl.marks[0]!.bar.x).toBeGreaterThan(rtl.marks[1]!.bar.x);
    });
});
