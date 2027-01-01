import { describe, expect, it } from 'vitest';
import { labelWidth } from './barChartScale';
import {
    WATERFALL_RING_OFFSET,
    waterfallBars,
    waterfallChartLayout,
    waterfallGlyph,
    waterfallSign,
} from './waterfallChart';

const BILL = [
    { value: 180 },
    { value: 95 },
    { value: -30 },
    { value: 0, kind: 'total' as const },
    { value: -50 },
    { value: 999, kind: 'total' as const },
];
const tick = (value: number) => String(value);
const names = ['Labour', 'Parts', 'Loyalty discount', 'Subtotal', 'Deposit paid', 'Due on pick-up'];

describe('waterfallBars', () => {
    it('floats each change from the running total and anchors a total at zero', () => {
        const bars = waterfallBars(BILL);
        expect(bars.map((bar) => [bar.kind, bar.from, bar.to])).toEqual([
            ['rise', 0, 180],
            ['rise', 180, 275],
            ['fall', 275, 245],
            ['total', 0, 245],
            ['fall', 245, 195],
            ['total', 0, 195],
        ]);
        expect(bars[3]!.change).toBeNull();
    });

    it('opens at start, and counts a change that is not a number as 0', () => {
        const bars = waterfallBars([{ value: Number.NaN }, { value: 5 }], 10);
        expect(bars[0]).toMatchObject({ kind: 'rise', from: 10, to: 10, change: 0 });
        expect(bars[1]!.total).toBe(15);
    });

    it('needs no value on a total step, and counts a change without one as 0', () => {
        const bars = waterfallBars([{ value: 4 }, {}, { kind: 'total' }]);
        expect(bars[1]).toMatchObject({ kind: 'rise', from: 4, to: 4, change: 0 });
        expect(bars[2]).toMatchObject({ kind: 'total', from: 0, to: 4 });
    });

    it('signs a rise with a plus and a fall with the minus sign, each with its glyph', () => {
        const [rise, , fall, total] = waterfallBars(BILL);
        expect([waterfallSign(rise!), waterfallGlyph(rise!)]).toEqual(['+', '▲']);
        expect([waterfallSign(fall!), waterfallGlyph(fall!)]).toEqual(['−', '▼']);
        expect([waterfallSign(total!), waterfallGlyph(total!)]).toEqual(['', '']);
    });
});

describe('waterfallChartLayout', () => {
    const options = { names, values: names.map(() => '▲ +95'), formatTick: tick };

    it('hangs each change from the level before, linked by a line at that level', () => {
        const layout = waterfallChartLayout(waterfallBars(BILL), options);
        expect(layout.narrow).toBe(false);
        const [labour, parts, discount] = layout.marks;
        expect(parts!.bar.y + parts!.bar.height).toBeCloseTo(labour!.bar.y, 0);
        expect(discount!.bar.y).toBeCloseTo(parts!.bar.y, 0);
        expect(parts!.link!.y1).toBeCloseTo(labour!.bar.y, 0);
        expect(labour!.link).toBeNull();
        expect(labour!.ring.x).toBeCloseTo(labour!.bar.x - WATERFALL_RING_OFFSET, 5);
        expect(discount!.name.lines).toEqual(['Loyalty', 'discount']);
        expect(layout.ticks.map((at) => at.value)).toContain(0);
    });

    it('draws a change of 0 two high, and mirrors right to left', () => {
        const layout = waterfallChartLayout(waterfallBars([{ value: 0 }]), {
            ...options,
            names: ['None'],
        });
        expect(layout.marks[0]!.bar.height).toBe(2);
        const rtl = waterfallChartLayout(waterfallBars(BILL), { ...options, rtl: true });
        expect(rtl.marks[0]!.bar.x).toBeGreaterThan(rtl.marks[1]!.bar.x);
    });

    it('cuts a long name on a row short with an ellipsis, one line in its capped column', () => {
        const long = ['E-bike service with battery check', ...names.slice(1)];
        const layout = waterfallChartLayout(waterfallBars(BILL), {
            ...options,
            names: long,
            width: 320,
        });
        const lines = layout.marks[0]!.name.lines;
        expect(lines).toHaveLength(1);
        expect(lines[0]!.endsWith('\u2026')).toBe(true);
        expect(labelWidth(lines[0]!)).toBeLessThanOrEqual(320 * 0.34 - 10);
        expect(layout.marks[1]!.name.lines).toEqual([names[1]]);
        // Columns keep their wrapped names.
        const wide = waterfallChartLayout(waterfallBars(BILL), { ...options, names: long });
        expect(wide.marks[0]!.name.lines.join(' ')).toBe('E-bike service with battery check');
    });

    it('draws rows under 480, the bars running in the reading direction', () => {
        const layout = waterfallChartLayout(waterfallBars(BILL), { ...options, width: 320 });
        expect(layout.narrow).toBe(true);
        const [labour, parts] = layout.marks;
        expect(parts!.bar.x).toBeCloseTo(labour!.bar.x + labour!.bar.width, 0);
        expect(parts!.bar.y).toBeGreaterThan(labour!.bar.y);
        expect(labour!.name).toMatchObject({ x: 0, anchor: 'start' });
        const rtl = waterfallChartLayout(waterfallBars(BILL), {
            ...options,
            width: 320,
            rtl: true,
        });
        expect(rtl.marks[1]!.bar.x + rtl.marks[1]!.bar.width).toBeCloseTo(rtl.marks[0]!.bar.x, 0);
    });
});
