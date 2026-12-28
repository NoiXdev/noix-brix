/**
 * The stacked bar chart's readout geometry, private to the family and identical in both packages:
 * which column and segment a point falls on, and where the panel goes. Pure, so a suite can hand it
 * a plain object in place of a chart.
 */

/** What a point reads: the column, and for a segment readout the shown series under it. */
export interface BarHit {
    index: number;
    /** The series of the segment under the point, or `null` for the whole column. */
    dataset: number | null;
}

/** The parts of a chart the geometry asks: a structural slice of chart.js's own `Chart`. */
export interface BarChartLike {
    chartArea: { left: number; right: number; top: number; bottom: number };
    width: number;
    scales: {
        x?: {
            getValueForPixel(pixel: number): number | undefined;
            getPixelForValue(value: number): number;
        };
    };
    data: { labels?: unknown[]; datasets: unknown[] };
    isDatasetVisible(index: number): boolean;
    /** A segment is a bar element, which chart.js asks `inRange` of. */
    getDatasetMeta(index: number): { data: unknown[] };
}

type Segment = { inRange?(x: number, y: number, useFinalPosition?: boolean): boolean };

/** The panel's distance from the column's centre: half the 26px column, plus 9. */
const OFF_COLUMN = 22;
/** The panel's distance below the plot's top. */
const BELOW_TOP = 8;
/** The least width `READOUT` gives the panel, in pixels: the room it needs beside a column. */
const READOUT_ROOM = 170;
/** How far inside the plot's edge a held panel sits, as the approved phone drawing keeps it. */
const EDGE_INSET = 4;

/**
 * The column (and, for `segment`, the shown segment) under a point in canvas pixels, or `null`
 * outside the chart area, so the canvas legend and the axes read nothing. A point on a column
 * that is on no shown segment reads nothing for `segment`.
 */
export function barAt(
    chart: BarChartLike,
    x: number,
    y: number,
    mode: 'column' | 'segment',
): BarHit | null {
    const { left, right, top, bottom } = chart.chartArea;
    if (x < left || x > right || y < top || y > bottom) return null;
    const count = chart.data.labels?.length ?? 0;
    const value = chart.scales.x?.getValueForPixel(x);
    if (count === 0 || value === undefined || !Number.isFinite(value)) return null;
    const index = Math.max(0, Math.min(count - 1, Math.round(value)));
    if (mode === 'column') return { index, dataset: null };
    for (let dataset = 0; dataset < chart.data.datasets.length; dataset += 1) {
        if (!chart.isDatasetVisible(dataset)) continue;
        const segment = chart.getDatasetMeta(dataset).data[index] as Segment | undefined;
        if (segment?.inRange?.(x, y, true)) return { index, dataset };
    }
    return null;
}

/**
 * Where the panel sits: beside the column on the side with more room, 22px off its centre, 8px
 * below the plot's top. Where neither side holds the panel's 170px, as on a phone, it is held
 * inside the plot instead, 4px in from that side's edge, so a clipping card never cuts it
 * (CC-13 A). The side not taken is `undefined`, so a style drops it.
 */
export function readoutPlace(
    chart: BarChartLike,
    hit: BarHit,
): Record<'left' | 'right' | 'top', string | undefined> {
    const centre = chart.scales.x?.getPixelForValue(hit.index) ?? 0;
    const top = `${chart.chartArea.top + BELOW_TOP}px`;
    if (centre > chart.width / 2) {
        if (centre - OFF_COLUMN < READOUT_ROOM)
            return { left: `${EDGE_INSET}px`, right: undefined, top };
        return { left: undefined, right: `${chart.width - centre + OFF_COLUMN}px`, top };
    }
    if (chart.width - centre - OFF_COLUMN < READOUT_ROOM) {
        return { left: undefined, right: `${EDGE_INSET}px`, top };
    }
    return { left: `${centre + OFF_COLUMN}px`, right: undefined, top };
}
