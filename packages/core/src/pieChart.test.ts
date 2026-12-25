import { describe, expect, it } from 'vitest';
import {
    PIE_CHART_LIFT,
    PIE_CHART_RADIUS,
    PIE_CHART_RING_OFFSET,
    pieChartLayout,
    pieHoleRadius,
    pieReadoutAnchor,
    pieSliceLift,
    pieSlicePath,
} from './pieChart';

const JOBS = [
    { id: 'tune', label: 'Tune-up', value: 42 },
    { id: 'brakes', label: 'Brakes', value: 28 },
    { id: 'wheels', label: 'Wheels and tyres', value: 23 },
    { id: 'drive', label: 'Drivetrain', value: 17 },
    { id: 'ebike', label: 'E-bike service', value: 11 },
    { id: 'bells', label: 'Bells', value: 5 },
    { id: 'lights', label: 'Lights', value: 4 },
];

const TURN = Math.PI * 2;

describe('pieChartLayout', () => {
    it('keeps the caller order, folds the rest into Other last, and shares 100%', () => {
        const { parts, total, left } = pieChartLayout(JOBS);
        expect(total).toBe(130);
        expect(left).toEqual([]);
        expect(parts.map((part) => part.slice?.id ?? 'other')).toEqual([
            'tune',
            'brakes',
            'wheels',
            'drive',
            'ebike',
            'other',
        ]);
        expect(parts.at(-1)!.holds.map((slice) => slice.id)).toEqual(['bells', 'lights']);
        expect(parts.at(-1)!.value).toBe(9);
        expect(parts.map((part) => part.share)).toEqual([323, 215, 177, 131, 85, 69]);
        expect(parts.reduce((sum, part) => sum + part.share, 0)).toBe(1000);
    });

    it('runs clockwise from twelve, each slice starting where the last ended', () => {
        const { parts } = pieChartLayout(JOBS);
        expect(parts[0]!.start).toBe(0);
        expect(parts[0]!.end).toBeCloseTo((42 / 130) * TURN, 10);
        for (const [index, part] of parts.slice(1).entries()) {
            expect(part.start).toBe(parts[index]!.end);
        }
        expect(parts.at(-1)!.end).toBe(TURN);
    });

    it('leaves out a value at 0 or under, or not a number', () => {
        const slices = [
            { id: 'a', value: 3 },
            { id: 'b', value: 0 },
            { id: 'c', value: -2 },
            { id: 'd', value: Number.NaN },
            { id: 'e', value: 1 },
        ];
        const { parts, left, total } = pieChartLayout(slices);
        expect(parts.map((part) => part.slice?.id)).toEqual(['a', 'e']);
        expect(left.map((slice) => slice.id)).toEqual(['b', 'c', 'd']);
        expect(total).toBe(4);
    });

    it('draws no slice with nothing above 0, and one whole circle for a single part', () => {
        expect(pieChartLayout([{ value: 0 }]).parts).toEqual([]);
        const one = pieChartLayout([{ value: 7 }]).parts;
        expect(one).toHaveLength(1);
        expect(one[0]!.share).toBe(1000);
        expect([one[0]!.start, one[0]!.end]).toEqual([0, TURN]);
    });

    it('takes its own number of marks', () => {
        const { parts } = pieChartLayout(JOBS, 3);
        expect(parts.map((part) => part.slice?.id ?? 'other')).toEqual(['tune', 'brakes', 'other']);
        expect(parts[2]!.holds).toHaveLength(5);
    });
});

describe('pieSlicePath', () => {
    const shape = { cx: 100, cy: 100, radius: 92, inner: 0, start: 0, end: Math.PI / 2 };

    it('draws a pie slice from the centre, clockwise from twelve', () => {
        expect(pieSlicePath(shape)).toBe('M100 8A92 92 0 0 1 192 100L100 100Z');
    });

    it('draws a donut slice between its two arcs', () => {
        expect(pieSlicePath({ ...shape, inner: 57 })).toBe(
            'M100 8A92 92 0 0 1 192 100L157 100A57 57 0 0 0 100 43Z',
        );
    });

    it('moves the outline out for the focus ring, past the gap', () => {
        const ring = pieSlicePath(shape, PIE_CHART_RING_OFFSET)!;
        // The outer arc runs at the radius plus the offset; the apex sits behind the centre.
        const r = PIE_CHART_RADIUS + PIE_CHART_RING_OFFSET;
        expect(ring).toBe(`M98 6.02A${r} ${r} 0 0 1 193.98 102L98 102Z`);
    });

    it('moves the outline in for the ring inside Other, and gives none to a slice too thin', () => {
        const inset = pieSlicePath({ ...shape, inner: 57 }, -2.25)!;
        expect(inset).toContain('A89.75 89.75 0 0 1');
        expect(inset).toContain('A59.25 59.25 0 0 0');
        expect(pieSlicePath({ ...shape, end: 0.01 }, -2.25)).toBeNull();
        expect(pieSlicePath({ ...shape, inner: 57, end: 0.01 }, -2.25)).toBeNull();
    });

    it('draws a whole circle, and a whole ring with its hole', () => {
        const whole = { ...shape, end: TURN };
        expect(pieSlicePath(whole)).toBe('M100 8A92 92 0 1 1 100 192A92 92 0 1 1 100 8Z');
        expect(pieSlicePath({ ...whole, inner: 57 })).toBe(
            'M100 8A92 92 0 1 1 100 192A92 92 0 1 1 100 8Z' +
                'M100 43A57 57 0 1 0 100 157A57 57 0 1 0 100 43Z',
        );
    });

    it('takes the large arc past half a turn', () => {
        expect(pieSlicePath({ ...shape, end: Math.PI * 1.5 })).toContain('A92 92 0 1 1');
    });
});

describe('pieSliceLift, pieReadoutAnchor and pieHoleRadius', () => {
    it('lifts a slice 4px out along its middle, and never the whole circle', () => {
        expect(pieSliceLift(0, Math.PI / 2)).toEqual({ dx: 2.83, dy: -2.83 });
        expect(pieSliceLift(Math.PI / 2, Math.PI * 1.5)).toEqual({ dx: 0, dy: PIE_CHART_LIFT });
        expect(pieSliceLift(0, TURN)).toEqual({ dx: 0, dy: 0 });
    });

    it('anchors the readout past the edge, on the side the slice is on', () => {
        expect(pieReadoutAnchor(0, Math.PI)).toEqual({ x: 1.02, y: 0.5, side: 'end' });
        expect(pieReadoutAnchor(Math.PI, TURN)).toEqual({ x: -0.02, y: 0.5, side: 'start' });
    });

    it('sizes the hole', () => {
        expect(pieHoleRadius(true)).toBe(57);
        expect(pieHoleRadius(false)).toBe(0);
        expect(pieHoleRadius(undefined)).toBe(0);
        expect(pieHoleRadius(0.5)).toBe(46);
        expect(pieHoleRadius(0.99)).toBe(78);
        expect(pieHoleRadius(0.05)).toBe(18);
        expect(pieHoleRadius(Number.NaN)).toBe(0);
    });
});
