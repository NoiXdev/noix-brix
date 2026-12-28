import { describe, expect, it } from 'vitest';
import { barAt, readoutPlace, type BarChartLike } from './barReadout';

/**
 * A plain stand-in for a stacked chart: three columns 100px apart in a plot from 40 to 340, their
 * centres at 90, 190 and 290, and two series stacked 20px high each, 26px wide.
 */
function fakeChart(hidden: number[] = []): BarChartLike {
    const segment = (series: number, column: number) => ({
        inRange: (x: number, y: number) =>
            Math.abs(x - (90 + 100 * column)) <= 13 &&
            y <= 210 - 20 * series &&
            y >= 210 - 20 * (series + 1),
    });
    return {
        chartArea: { left: 40, right: 340, top: 10, bottom: 210 },
        width: 360,
        scales: {
            x: {
                getValueForPixel: (pixel) => (pixel - 90) / 100,
                getPixelForValue: (value) => 90 + 100 * value,
            },
        },
        data: { labels: ['Week 1', 'Week 2', 'Week 3'], datasets: [{}, {}] },
        isDatasetVisible: (index) => !hidden.includes(index),
        getDatasetMeta: (index) => ({ data: [0, 1, 2].map((column) => segment(index, column)) }),
    };
}

describe('barReadout', () => {
    it('reads the column under a point inside the chart area, and nothing outside it', () => {
        const chart = fakeChart();

        expect(barAt(chart, 180, 50, 'column')).toEqual({ index: 1, dataset: null });
        expect(barAt(chart, 30, 50, 'column')).toBeNull();
        expect(barAt(chart, 180, 220, 'column')).toBeNull();
        expect(barAt(chart, 180, 5, 'column')).toBeNull();
    });

    it('reads the shown segment under a point, skipping a hidden series', () => {
        expect(barAt(fakeChart(), 290, 180, 'segment')).toEqual({ index: 2, dataset: 1 });
        expect(barAt(fakeChart(), 290, 200, 'segment')).toEqual({ index: 2, dataset: 0 });
        expect(barAt(fakeChart([1]), 290, 180, 'segment')).toBeNull();
        // Inside the column's category but beside its bar: no segment.
        expect(barAt(fakeChart(), 240, 200, 'segment')).toBeNull();
    });

    it('clamps the column to the labels', () => {
        const chart = fakeChart();

        expect(barAt(chart, 41, 50, 'column')).toEqual({ index: 0, dataset: null });
        expect(barAt(chart, 340, 50, 'column')).toEqual({ index: 2, dataset: null });
    });

    it('places the panel on the side with more room, 22px off the column and 8px below the top', () => {
        const chart = fakeChart();

        expect(readoutPlace(chart, { index: 0, dataset: null })).toEqual({
            left: '112px',
            right: undefined,
            top: '18px',
        });
        expect(readoutPlace(chart, { index: 2, dataset: 1 })).toEqual({
            left: undefined,
            right: '92px',
            top: '18px',
        });
    });

    it("holds the panel inside the plot at a side's edge where neither side has its 170px", () => {
        // A 311px phone plot: the middle column's centre at 150 leaves 128 and 139px.
        const phone = { ...fakeChart(), width: 311 };
        const middle = (centre: number) => ({
            ...phone,
            scales: { x: { getValueForPixel: () => 0, getPixelForValue: () => centre } },
        });

        expect(readoutPlace(middle(150), { index: 1, dataset: null })).toEqual({
            left: undefined,
            right: '4px',
            top: '18px',
        });
        expect(readoutPlace(middle(170), { index: 1, dataset: null })).toEqual({
            left: '4px',
            right: undefined,
            top: '18px',
        });
        // A column at the phone plot's edge still has the room on its other side.
        expect(readoutPlace(middle(30), { index: 0, dataset: null })).toEqual({
            left: '52px',
            right: undefined,
            top: '18px',
        });
    });
});
