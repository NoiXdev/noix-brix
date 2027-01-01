import { describe, expect, it } from 'vitest';
import {
    RADAR_CHART_HEIGHT,
    RADAR_CHART_RADIUS,
    RADAR_CHART_RINGS,
    RADAR_CHART_WIDTH,
    radarChartLayout,
    radarPoints,
    radarReadoutPlace,
    radarScaleTop,
} from './radarChart';
import { SERIES_SHAPES, seriesShape, seriesShapePath } from './seriesShapes';

const AXES = [
    { id: 'brakes', label: 'Brakes', max: 5 },
    { id: 'gears', label: 'Gears', max: 5 },
    { id: 'wheels', label: 'Wheels', max: 5 },
    { id: 'frame', label: 'Frame', max: 5 },
    { id: 'lights', label: 'Lights', max: 5 },
    { id: 'tyres', label: 'Tyres', max: 5 },
];
const BEFORE = { id: 'before', label: 'Before', values: [2, 3, 4, 5, 1, 2] };
const AFTER = { id: 'after', label: 'After', values: [5, 4, 5, 5, 4, 5] };

const CX = RADAR_CHART_WIDTH / 2;
const CY = RADAR_CHART_HEIGHT / 2;

describe('radarScaleTop', () => {
    it('is the largest max an axis names', () => {
        expect(radarScaleTop(AXES, [BEFORE])).toBe(5);
    });

    it('takes a value past every max in, so no point runs past the outer ring', () => {
        expect(radarScaleTop(AXES, [{ ...BEFORE, values: [7, 1, 1, 1, 1, 1] }])).toBe(7);
    });

    it('is the largest value where no axis names a max, and 1 with nothing above 0', () => {
        const bare = AXES.map(({ id, label }) => ({ id, label }));
        expect(radarScaleTop(bare, [BEFORE, AFTER])).toBe(5);
        expect(radarScaleTop(bare, [{ ...BEFORE, values: [0, -2, Number.NaN] }])).toBe(1);
    });
});

describe('radarPoints', () => {
    it('puts the first axis at twelve and runs clockwise', () => {
        const [first, second] = radarPoints([5, 5, 5, 5], 4, 5);
        expect(first).toEqual({ x: CX, y: CY - RADAR_CHART_RADIUS });
        expect(second).toEqual({ x: CX + RADAR_CHART_RADIUS, y: CY });
    });

    it('draws a value as far out as its share of the top', () => {
        expect(radarPoints([2.5], 4, 5)[0]).toEqual({ x: CX, y: CY - RADAR_CHART_RADIUS / 2 });
    });

    it('draws a value under 0, not a number or missing at the middle, and one past the top at the ring', () => {
        const points = radarPoints([-1, Number.NaN, 9], 4, 5);
        expect(points[0]).toEqual({ x: CX, y: CY });
        expect(points[1]).toEqual({ x: CX, y: CY });
        expect(points[2]).toEqual({ x: CX, y: CY + RADAR_CHART_RADIUS });
        expect(points[3]).toEqual({ x: CX, y: CY });
    });
});

describe('radarChartLayout', () => {
    it('lays out the rings, the spokes and the lines on one scale', () => {
        const layout = radarChartLayout(AXES, [BEFORE, AFTER]);
        expect(layout.top).toBe(5);
        expect(layout.rings).toHaveLength(RADAR_CHART_RINGS);
        expect(layout.axes.map((axis) => axis.axis.id)).toEqual(AXES.map((axis) => axis.id));
        expect(layout.axes[0]!.spoke).toBe(`M${CX} ${CY}L${CX} ${CY - RADAR_CHART_RADIUS}`);
        expect(layout.series.map((line) => line.shape)).toEqual(['circle', 'square']);
        expect(layout.series[0]!.path.startsWith('M')).toBe(true);
        expect(layout.series[0]!.path.endsWith('Z')).toBe(true);
    });

    it("reads a value against the axis's own max, or the scale's top", () => {
        const axes = [
            { id: 'a', label: 'A', max: 3 },
            { id: 'b', label: 'B' },
            { id: 'c', label: 'C', max: 10 },
        ];
        const layout = radarChartLayout(axes, [{ id: 's', label: 'S', values: [1, 2, 3] }]);
        expect(layout.axes.map((axis) => axis.max)).toEqual([3, 10, 10]);
    });

    it('places the names round the rings, beside the drawing on its two sides', () => {
        const layout = radarChartLayout(AXES, [BEFORE]);
        expect(layout.axes.map((axis) => axis.label.side)).toEqual([
            'middle',
            'end',
            'end',
            'middle',
            'start',
            'start',
        ]);
        expect(layout.axes[0]!.label.place).toBe('above');
        expect(layout.axes[3]!.label.place).toBe('below');
        expect(layout.axes[1]!.label.place).toBe('centre');
    });

    it('draws at most five series, and none with fewer than three axes', () => {
        const many = Array.from({ length: 7 }, (_, index) => ({ ...BEFORE, id: `s${index}` }));
        expect(radarChartLayout(AXES, many).series).toHaveLength(5);
        const two = radarChartLayout(AXES.slice(0, 2), [BEFORE]);
        expect(two.axes).toEqual([]);
        expect(two.series).toEqual([]);
        expect(two.rings).toEqual([]);
    });

    it("leaves the sixth series out of the scale's top", () => {
        const many = [
            ...Array.from({ length: 5 }, (_, index) => ({ ...BEFORE, id: `s${index}` })),
            { ...BEFORE, id: 'loud', values: [50, 50, 50, 50, 50, 50] },
        ];
        expect(
            radarChartLayout(
                AXES.map(({ id, label }) => ({ id, label })),
                many,
            ).top,
        ).toBe(5);
    });
});

describe('seriesShape', () => {
    it('gives the five shapes in turn, and round again from the sixth series', () => {
        expect(SERIES_SHAPES).toEqual(['circle', 'square', 'triangle', 'diamond', 'cross']);
        expect([0, 1, 2, 3, 4, 5, -1].map(seriesShape)).toEqual([
            'circle',
            'square',
            'triangle',
            'diamond',
            'cross',
            'circle',
            'circle',
        ]);
    });
});

describe('radarReadoutPlace', () => {
    // Boxes in logical pixels from the inline start and the top of a drawing `width` wide. The
    // names and the readout both take logical insets, so the same boxes hold right to left.
    interface Box {
        start: number;
        top: number;
        end: number;
        bottom: number;
    }
    const NAME_HEIGHT = 11; // text-[11px] leading-none
    const RING = 4; // a 2px gap and a 2px ring round the name's box
    const READOUT_HEIGHT = 136; // the panel with its heading and five rows

    function nameBox(
        label: ReturnType<typeof radarChartLayout>['axes'][number]['label'],
        width: number,
        nameWidth: number,
    ): Box {
        const height = (width * RADAR_CHART_HEIGHT) / RADAR_CHART_WIDTH;
        const x = label.x * width;
        const y = label.y * height;
        const start =
            label.side === 'end' ? x : label.side === 'start' ? x - nameWidth : x - nameWidth / 2;
        const top =
            label.place === 'above'
                ? y - NAME_HEIGHT
                : label.place === 'centre'
                  ? y - NAME_HEIGHT / 2
                  : y;
        return {
            start: start - RING,
            top: top - RING,
            end: start + nameWidth + RING,
            bottom: top + NAME_HEIGHT + RING,
        };
    }

    function readoutBox(
        place: ReturnType<typeof radarReadoutPlace>,
        width: number,
        readoutWidth: number,
    ): Box {
        const height = (width * RADAR_CHART_HEIGHT) / RADAR_CHART_WIDTH;
        const start = place.inline === 'start' ? 0 : width - readoutWidth;
        const top = place.block === 'top' ? 0 : height - READOUT_HEIGHT;
        return { start, top, end: start + readoutWidth, bottom: top + READOUT_HEIGHT };
    }

    const overlaps = (a: Box, b: Box): boolean =>
        a.start < b.end && b.start < a.end && a.top < b.bottom && b.top < a.bottom;

    function clashes(width: number, readoutWidth: number): string[] {
        const found: string[] = [];
        for (let count = 3; count <= 12; count += 1) {
            const axes = Array.from({ length: count }, (_, index) => ({
                id: `a${index}`,
                label: 'Brakes',
            }));
            const layout = radarChartLayout(axes, [BEFORE]);
            for (const [index, axis] of layout.axes.entries()) {
                for (const nameWidth of [30, 90]) {
                    const name = nameBox(axis.label, width, nameWidth);
                    const readout = readoutBox(radarReadoutPlace(axis.label), width, readoutWidth);
                    if (overlaps(name, readout)) found.push(`${count} axes, axis ${index}`);
                }
            }
        }
        return found;
    }

    it('puts the readout across from a name above the middle, at the bottom', () => {
        const top = radarChartLayout(AXES, [BEFORE]).axes[0]!.label;
        expect(top.side).toBe('middle');
        expect(radarReadoutPlace(top)).toEqual({ block: 'bottom', inline: 'end' });
    });

    it('puts it at the top for a name under the middle, and across from a name beside it', () => {
        const [, upperEnd, lowerEnd, bottom, lowerStart, upperStart] = radarChartLayout(AXES, [
            BEFORE,
        ]).axes.map((axis) => radarReadoutPlace(axis.label));
        expect(upperEnd).toEqual({ block: 'bottom', inline: 'start' });
        expect(lowerEnd).toEqual({ block: 'top', inline: 'start' });
        expect(bottom).toEqual({ block: 'top', inline: 'end' });
        expect(lowerStart).toEqual({ block: 'top', inline: 'end' });
        expect(upperStart).toEqual({ block: 'bottom', inline: 'end' });
    });

    it('keeps a 170px readout clear of every held name and its ring, down to a 220px drawing', () => {
        for (const width of [300, 260, 240, 220])
            expect(clashes(width, 170), `${width}`).toEqual([]);
    });

    it('keeps a readout grown to 260px clear in the full 300px drawing', () => {
        expect(clashes(300, 260)).toEqual([]);
    });

    it('would cover the top name in the corner the readout took before', () => {
        // The old place: always the top, at the inline end unless the name runs to the end.
        const top = radarChartLayout(AXES, [BEFORE]).axes[0]!.label;
        const name = nameBox(top, 300, 40);
        const before = readoutBox({ block: 'top', inline: 'end' }, 300, 170);
        expect(overlaps(name, before)).toBe(true);
    });
});

describe('seriesShapePath', () => {
    it('fills four shapes and strokes the cross', () => {
        for (const shape of SERIES_SHAPES) {
            const path = seriesShapePath(shape, 6, 6, 4);
            expect(path.d.startsWith('M'), shape).toBe(true);
            expect(path.stroked, shape).toBe(shape === 'cross');
        }
    });

    it('draws a square 1.7 times its size a side round its centre', () => {
        expect(seriesShapePath('square', 10, 10, 4).d).toBe('M6.6 6.6H13.4V13.4H6.6Z');
    });

    it('draws a circle as two arcs of its radius', () => {
        expect(seriesShapePath('circle', 6, 6, 3).d).toBe('M3 6A3 3 0 1 0 9 6A3 3 0 1 0 3 6Z');
    });
});
