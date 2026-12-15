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

    it('reads the point at its index, so a repeated timestamp shows its own values', () => {
        const { chart, calls } = fakeChart([
            {
                data: [
                    { x: 40, y: 10 },
                    { x: 40, y: 30 },
                ],
                borderColor: '#111111',
            },
        ]);
        run(crosshairPlugin.afterDatasetsDraw, chart, {
            timestamp: 40,
            index: 1,
            color: '#666666',
            ground: '#ffffff',
        });
        expect(calls.filter((call) => call[0] === 'arc')).toEqual([
            ['arc', 40, 70, 4, 0, Math.PI * 2],
        ]);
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

describe('the threshold plugin at the edges of the plot', () => {
    const line = { line: '#c00', ink: '#800', wash: 'w' };
    it('fills the whole plot with a band that covers it from a line outside it', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 120, label: 'High', band: 'below', ...line }],
        });
        expect(calls).toContainEqual(['fillRect', 0, 0, 100, 100]);
        expect(calls.filter((call) => call[0] === 'lineTo' || call[0] === 'fillText')).toEqual([]);
    });

    it('draws nothing of a line outside the plot whose band lies outside too', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 120, label: 'High', band: 'above', ...line }],
        });
        expect(
            calls.filter((call) => ['fillRect', 'lineTo', 'fillText'].includes(call[0])),
        ).toEqual([]);
    });

    it('writes a label that would leave the top of the plot below its line', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 95, label: 'Near the top', ...line }],
        });
        expect(calls).toContainEqual(['set textBaseline', 'top']);
        expect(calls).toContainEqual(['fillText', 'Near the top', 96, 9]);
    });

    it('writes a label that would leave the bottom of the plot above its line', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 5, label: 'Near the floor', band: 'below', ...line }],
        });
        expect(calls).toContainEqual(['set textBaseline', 'bottom']);
        expect(calls).toContainEqual(['fillText', 'Near the floor', 96, 91]);
    });
});

describe('washOf', () => {
    it('turns a hex into the same colour at a share of its strength', () => {
        expect(washOf('#aa6600', 0.08)).toBe('rgba(170, 102, 0, 0.08)');
    });
});

describe('close threshold labels', () => {
    const baseLine = { line: '#c00', ink: '#800', wash: 'w' };

    it('separates two close threshold labels so their vertical boxes do not intersect', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 80, label: 'Warn 80', band: 'above', tone: 'warning', ...baseLine },
                { value: 86, label: 'Danger 86', band: 'above', tone: 'danger', ...baseLine },
            ],
        });
        const textCalls = calls.filter((c) => c[0] === 'fillText');
        expect(textCalls).toHaveLength(2);

        const boxes = textCalls.map((c, idx) => {
            const baselineCall = calls
                .slice(0, calls.indexOf(c))
                .reverse()
                .find((prev) => prev[0] === 'set textBaseline');
            const y = c[3] as number;
            const isTop = baselineCall?.[1] === 'top';
            return {
                label: c[1],
                top: isTop ? y : y - 11,
                bottom: isTop ? y + 11 : y,
                idx,
            };
        });
        const [a, b] = boxes[0]!.top <= boxes[1]!.top ? [boxes[0]!, boxes[1]!] : [boxes[1]!, boxes[0]!];
        expect(a.bottom).toBeLessThanOrEqual(b.top);
    });

    it('omits the lower-priority warning label when neither fits inside a tight plot', () => {
        const { chart, calls } = fakeChart([]);
        chart.chartArea = { left: 0, right: 100, top: 0, bottom: 20 };
        chart.scales.y = { getPixelForValue: (v: number) => 20 - v } as never;
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 10, label: 'Warn', band: 'above', tone: 'warning', ...baseLine },
                { value: 11, label: 'Danger', band: 'above', tone: 'danger', ...baseLine },
            ],
        });
        const textCalls = calls.filter((c) => c[0] === 'fillText');
        expect(textCalls.map((c) => c[1])).toEqual(['Danger']);
    });
});
