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

    /**
     * Every point a path reaches, its arcs included: an endpoint of each command, and for an arc
     * the centre it is drawn round (SVG's endpoint parametrisation, equal radii), which has to be
     * the slice's own centre, or a large arc between two near points bulges out on the far side.
     */
    function reach(path: string, cx: number, cy: number): { far: number; arcsOffCentre: number } {
        let far = 0;
        let arcsOffCentre = 0;
        let x = 0;
        let y = 0;
        for (const [, command, args] of path.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
            if (command === 'Z') continue;
            const values = (args ?? '')
                .trim()
                .split(/[\s,]+/)
                .map(Number);
            const nx = values.at(-2) ?? 0;
            const ny = values.at(-1) ?? 0;
            if (command === 'A') {
                const [r = 0, , , large, sweep] = values;
                const mx = (x + nx) / 2;
                const my = (y + ny) / 2;
                const half = Math.hypot(nx - x, ny - y) / 2;
                const rise = Math.sqrt(Math.max(r * r - half * half, 0));
                const side = large === sweep ? -1 : 1;
                const ux = (ny - y) / (half * 2);
                const uy = -(nx - x) / (half * 2);
                const ox = mx - side * rise * ux;
                const oy = my - side * rise * uy;
                if (Math.hypot(ox - cx, oy - cy) > 0.1) arcsOffCentre += 1;
            }
            x = nx;
            y = ny;
            far = Math.max(far, Math.hypot(x - cx, y - cy));
        }
        return { far, arcsOffCentre };
    }

    for (const share of [0.001, 0.01, 0.5, 0.99, 0.999]) {
        for (const inner of [0, 57]) {
            it(`keeps a ${share * 100}% ${inner ? 'donut' : 'pie'} ring within the radius plus the offset`, () => {
                const slice = { ...shape, inner, start: 1, end: 1 + TURN * share };
                const ring = pieSlicePath(slice, PIE_CHART_RING_OFFSET)!;
                expect(ring).not.toBeNull();
                const { far, arcsOffCentre } = reach(ring, 100, 100);
                expect(far).toBeLessThanOrEqual(PIE_CHART_RADIUS + PIE_CHART_RING_OFFSET + 0.01);
                expect(arcsOffCentre).toBe(0);
            });
        }
    }

    /** A path's subpaths as polygons, each arc sampled round its own centre. */
    function polygons(path: string): Array<Array<[number, number]>> {
        const subs: Array<Array<[number, number]>> = [];
        let current: Array<[number, number]> = [];
        let x = 0;
        let y = 0;
        for (const [, command, args] of path.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
            if (command === 'Z') continue;
            const values = (args ?? '')
                .trim()
                .split(/[\s,]+/)
                .map(Number);
            const nx = values.at(-2) ?? 0;
            const ny = values.at(-1) ?? 0;
            if (command === 'M') {
                current = [[nx, ny]];
                subs.push(current);
            } else if (command === 'L') {
                current.push([nx, ny]);
            } else {
                const [r = 0, , , large, sweep] = values;
                const half = Math.hypot(nx - x, ny - y) / 2;
                const rise = Math.sqrt(Math.max(r * r - half * half, 0));
                const side = large === sweep ? -1 : 1;
                const ox = (x + nx) / 2 - (side * rise * (ny - y)) / (half * 2);
                const oy = (y + ny) / 2 + (side * rise * (nx - x)) / (half * 2);
                const from = Math.atan2(y - oy, x - ox);
                let turn = Math.atan2(ny - oy, nx - ox) - from;
                if (sweep) while (turn < 0) turn += TURN;
                else while (turn > 0) turn -= TURN;
                if (large && Math.abs(turn) < Math.PI) turn += sweep ? TURN : -TURN;
                for (let step = 1; step <= 120; step += 1) {
                    const at = from + (turn * step) / 120;
                    current.push([ox + r * Math.cos(at), oy + r * Math.sin(at)]);
                }
            }
            x = nx;
            y = ny;
        }
        return subs;
    }

    /** Whether a point lies strictly inside a set of polygons, by the even-odd rule. */
    function within([px, py]: [number, number], subs: Array<Array<[number, number]>>): boolean {
        let inside = false;
        for (const sub of subs) {
            for (let i = 0, j = sub.length - 1; i < sub.length; j = i, i += 1) {
                const [xi, yi] = sub[i]!;
                const [xj, yj] = sub[j]!;
                if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
                    inside = !inside;
                }
            }
        }
        return inside;
    }

    /** How many pairs of a polygon set's edges cross each other, where they are not neighbours. */
    function crossings(subs: Array<Array<[number, number]>>): number {
        const edges = subs.flatMap((sub) =>
            sub.map((point, i) => [point, sub[(i + 1) % sub.length]!] as const),
        );
        const turn = (a: number[], b: number[], c: number[]) =>
            (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
        const apart = (p: number, q: number) => (p > 1e-6 && q < -1e-6) || (p < -1e-6 && q > 1e-6);
        let count = 0;
        for (let i = 0; i < edges.length; i += 1) {
            for (let j = i + 2; j < edges.length; j += 1) {
                if (i === 0 && j === edges.length - 1) continue;
                const [a, b] = edges[i]!;
                const [c, d] = edges[j]!;
                if (apart(turn(c, d, a), turn(c, d, b)) && apart(turn(a, b, c), turn(a, b, d))) {
                    count += 1;
                }
            }
        }
        return count;
    }

    for (const share of [0.85, 0.9, 0.95, 0.99, 0.9927, 0.993, 0.9932]) {
        for (const inner of [0, 57]) {
            it(`keeps a ${share * 100}% ${inner ? 'donut' : 'pie'} ring outside its slice, uncrossed`, () => {
                const slice = { ...shape, inner, start: 1, end: 1 + TURN * share };
                const outline = polygons(pieSlicePath(slice)!);
                const ring = polygons(pieSlicePath(slice, PIE_CHART_RING_OFFSET)!);
                const points = ring.flat();
                expect(points.filter((point) => within(point, outline))).toEqual([]);
                expect(crossings(ring)).toBe(0);
                // Rounded to two decimals, a chord of a tenth of a pixel moves a large arc's
                // centre and swells the arc by pixels; a few hundredths are the rounding's own.
                const far = Math.max(...points.map(([x, y]) => Math.hypot(x - 100, y - 100)));
                expect(far).toBeLessThan(94.1);
            });
        }
    }

    it('bevels a thin pie slice on the circle of twice the offset', () => {
        const ring = pieSlicePath({ ...shape, end: TURN * 0.01 }, PIE_CHART_RING_OFFSET)!;
        const corners = [...ring.matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) =>
            Math.hypot(Number(x) - 100, Number(y) - 100),
        );
        expect(corners).toHaveLength(2);
        for (const distance of corners) expect(distance).toBeCloseTo(PIE_CHART_RING_OFFSET * 2, 1);
    });

    it('draws a ring whose offset closes the gap as the whole circle', () => {
        const ring = pieSlicePath({ ...shape, end: TURN * 0.999 }, PIE_CHART_RING_OFFSET)!;
        expect(ring).toBe('M100 6A94 94 0 1 1 100 194A94 94 0 1 1 100 6Z');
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
