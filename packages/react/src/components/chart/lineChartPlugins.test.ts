import type { Chart } from 'chart.js';
import { describe, expect, it } from 'vitest';
import {
    casingPlugin,
    crosshairPlugin,
    rangePlugin,
    rangeRuns,
    thresholdDash,
    thresholdPlugin,
    thresholdRank,
    washOf,
} from './lineChartPlugins';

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

describe('the threshold plugin with labels close together', () => {
    const warning = { line: '#a60', ink: '#630', wash: 'w', rank: 1 };
    const danger = { line: '#c00', ink: '#800', wash: 'd', rank: 0 };
    const HEIGHT = 11;
    const GAP = 4;

    /** Each written label with the box it takes, read from the baseline it was written on. */
    function written(calls: [string, ...unknown[]][]) {
        let baseline = 'alphabetic';
        const boxes: { text: string; top: number; bottom: number }[] = [];
        for (const call of calls) {
            if (call[0] === 'set textBaseline') baseline = call[1] as string;
            if (call[0] !== 'fillText') continue;
            const y = call[3] as number;
            const top = baseline === 'top' ? y : y - HEIGHT;
            boxes.push({ text: call[1] as string, top, bottom: top + HEIGHT });
        }
        return boxes;
    }
    function expectApart(boxes: { top: number; bottom: number }[]) {
        for (const [i, a] of boxes.entries())
            for (const b of boxes.slice(i + 1))
                expect(
                    a.bottom + GAP <= b.top || b.bottom + GAP <= a.top,
                    JSON.stringify([a, b]),
                ).toBe(true);
    }
    function expectInside(boxes: { top: number; bottom: number }[], top = 0, bottom = 100) {
        for (const box of boxes) {
            expect(box.top).toBeGreaterThanOrEqual(top);
            expect(box.bottom).toBeLessThanOrEqual(bottom);
        }
    }
    const lone = (threshold: object) => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, { lines: [threshold] });
        return written(calls)[0]!;
    };

    it('keeps two labels less than one label height apart from each other', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 50, label: 'Bench full', ...warning },
                { value: 45, label: 'Bench over', ...danger },
            ],
        });
        const boxes = written(calls);
        expect(boxes.map((box) => box.text)).toEqual(['Bench full', 'Bench over']);
        expectApart(boxes);
        expectInside(boxes);
        // Both lines are drawn.
        expect(calls.filter((call) => call[0] === 'lineTo')).toHaveLength(2);
    });

    it('keeps the danger label in its place and moves the warning label', () => {
        for (const order of ['warning first', 'danger first']) {
            const { chart, calls } = fakeChart([]);
            const full = { value: 50, label: 'Bench full', ...warning };
            const over = { value: 47, label: 'Bench over', ...danger };
            run(thresholdPlugin.beforeDatasetsDraw, chart, {
                lines: order === 'warning first' ? [full, over] : [over, full],
            });
            const boxes = written(calls);
            const overBox = boxes.find((box) => box.text === 'Bench over')!;
            const fullBox = boxes.find((box) => box.text === 'Bench full')!;
            expect(overBox, order).toEqual(lone(over));
            expect(fullBox, order).not.toEqual(lone(full));
            expectApart(boxes);
        }
    });

    it('settles a label of the same tone in the given order', () => {
        const { chart, calls } = fakeChart([]);
        const first = { value: 50, label: 'First', ...warning };
        const second = { value: 48, label: 'Second', ...warning };
        run(thresholdPlugin.beforeDatasetsDraw, chart, { lines: [first, second] });
        const boxes = written(calls);
        expect(boxes.find((box) => box.text === 'First')).toEqual(lone(first));
        expectApart(boxes);
    });

    it('keeps three close thresholds apart, each label written once', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 50, label: 'One', ...warning },
                { value: 48, label: 'Two', band: 'below', ...danger },
                { value: 46, label: 'Three', ...warning },
            ],
        });
        const boxes = written(calls);
        expect(boxes.map((box) => box.text).sort()).toEqual(['One', 'Three', 'Two']);
        expectApart(boxes);
        expectInside(boxes);
    });

    it('keeps three thresholds at the same value apart', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 50, label: 'One', ...warning },
                { value: 50, label: 'Two', ...danger },
                { value: 50, label: 'Three', ...warning },
            ],
        });
        const boxes = written(calls);
        expect(boxes.map((box) => box.text).sort()).toEqual(['One', 'Three', 'Two']);
        expect(boxes.find((box) => box.text === 'Two')).toEqual(
            lone({ value: 50, label: 'Two', ...danger }),
        );
        expectApart(boxes);
        expectInside(boxes);
    });

    it('gives a threshold outside the plot no room beside one inside', () => {
        const { chart, calls } = fakeChart([]);
        const inside = { value: 92, label: 'Inside', ...warning };
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 104, label: 'Outside', band: 'below', ...danger }, inside],
        });
        expect(written(calls)).toEqual([lone(inside)]);
    });

    it('writes the danger label only where the plot has room for one', () => {
        const { chart, calls } = fakeChart([]);
        // 15px high: one label and its gap.
        Object.assign(chart.chartArea, { top: 85, bottom: 100 });
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [
                { value: 0, label: 'Bench full', ...warning },
                { value: 1, label: 'Bench over', ...danger },
            ],
        });
        const boxes = written(calls);
        expect(boxes.map((box) => box.text)).toEqual(['Bench over']);
        expectInside(boxes, 85, 100);
        // Both lines are still drawn.
        expect(calls.filter((call) => call[0] === 'lineTo')).toHaveLength(2);
    });

    it('writes a lone label in a plot exactly high enough for it where it writes it today', () => {
        const { chart, calls } = fakeChart([]);
        Object.assign(chart.chartArea, { top: 85, bottom: 100 });
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 0, label: 'Bench full', ...warning }],
        });
        expect(calls).toContainEqual(['set textBaseline', 'bottom']);
        expect(calls).toContainEqual(['fillText', 'Bench full', 96, 96]);
        expect(written(calls)).toHaveLength(1);
    });

    it('pulls a lone label inside a plot too small for it on either side of its line', () => {
        const { chart, calls } = fakeChart([]);
        // 20px high: under one label and its gap on each side of a line in the middle.
        Object.assign(chart.chartArea, { top: 80, bottom: 100 });
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 10, label: 'Bench full', ...warning }],
        });
        expect(calls).toContainEqual(['set textBaseline', 'top']);
        expect(calls).toContainEqual(['fillText', 'Bench full', 96, 89]);
        const boxes = written(calls);
        expect(boxes).toHaveLength(1);
        expectInside(boxes, 80, 100);
    });

    it('writes no label in a plot lower than one label, and still draws its line', () => {
        const { chart, calls } = fakeChart([]);
        Object.assign(chart.chartArea, { top: 90, bottom: 100 });
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 5, label: 'Bench full', ...warning }],
        });
        expect(written(calls)).toEqual([]);
        expect(calls.filter((call) => call[0] === 'lineTo')).toHaveLength(1);
    });
});

describe('the threshold plugin with a line style and a muted tone', () => {
    const muted = { line: '#666666', ink: '#666666', wash: 'm', rank: 2 };
    const dashes = (calls: [string, ...unknown[]][]) =>
        calls.filter((call) => call[0] === 'setLineDash').map((call) => call[1]);

    it('strokes each style with its own dash and puts the dash back after the line', () => {
        for (const [dash, expected] of [
            [
                [6, 4],
                [6, 4],
            ],
            [
                [2, 3],
                [2, 3],
            ],
            [[], []],
        ] as const) {
            const { chart, calls } = fakeChart([]);
            run(thresholdPlugin.beforeDatasetsDraw, chart, {
                lines: [{ value: 50, label: 'Level', dash, ...muted }],
            });
            expect(dashes(calls)).toEqual([expected, []]);
            expect(calls).toContainEqual(['set lineWidth', 1.5]);
        }
    });

    it('dashes a line that names no dash, as every line was before the styles', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 50, label: 'Level', ...muted }],
        });
        expect(dashes(calls)).toEqual([[6, 4], []]);
    });

    it('draws a muted line as the component hands it over: no band, its label above it', () => {
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [{ value: 70, label: 'Clears at 70', dash: [2, 3], ...muted }],
        });
        expect(calls.filter((call) => call[0] === 'fillRect')).toEqual([]);
        expect(calls).toContainEqual(['set strokeStyle', '#666666']);
        expect(calls).toContainEqual(['set textBaseline', 'bottom']);
        expect(calls).toContainEqual(['fillText', 'Clears at 70', 96, 26]);
    });

    it('settles a muted label after a danger and a warning label, though it is given first', () => {
        const danger = { value: 50, label: 'Danger', line: '#c00', ink: '#800', wash: 'd' };
        const warning = { value: 48, label: 'Warning', line: '#a60', ink: '#630', wash: 'w' };
        const level = { value: 49, label: 'Muted', ...muted };
        const alone = (threshold: object) => {
            const { chart, calls } = fakeChart([]);
            run(thresholdPlugin.beforeDatasetsDraw, chart, { lines: [threshold] });
            return calls.find((call) => call[0] === 'fillText');
        };
        const { chart, calls } = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            lines: [level, { ...warning, rank: 1 }, { ...danger, rank: 0 }],
        });
        const texts = calls.filter((call) => call[0] === 'fillText');
        // The danger label keeps its own place; the muted one, ranked last, is the one that moves.
        expect(texts).toContainEqual(alone({ ...danger, rank: 0 }));
        expect(texts).not.toContainEqual(alone(level));
        expect(thresholdRank('danger')).toBeLessThan(thresholdRank('warning'));
        expect(thresholdRank('warning')).toBeLessThan(thresholdRank('muted'));
    });
});

describe('thresholdDash and thresholdRank', () => {
    it('gives each line style its dash, and any other value the dashed one', () => {
        expect(thresholdDash('dashed')).toEqual([6, 4]);
        expect(thresholdDash('dotted')).toEqual([2, 3]);
        expect(thresholdDash('solid')).toEqual([]);
        expect(thresholdDash(undefined)).toEqual([6, 4]);
        expect(thresholdDash('wavy')).toEqual([6, 4]);
    });

    it('ranks danger 0, warning 1 and muted 2', () => {
        expect(['danger', 'warning', 'muted'].map(thresholdRank)).toEqual([0, 1, 2]);
    });
});

describe('washOf', () => {
    it('turns a hex into the same colour at a share of its strength', () => {
        expect(washOf('#aa6600', 0.08)).toBe('rgba(170, 102, 0, 0.08)');
    });
});

describe('the casing of an area chart', () => {
    /** A line through four points with a gap at the third, as chart.js hands its points over. */
    function lineMeta() {
        const data = [
            { x: 0, y: 10 },
            { x: 10, y: 20 },
            { x: 20, y: null },
            { x: 30, y: 40 },
        ];
        const points = data.map((point) => ({
            x: point.x,
            y: point.y === null ? NaN : 100 - point.y,
            skip: point.y === null,
        }));
        return { data, points };
    }
    const cased = (color: string | undefined, index = 0, type = 'line') => {
        const { data, points } = lineMeta();
        const { chart, calls } = fakeChart([
            { data, borderColor: '#111111' },
            { data, borderColor: '#222222' },
        ]);
        (casingPlugin.beforeDatasetDraw as (c: unknown, a: unknown, o: unknown) => void)(
            chart,
            { index, meta: { type, data: points } },
            { color },
        );
        return calls;
    };
    /** A label's plate needs the label's width: the stand-in measures 6px a character. */
    function measuring(chart: Chart<'line'>) {
        (chart.ctx as unknown as Record<string, unknown>).measureText = (text: string) => ({
            width: text.length * 6,
        });
    }

    it("cases a dataset's line in the ground, broken at its gaps", () => {
        const calls = cased('#ffffff');

        expect(calls).toContainEqual(['set strokeStyle', '#ffffff']);
        expect(calls).toContainEqual(['set lineWidth', 5]);
        expect(calls).toContainEqual(['set lineCap', 'round']);
        expect(calls).toContainEqual(['set lineJoin', 'round']);
        expect(calls).toContainEqual(['setLineDash', []]);
        // Clipped to the plot grown by half the casing's width.
        expect(calls).toContainEqual(['rect', -2.5, -2.5, 105, 105]);
        expect(calls.filter((call) => call[0] === 'moveTo' || call[0] === 'lineTo')).toEqual([
            ['moveTo', 0, 90],
            ['lineTo', 10, 80],
            ['moveTo', 30, 60],
        ]);
        expect(calls.filter((call) => call[0] === 'stroke')).toHaveLength(1);
    });

    it('draws no casing without a colour, or for a hidden dataset', () => {
        expect(cased(undefined)).toEqual([]);
        // The stand-in's second dataset is hidden.
        expect(cased('#ffffff', 1)).toEqual([]);
    });

    it("never cases a combo chart's bars", () => {
        expect(cased('#ffffff', 0, 'bar')).toEqual([]);
    });

    it('cases a threshold line under its stroke and puts a plate under its label', () => {
        const { chart, calls } = fakeChart([]);
        measuring(chart);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            casing: '#ffffff',
            lines: [{ value: 50, label: 'Target', line: '#666666', ink: '#666666', wash: 'w' }],
        });
        const widths = calls.filter((call) => call[0] === 'set lineWidth');
        expect(widths).toEqual([
            ['set lineWidth', 4.5],
            ['set lineWidth', 1.5],
        ]);
        const casing = calls.findIndex((call) => call[0] === 'set lineWidth' && call[1] === 4.5);
        expect(calls[casing - 1]).toEqual(['set strokeStyle', '#ffffff']);
        // The label is 36px wide and ends 4px before the plot's right edge, above the line.
        const plate = calls.findIndex((call) => call[0] === 'fillRect');
        expect(calls[plate]).toEqual(['fillRect', 57, 34, 42, 12]);
        expect(calls[plate - 1]).toEqual(['set fillStyle', '#ffffff']);
        const text = calls.findIndex((call) => call[0] === 'fillText');
        expect(text).toBeGreaterThan(plate);
        expect(calls[text]).toEqual(['fillText', 'Target', 96, 46]);
    });

    it('plates a label on its band with the band over the ground', () => {
        const { chart, calls } = fakeChart([]);
        measuring(chart);
        run(thresholdPlugin.beforeDatasetsDraw, chart, {
            casing: '#ffffff',
            lines: [
                { value: 70, label: 'Cap', band: 'above', line: '#a', ink: '#b', wash: 'band' },
            ],
        });
        const rects = calls.filter((call) => call[0] === 'fillRect');
        // The band itself, then the plate in the ground and the band again over it.
        expect(rects).toEqual([
            ['fillRect', 0, 0, 100, 30],
            ['fillRect', 75, 14, 24, 12],
            ['fillRect', 75, 14, 24, 12],
        ]);
        const fills = calls.filter((call) => call[0] === 'set fillStyle').map((call) => call[1]);
        expect(fills).toEqual(['band', '#ffffff', 'band', '#b']);
    });

    it('draws no casing and no plate without casing', () => {
        const lines = [{ value: 50, label: 'Target', line: '#6', ink: '#6', wash: 'w' }];
        const plain = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, plain.chart, { lines });
        const unset = fakeChart([]);
        run(thresholdPlugin.beforeDatasetsDraw, unset.chart, { lines, casing: undefined });

        expect(unset.calls).toEqual(plain.calls);
        expect(plain.calls.filter((call) => call[0] === 'fillRect')).toEqual([]);
        expect(plain.calls.filter((call) => call[0] === 'set lineWidth')).toEqual([
            ['set lineWidth', 1.5],
        ]);
    });

    it('cases the crosshair', () => {
        const { chart, calls } = fakeChart([]);
        run(crosshairPlugin.afterDatasetsDraw, chart, {
            timestamp: 40,
            color: '#666666',
            ground: '#ffffff',
            casing: '#ffffff',
        });
        const strokes = calls.filter(
            (call) => call[0] === 'set lineWidth' || call[0] === 'set strokeStyle',
        );
        expect(strokes).toEqual([
            ['set strokeStyle', '#ffffff'],
            ['set lineWidth', 4],
            ['set strokeStyle', '#666666'],
            ['set lineWidth', 1],
        ]);
        expect(calls).toContainEqual(['set lineCap', 'butt']);
    });
});

describe('the range plugin', () => {
    const X = [10, 20, 30, 40, 50, 60];

    it('runs over places with both a low and a high, two or more in a row', () => {
        expect(rangeRuns([1, 1, null, 1, 1, 1], [2, 2, 2, 2, null, 2])).toEqual([[0, 1]]);
        expect(rangeRuns([1, 1, 1, 1], [2, 2, 2, 2])).toEqual([[0, 1, 2, 3]]);
        // A place alone between gaps takes no band.
        expect(rangeRuns([1, null, 1, null, 1, 1], [2, 2, 2, 2, 2, 2])).toEqual([[4, 5]]);
        expect(rangeRuns([], [])).toEqual([]);
    });

    it('fills the shape along the high and back along the low, in the wash, clipped to the plot', () => {
        const { chart, calls } = fakeChart([]);
        run(rangePlugin.beforeDraw, chart, {
            bands: [
                {
                    x: X,
                    low: [10, 20, 30, null, 40, 50],
                    high: [30, 40, 50, 60, 60, 70],
                    wash: 'rgba(1, 1, 1, 0.14)',
                },
            ],
        });
        expect(calls[0]).toEqual(['save']);
        expect(calls).toContainEqual(['rect', 0, 0, 100, 100]);
        expect(calls.findIndex((call) => call[0] === 'clip')).toBeLessThan(
            calls.findIndex((call) => call[0] === 'fill'),
        );
        expect(calls).toContainEqual(['set fillStyle', 'rgba(1, 1, 1, 0.14)']);
        const path = calls
            .slice(calls.findIndex((call) => call[0] === 'set fillStyle'))
            .filter((call) => ['moveTo', 'lineTo', 'closePath'].includes(call[0]));
        expect(path).toEqual([
            // The first run, 10 to 30: along the high, back along the low.
            ['moveTo', 10, 70],
            ['lineTo', 20, 60],
            ['lineTo', 30, 50],
            ['lineTo', 30, 70],
            ['lineTo', 20, 80],
            ['lineTo', 10, 90],
            ['closePath'],
            // The gap in the low at 40 ends it; the second run is 50 and 60.
            ['moveTo', 50, 40],
            ['lineTo', 60, 30],
            ['lineTo', 60, 50],
            ['lineTo', 50, 60],
            ['closePath'],
        ]);
        expect(calls.filter((call) => call[0] === 'fill')).toHaveLength(1);
        expect(calls.at(-1)).toEqual(['restore']);
    });

    it('draws a low above its high between the two all the same', () => {
        const { chart, calls } = fakeChart([]);
        run(rangePlugin.beforeDraw, chart, {
            bands: [{ x: [10, 20], low: [40, 40], high: [20, 20], wash: '#000' }],
        });
        expect(calls).toContainEqual(['moveTo', 10, 80]);
        expect(calls).toContainEqual(['lineTo', 10, 60]);
        expect(calls.filter((call) => call[0] === 'fill')).toHaveLength(1);
    });

    it('draws one fill per band, in order, and nothing with no band', () => {
        const { chart, calls } = fakeChart([]);
        run(rangePlugin.beforeDraw, chart, {
            bands: [
                { x: [10, 20], low: [1, 1], high: [2, 2], wash: '#111' },
                { x: [10, 20], low: [1, null], high: [2, 2], wash: '#222' },
                { x: [10, 20], low: [3, 3], high: [4, 4], wash: '#333' },
            ],
        });
        expect(calls.filter((call) => call[0] === 'set fillStyle')).toEqual([
            ['set fillStyle', '#111'],
            ['set fillStyle', '#333'],
        ]);
        const quiet = fakeChart([]);
        run(rangePlugin.beforeDraw, quiet.chart, { bands: [] });
        expect(quiet.calls).toEqual([]);
    });
});
