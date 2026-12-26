import type { Chart } from 'chart.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    SCATTER_RING_GAP,
    SCATTER_RING_RADIUS,
    createScatterPlugin,
    markPixel,
    mixOver,
    nearestMark,
    paintOrder,
    type PixelChart,
    type ScatterMark,
    type ScatterPaint,
} from './scatterChartPlugins';

// jsdom has no canvas and no Path2D: the context records every call and every property it is
// given, in order, and the Path2D stub keeps its path string, so what the plugin draws is read
// back as a list of steps.
type Step = [string, ...unknown[]];
class FakePath2D {
    static made = 0;
    constructor(readonly d: string) {
        FakePath2D.made += 1;
    }
}
function recordingContext(): { ctx: CanvasRenderingContext2D; steps: Step[] } {
    const steps: Step[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
        get(_target, name) {
            return (...args: unknown[]) => {
                steps.push([
                    String(name),
                    ...args.map((arg) => (arg instanceof FakePath2D ? arg.d : arg)),
                ]);
            };
        },
        set(_target, name, value) {
            steps.push([`${String(name)}=`, value]);
            return true;
        },
    });
    return { ctx: ctx as unknown as CanvasRenderingContext2D, steps };
}

const AREA = { left: 40, top: 10, right: 440, bottom: 310 };
function fakeChart(ctx: CanvasRenderingContext2D, hidden: number[] = []) {
    return {
        ctx,
        chartArea: AREA,
        scales: {
            x: { getPixelForValue: (value: number) => AREA.left + value * 100 },
            y: { getPixelForValue: (value: number) => AREA.bottom - value },
        },
        isDatasetVisible: (index: number) => !hidden.includes(index),
    };
}
const mark = (over: Partial<ScatterMark>): ScatterMark => ({
    dataset: 0,
    index: 0,
    x: 1,
    y: 100,
    colour: '#ff0000',
    shape: 'circle',
    radius: null,
    ...over,
});
const paintWith = (marks: ScatterMark[], active: number | null = null): ScatterPaint => ({
    marks,
    ground: '#ffffff',
    ring: '#0000aa',
    active,
    size: 3.6,
});
/** Runs the plugin's hook as chart.js does after the datasets, with no arguments it reads. */
const drawWith = (plugin: ReturnType<typeof createScatterPlugin>, chart: Chart<'scatter'>) =>
    (plugin.afterDatasetsDraw as unknown as (chart: Chart<'scatter'>) => void)(chart);
function drawOnce(paint: ScatterPaint | null, hidden: number[] = []): Step[] {
    const { ctx, steps } = recordingContext();
    const plugin = createScatterPlugin(() => paint);
    drawWith(plugin, fakeChart(ctx, hidden) as unknown as Chart<'scatter'>);
    return steps;
}
const named = (steps: Step[], name: string) => steps.filter((step) => step[0] === name);

const realPath2D = globalThis.Path2D;
beforeEach(() => {
    FakePath2D.made = 0;
    globalThis.Path2D = FakePath2D as unknown as typeof Path2D;
});
afterEach(() => {
    globalThis.Path2D = realPath2D;
});

describe('the scatter plugin', () => {
    it('clips every mark to the plot area, and restores the context after', () => {
        const steps = drawOnce(paintWith([mark({})]));
        expect(steps.slice(0, 4)).toEqual([
            ['save'],
            ['beginPath'],
            ['rect', 40, 10, 400, 300],
            ['clip'],
        ]);
        expect(steps.at(-1)).toEqual(['restore']);
    });

    it('draws a filled shape at the origin, moved to its point, inside a 1px casing of the ground', () => {
        const steps = drawOnce(paintWith([mark({ shape: 'square' })]));
        const at = steps.findIndex((step) => step[0] === 'translate');
        expect(steps.slice(at, at + 8)).toEqual([
            ['translate', 140, 210],
            ['fillStyle=', '#ff0000'],
            ['fill', expect.stringMatching(/^M/)],
            ['strokeStyle=', '#ffffff'],
            ['lineWidth=', 1],
            ['stroke', expect.stringMatching(/^M/)],
            ['translate', -140, -210],
            ['restore'],
        ]);
    });

    it('strokes the cross twice: a casing 4.2px wide in the ground, then the role at 2.2px', () => {
        const steps = drawOnce(paintWith([mark({ shape: 'cross' })]));
        const at = steps.findIndex((step) => step[0] === 'translate');
        expect(steps.slice(at + 1, at + 7)).toEqual([
            ['strokeStyle=', '#ffffff'],
            ['lineWidth=', 4.2],
            ['stroke', expect.any(String)],
            ['strokeStyle=', '#ff0000'],
            ['lineWidth=', 2.2],
            ['stroke', expect.any(String)],
        ]);
        expect(named(steps, 'fill')).toEqual([]);
    });

    it('draws a bubble as its opaque 10% tint inside a 1.5px edge, the largest first', () => {
        const steps = drawOnce(
            paintWith([mark({ x: 1, radius: 6 }), mark({ x: 2, index: 1, radius: 18 })]),
        );
        expect(named(steps, 'arc')).toEqual([
            ['arc', 240, 210, 18, 0, Math.PI * 2],
            ['arc', 140, 210, 6, 0, Math.PI * 2],
        ]);
        const at = steps.findIndex((step) => step[0] === 'arc');
        expect(steps.slice(at + 1, at + 6)).toEqual([
            ['fillStyle=', mixOver('#ff0000', '#ffffff', 0.1)],
            ['fill'],
            ['strokeStyle=', '#ff0000'],
            ['lineWidth=', 1.5],
            ['stroke'],
        ]);
        expect(named(steps, 'translate')).toEqual([]);
    });

    it("skips a hidden series' marks and a mark outside the plot area", () => {
        const steps = drawOnce(
            paintWith([
                mark({ dataset: 1 }),
                mark({ x: 9 }),
                mark({ y: -40 }),
                mark({ x: 2, index: 3 }),
            ]),
            [1],
        );
        expect(named(steps, 'translate')).toEqual([
            ['translate', 240, 210],
            ['translate', -240, -210],
        ]);
    });

    it('rings the held mark last, outside the clip: 7.5 round a point, 3 outside a bubble', () => {
        const point = drawOnce(paintWith([mark({}), mark({ x: 2, index: 1 })], 0));
        const last = point.slice(point.findIndex((step) => step[0] === 'restore') + 1);
        expect(last).toEqual([
            ['save'],
            ['beginPath'],
            ['arc', 140, 210, SCATTER_RING_RADIUS, 0, Math.PI * 2],
            ['strokeStyle=', '#0000aa'],
            ['lineWidth=', 2],
            ['setLineDash', []],
            ['stroke'],
            ['restore'],
        ]);
        const bubble = drawOnce(paintWith([mark({ radius: 12 })], 0));
        expect(named(bubble, 'arc').at(-1)).toEqual([
            'arc',
            140,
            210,
            12 + SCATTER_RING_GAP,
            0,
            Math.PI * 2,
        ]);
    });

    it('rings nothing when the held mark is hidden or outside the plot area', () => {
        expect(named(drawOnce(paintWith([mark({ dataset: 1 })], 0), [1]), 'arc')).toEqual([]);
        expect(named(drawOnce(paintWith([mark({ x: 9 })], 0)), 'arc')).toEqual([]);
    });

    it('builds one path per shape and size, and reuses it on the next draw', () => {
        const { ctx } = recordingContext();
        const paint = paintWith([mark({}), mark({ x: 2, index: 1 }), mark({ shape: 'triangle' })]);
        const plugin = createScatterPlugin(() => paint);
        const chart = fakeChart(ctx) as unknown as Chart<'scatter'>;
        drawWith(plugin, chart);
        drawWith(plugin, chart);
        expect(FakePath2D.made).toBe(2);
        expect(plugin.paint()).toBe(paint);
    });

    it('draws nothing while there is nothing to paint', () => {
        expect(drawOnce(null)).toEqual([]);
    });
});

describe('the hit test', () => {
    const chart: PixelChart = fakeChart(recordingContext().ctx);

    it('places a mark on the canvas, and not outside the plot area or without scales', () => {
        expect(markPixel(chart, mark({}))).toEqual({ x: 140, y: 210 });
        expect(markPixel(chart, mark({ x: 0 }))).toEqual({ x: 40, y: 210 });
        expect(markPixel(chart, mark({ x: -1 }))).toBeNull();
        expect(markPixel(chart, mark({ y: 400 }))).toBeNull();
        expect(markPixel({ scales: {}, chartArea: AREA }, mark({}))).toBeNull();
    });

    it('finds the drawn mark nearest a pixel, however far, and skips one outside the area', () => {
        const marks = [mark({ x: 1 }), mark({ x: 3 }), mark({ x: 9 })];
        expect(nearestMark(chart, marks, 150, 200)).toBe(0);
        expect(nearestMark(chart, marks, 430, 20)).toBe(1);
        expect(nearestMark(chart, [mark({ x: 9 })], 430, 20)).toBe(-1);
    });

    it('paints the largest bubble first, and a wash as one opaque colour', () => {
        expect(
            paintOrder([mark({ radius: 4 }), mark({ radius: 9 }), mark({}), mark({ radius: 9 })]),
        ).toEqual([1, 3, 0, 2]);
        expect(mixOver('#ff0000', '#ffffff', 0.1)).toBe('#ffe6e6');
    });
});
