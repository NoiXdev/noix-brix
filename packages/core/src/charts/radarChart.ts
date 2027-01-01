import { CHART_SERIES_COLOURS } from './chartMarks';
import { seriesShape, type SeriesShape } from './seriesShapes';

/**
 * A radar's layout, framework-free and deterministic, so a server and a client draw the same marks
 * (stage 25, Y). The axes run clockwise from twelve in the caller's order; a right-to-left chart
 * mirrors the drawing, never these figures. Every series is drawn on one shared scale from 0 to the
 * largest `max` (Y-4 A), so a value reads as far out on every axis.
 */

/** The drawing's width, in its own units: the `viewBox` is `0 0 300 244`. */
export const RADAR_CHART_WIDTH = 300;
/** The drawing's height, in its own units. */
export const RADAR_CHART_HEIGHT = 244;
/** The outer ring's radius, round the drawing's middle. */
export const RADAR_CHART_RADIUS = 100;
/** How many rings are drawn: the outer one is the scale's top, the others at equal steps in. */
export const RADAR_CHART_RINGS = 5;
/** The most series drawn (Y-2 A): one per series colour. */
export const RADAR_CHART_MAX_SERIES = CHART_SERIES_COLOURS;
/** The radius the axis names are placed on, past the outer ring. */
export const RADAR_CHART_LABEL_RADIUS = 118;

const CX = RADAR_CHART_WIDTH / 2;
const CY = RADAR_CHART_HEIGHT / 2;

/** One axis of a radar. */
export interface RadarChartAxisInput {
    id: string;
    label: string;
    /** The axis's own top, which the readout reads a value against; the scale's top when not given. */
    max?: number;
}

/** One series of a radar. */
export interface RadarChartSeriesInput {
    id: string;
    label: string;
    /** One value per axis, in the axes' order. */
    values: readonly number[];
}

/** A point of the drawing. */
export interface RadarChartPoint {
    x: number;
    y: number;
}

/** Where an axis's name is placed: shares of the drawing's width and height, and its alignment. */
export interface RadarChartLabelPlace {
    /** From the inline start, as a share of the width (mirrored right to left by the caller's CSS). */
    x: number;
    /** From the top, as a share of the height. */
    y: number;
    /** Which way the name runs from its point: from it (`end`), to it (`start`) or round it. */
    side: 'start' | 'middle' | 'end';
    /** Whether the name sits above its point, beside it or under it. */
    place: 'above' | 'centre' | 'below';
}

/**
 * Where the readout goes while an axis is held: the corner diagonally across from the axis's name,
 * logical in both axes, so it mirrors right to left with the names. A name in the drawing's upper
 * half puts the readout at the bottom and one in the lower half at the top, which keeps it clear of
 * a name above or under the middle at any width; a name that runs to the inline end puts it at the
 * start, and any other at the end, which keeps it clear of a name beside the drawing.
 */
export interface RadarChartReadoutPlace {
    block: 'top' | 'bottom';
    inline: 'start' | 'end';
}

/** One axis as laid out. */
export interface RadarChartAxisLayout<A> {
    axis: A;
    /** The axis's top, which a value is read against: its own `max`, else the scale's top. */
    max: number;
    /** Its angle, in radians clockwise from twelve. */
    angle: number;
    /** The spoke from the middle to the outer ring. */
    spoke: string;
    /** The wedge round the spoke, half way to each neighbour: the axis's place for a pointer. */
    wedge: string;
    /** Where its name goes. */
    label: RadarChartLabelPlace;
}

/** One series as laid out. */
export interface RadarChartSeriesLayout<S> {
    series: S;
    /** Its place among the series, which picks its colour and its shape. */
    slot: number;
    shape: SeriesShape;
    /** Its point on every axis, in the axes' order. */
    points: RadarChartPoint[];
    /** The closed line through its points. */
    path: string;
}

/** A radar's layout. */
export interface RadarChartLayout<A, S> {
    /** The scale's top: the largest `max`, or the largest value where an axis names none. */
    top: number;
    /** The rings, inside out, the last one the scale's top. */
    rings: string[];
    axes: RadarChartAxisLayout<A>[];
    /** The series drawn: at most five, in the caller's order. */
    series: RadarChartSeriesLayout<S>[];
}

/** A figure to two decimals, so a path reads the same wherever it is drawn. */
const n = (value: number): number => Math.round(value * 100) / 100;

const at = (angle: number, radius: number): RadarChartPoint => ({
    x: n(CX + radius * Math.sin(angle)),
    y: n(CY - radius * Math.cos(angle)),
});

const angleOf = (index: number, count: number): number => (index / count) * Math.PI * 2;

const closed = (points: readonly RadarChartPoint[]): string =>
    `M${points.map((point) => `${point.x} ${point.y}`).join('L')}Z`;

const counted = (value: number | undefined): number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

/**
 * The scale's top: the largest `max` an axis names and the largest value of any series, so no
 * point is drawn past the outer ring. A scale with nothing above 0 reads as 1.
 */
export function radarScaleTop(
    axes: readonly RadarChartAxisInput[],
    series: readonly RadarChartSeriesInput[],
): number {
    let top = 0;
    for (const axis of axes) top = Math.max(top, counted(axis.max));
    for (const line of series) {
        for (let index = 0; index < axes.length; index += 1) {
            top = Math.max(top, counted(line.values[index]));
        }
    }
    return top > 0 ? top : 1;
}

/**
 * A series' points on `count` axes at a scale's `top`: each value as far out as its share of the
 * top. A value under 0, one that is not a finite number, and one the series does not give, are
 * drawn at the middle; one over the top at the outer ring.
 */
export function radarPoints(
    values: readonly number[],
    count: number,
    top: number,
): RadarChartPoint[] {
    const scale = Number.isFinite(top) && top > 0 ? top : 1;
    return Array.from({ length: Math.max(0, count) }, (_, index) => {
        const share = Math.min(1, counted(values[index]) / scale);
        return at(angleOf(index, count), RADAR_CHART_RADIUS * share);
    });
}

function labelPlace(angle: number): RadarChartLabelPlace {
    const { x, y } = at(angle, RADAR_CHART_LABEL_RADIUS);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    return {
        x: n(x / RADAR_CHART_WIDTH),
        y: n(y / RADAR_CHART_HEIGHT),
        side: sin > 0.1 ? 'end' : sin < -0.1 ? 'start' : 'middle',
        place: cos > 0.6 ? 'above' : cos < -0.6 ? 'below' : 'centre',
    };
}

/**
 * The readout's corner while the axis whose name is at `label` is held, by the keys or the pointer
 * (`RadarChartReadoutPlace`). It keeps clear of that name's box, the 2px gap and the 2px focus ring
 * round it, for every axis of three to twelve and a readout five rows tall: one 170px wide (the
 * panel's least) in a drawing at least 220px wide, and one grown to 260px in the full 300px.
 */
export function radarReadoutPlace(label: RadarChartLabelPlace): RadarChartReadoutPlace {
    return {
        block: label.y < 0.5 ? 'bottom' : 'top',
        inline: label.side === 'end' ? 'start' : 'end',
    };
}

/**
 * The radar's rings, spokes, axis names and lines: `axes` clockwise from twelve, and the first five
 * of `series` (Y-2 A), each with its slot's shape, on the shared scale of `radarScaleTop`. Fewer
 * than three axes draw no radar: the caller says it is empty.
 */
export function radarChartLayout<A extends RadarChartAxisInput, S extends RadarChartSeriesInput>(
    axes: readonly A[],
    series: readonly S[],
): RadarChartLayout<A, S> {
    const drawn = series.slice(0, RADAR_CHART_MAX_SERIES);
    const top = radarScaleTop(axes, drawn);
    const count = axes.length;
    if (count < 3) return { top, rings: [], axes: [], series: [] };
    const rings = Array.from({ length: RADAR_CHART_RINGS }, (_, ring) =>
        closed(
            axes.map((_, index) =>
                at(angleOf(index, count), (RADAR_CHART_RADIUS * (ring + 1)) / RADAR_CHART_RINGS),
            ),
        ),
    );
    const half = Math.PI / count;
    return {
        top,
        rings,
        axes: axes.map((axis, index) => {
            const angle = angleOf(index, count);
            const end = at(angle, RADAR_CHART_RADIUS);
            return {
                axis,
                max: counted(axis.max) > 0 ? axis.max! : top,
                angle,
                spoke: `M${CX} ${CY}L${end.x} ${end.y}`,
                wedge: closed([
                    { x: CX, y: CY },
                    at(angle - half, RADAR_CHART_RADIUS),
                    end,
                    at(angle + half, RADAR_CHART_RADIUS),
                ]),
                label: labelPlace(angle),
            };
        }),
        series: drawn.map((line, slot) => {
            const points = radarPoints(line.values, count, top);
            return { series: line, slot, shape: seriesShape(slot), points, path: closed(points) };
        }),
    };
}
