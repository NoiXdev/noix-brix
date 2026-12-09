import type { Chart } from 'chart.js';
import { describe, expect, it } from 'vitest';
import { crosshairPlugin, thresholdPlugin, washOf } from './lineChartPlugins';

// A chart stand-in: a 100 x 100 area where x and y map one to one, and a context that records
// what it was asked to draw.
function fakeChart(datasets: { data: { x: number; y: number | null }[]; borderColor: string }[]) {
    const calls: [string, ...unknown[]][] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
        get: (target, key: string) =>
            key in target ? target[key] : (...args: unknown[]) => void calls.push([key, ...args]),
        set: (target, key: string, value) => {
            calls.push([`set ${key}`, value]);
            target[key] = value;
            return true;
        },
    });
    const chart = {
        ctx,
        canvas: document.createElement('canvas'),
        chartArea: { left: 0, right: 100, top: 0, bottom: 100 },
        scales: {
            x: { getPixelForValue: (v: number) => v },
            y: { getPixelForValue: (v: number) => 100 - v },
        },
        data: { datasets },
        isDatasetVisible: (index: number) => index !== 1,
    } as unknown as Chart<'line'>;
    return { chart, calls };
}
const run = (hook: unknown, chart: Chart<'line'>, options: unknown) =>
    (hook as (c: Chart<'line'>, a: unknown, o: unknown) => void)(chart, {}, options);

describe('the crosshair plugin', () => {
    it('draws the line and a ringed point per shown series with a value there', () => {
        const { chart, calls } = fakeChart([
            { data: [{ x: 40, y: 10 }], borderColor: '#111111' },
            { data: [{ x: 40, y: 20 }], borderColor: '#222222' },
            { data: [{ x: 40, y: null }], borderColor: '#333333' },
        ]);
        run(crosshairPlugin.afterDatasetsDraw, chart, {
            timestamp: 40,
            color: '#666666',
            ground: '#ffffff',
        });
        expect(calls).toContainEqual(['moveTo', 40.5, 0]);
        expect(calls).toContainEqual(['lineTo', 40.5, 100]);
        const arcs = calls.filter((call) => call[0] === 'arc');
        // The hidden second series and the gap in the third draw no point.
        expect(arcs).toEqual([['arc', 40, 90, 4, 0, Math.PI * 2]]);
        expect(calls).toContainEqual(['set fillStyle', '#111111']);
        expect(calls).toContainEqual(['set strokeStyle', '#ffffff']);
    });

    it('draws nothing while hidden', () => {
        const { chart, calls } = fakeChart([]);
        run(crosshairPlugin.afterDatasetsDraw, chart, {
            timestamp: null,
            color: '#666',
            ground: '#fff',
        });
        expect(calls).toEqual([]);
    });
});

describe('the threshold plugin', () => {
    it('draws the band, the dashed line and the label in the on-wash ink', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                {
                    value: 70,
                    label: 'Bench capacity 12',
                    band: 'above',
                    line: '#aa6600',
                    ink: '#663300',
                    wash: 'rgba(170, 102, 0, 0.08)',
                },
            ],
        });
        expect(calls).toContainEqual(['fillRect', 0, 0, 100, 30]);
        expect(calls).toContainEqual(['setLineDash', [6, 4]]);
        expect(calls).toContainEqual(['set lineWidth', 1.5]);
        expect(calls).toContainEqual(['set fillStyle', '#663300']);
        expect(calls).toContainEqual(['fillText', 'Bench capacity 12', 96, 26]);
    });

    it('writes the label below the line when the band is below it', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 70, label: 'Low', band: 'below', line: '#c00', ink: '#800', wash: 'x' },
            ],
        });
        expect(calls).toContainEqual(['fillRect', 0, 30, 100, 70]);
        expect(calls).toContainEqual(['set textBaseline', 'top']);
        expect(calls).toContainEqual(['fillText', 'Low', 96, 34]);
    });
});

describe('washOf', () => {
    it('turns a hex into the same colour at a share of its strength', () => {
        expect(washOf('#aa6600', 0.08)).toBe('rgba(170, 102, 0, 0.08)');
    });
});
