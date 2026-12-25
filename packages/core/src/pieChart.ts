import { foldOther } from './chartMarks';
import { segmentShares } from './segmentShares';

/**
 * A pie's and a donut's layout, framework-free and deterministic, so a server and a client draw
 * the same marks (stage 25, P). Angles are radians clockwise from twelve; a right-to-left chart
 * mirrors the drawing, never these figures.
 */

/** The side of a pie's square drawing, in its own units: the `viewBox` is `0 0 200 200`. */
export const PIE_CHART_SIZE = 200;
/** The radius of a slice: room is left round it for the 4px lift and the focus ring. */
export const PIE_CHART_RADIUS = 92;
/** The hole's share of the radius when `hole` is `true`. */
export const PIE_CHART_HOLE = 0.62;
/** How far a focused slice moves out along its middle. */
export const PIE_CHART_LIFT = 4;
/** The focus ring's middle, past a slice's edge: the 1px gap and half of the 2px ring. */
export const PIE_CHART_RING_OFFSET = 2;
/** How far inside the "Other" slice its 1.5px ring is drawn. */
export const PIE_CHART_OTHER_INSET = 2.25;

/** One slice of a pie as laid out: a part of the caller's, or the "Other" that holds the rest. */
export interface PieChartPart<T> {
    /** The caller's part, or `null` for "Other". */
    slice: T | null;
    /** The parts "Other" holds, in the caller's order; empty for a part of the caller's. */
    holds: T[];
    /** The slice's value: the part's, or the sum of what "Other" holds. */
    value: number;
    /** Its share of the total, in tenths of a percent; the shares add up to 1 000. */
    share: number;
    /** Where it starts and ends, in radians clockwise from twelve. */
    start: number;
    end: number;
}

/** A pie's layout. */
export interface PieChartLayout<T> {
    /** The slices, in the caller's order, "Other" last. */
    parts: PieChartPart<T>[];
    /** The sum of every part drawn. */
    total: number;
    /** The parts left out, whose value is 0 or under or not a finite number. */
    left: T[];
}

const counted = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

/**
 * The slices of a pie: the caller's parts above 0 in their own order, the largest five (by
 * default) in their own colour and the rest folded into one "Other", always last (`foldOther`),
 * with their shares by `segmentShares`, so the printed shares add up to 100 %. A part whose value
 * is 0 or under, or not a finite number, is left out and listed in `left`. With nothing above 0
 * there are no slices.
 */
export function pieChartLayout<T extends { value: number }>(
    slices: readonly T[],
    maxCategories = 6,
): PieChartLayout<T> {
    const left = slices.filter((slice) => counted(slice.value) === 0);
    const drawn = slices.filter((slice) => counted(slice.value) > 0);
    const { kept, folded } = foldOther(drawn, maxCategories, (slice) => slice.value);
    const values = [
        ...kept.map((slice) => slice.value),
        ...(folded.length > 0 ? [folded.reduce((sum, slice) => sum + slice.value, 0)] : []),
    ];
    const total = values.reduce((sum, value) => sum + value, 0);
    const shares = segmentShares(values);
    let at = 0;
    const parts = values.map((value, index): PieChartPart<T> => {
        const start = at;
        at += total > 0 ? (value / total) * Math.PI * 2 : 0;
        const other = index >= kept.length;
        return {
            slice: other ? null : kept[index]!,
            holds: other ? folded : [],
            value,
            share: shares[index]!,
            start,
            end: index === values.length - 1 ? Math.PI * 2 : at,
        };
    });
    return { parts, total, left };
}

/** A figure to two decimals, so a path reads the same wherever it is drawn. */
const n = (value: number): string => String(Math.round(value * 100) / 100);

const point = (cx: number, cy: number, radius: number, angle: number): string =>
    `${n(cx + radius * Math.sin(angle))} ${n(cy - radius * Math.cos(angle))}`;

/** A whole circle of `radius`, clockwise or not, as one closed subpath. */
/** The chord, in pixels, under which a near-whole arc's gap is drawn closed. */
const CLOSED_CHORD = 0.5;

/** Whether an arc of `sweep` radians on `radius` leaves a gap too small to draw apart. */
function closes(radius: number, sweep: number): boolean {
    const gap = Math.PI * 2 - sweep;
    return gap <= 0 || 2 * radius * Math.sin(gap / 2) < CLOSED_CHORD;
}

function circle(cx: number, cy: number, radius: number, clockwise: boolean): string {
    const sweep = clockwise ? 1 : 0;
    const r = n(radius);
    return (
        `M${point(cx, cy, radius, 0)}A${r} ${r} 0 1 ${sweep} ${point(cx, cy, radius, Math.PI)}` +
        `A${r} ${r} 0 1 ${sweep} ${point(cx, cy, radius, 0)}Z`
    );
}

/** The geometry of one slice. */
export interface PieSliceShape {
    cx: number;
    cy: number;
    /** The outer radius. */
    radius: number;
    /** The hole's radius; 0 for a pie. */
    inner: number;
    start: number;
    end: number;
}

/**
 * A slice's outline as an SVG path, moved out by `offset` on every side (in by a negative one):
 * the outer arc and the hole's arc by `offset` in radius, and each straight edge by `offset` along
 * its normal. `0` is the slice itself; `PIE_CHART_RING_OFFSET` is where the focus ring runs, past
 * the 1px gap of the ground the slice's own stroke leaves; `-PIE_CHART_OTHER_INSET` is the ring
 * inside "Other". A slice that is the whole circle is a circle (or a ring). An outline moved in
 * past what the slice can hold is `null`, so a thin "Other" draws no inner ring.
 *
 * Moved out, a pie slice's corner at the centre is a miter whose apex runs off to infinity as the
 * slice thins (0.1% puts it 637px out), so the corner is bevelled once the apex would lie beyond
 * twice the offset: the two edges stop on a circle of that radius round the centre and a straight
 * line joins them. A slice past half a turn has no such corner, its edges meeting in a notch on the
 * gap's side, and a slice so near the whole circle that the offset closes its gap (on the outer
 * arc, on the hole's, or on both) draws the circle or the ring it has become. Every point therefore
 * lies within the radius plus the offset of the centre.
 */
export function pieSlicePath(shape: PieSliceShape, offset = 0): string | null {
    const { cx, cy, start, end } = shape;
    const span = end - start;
    const outer = shape.radius + offset;
    const inner = shape.inner > 0 ? shape.inner - offset : 0;
    if (outer <= 0 || span <= 0 || (shape.inner > 0 && inner <= 0)) return null;
    if (shape.inner > 0 && inner >= outer) return null;
    if (span >= Math.PI * 2 - 1e-9) {
        return inner > 0
            ? `${circle(cx, cy, outer, true)}${circle(cx, cy, inner, false)}`
            : circle(cx, cy, outer, true);
    }
    const turn = (radius: number): number | null => {
        const ratio = offset / radius;
        return Math.abs(ratio) < 1 ? Math.asin(ratio) : null;
    };
    const outerTurn = turn(outer);
    if (outerTurn === null) return null;
    const a0 = start - outerTurn;
    const a1 = end + outerTurn;
    if (a1 - a0 <= 0) return null;
    // Moved out far enough, the gap a near-whole slice leaves closes on the outer arc: the slice is
    // then the whole circle, and the ring with its hole for a donut, whose hole closes first. A gap
    // whose chord is under half a pixel counts as closed, because the path's two decimals would
    // move a large arc's centre that far and swell the arc past its radius.
    if (closes(outer, a1 - a0)) {
        return inner > 0
            ? `${circle(cx, cy, outer, true)}${circle(cx, cy, inner, false)}`
            : circle(cx, cy, outer, true);
    }
    const r = n(outer);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const arc = `M${point(cx, cy, outer, a0)}A${r} ${r} 0 ${large} 1 ${point(cx, cy, outer, a1)}`;
    // The two straight edges, each moved along its normal, meet on the slice's middle: behind the
    // centre for a slice up to half a turn, in the gap's notch past it.
    const middle = (start + end) / 2;
    const apex = -offset / Math.sin(span / 2);
    if (inner > 0) {
        const innerTurn = turn(inner);
        if (innerTurn === null) return null;
        const b0 = start - innerTurn;
        const b1 = end + innerTurn;
        if (b1 - b0 <= 0) return null;
        // The hole's arc closes before the outer one: the edges then meet in the notch, between
        // the two arcs, and the hole is a whole circle of its own.
        if (closes(inner, b1 - b0)) {
            return `${arc}L${point(cx, cy, apex, middle)}Z${circle(cx, cy, inner, false)}`;
        }
        const ri = n(inner);
        const largeInner = b1 - b0 > Math.PI ? 1 : 0;
        return (
            `${arc}L${point(cx, cy, inner, b1)}` +
            `A${ri} ${ri} 0 ${largeInner} 0 ${point(cx, cy, inner, b0)}Z`
        );
    }
    if (apex >= outer) return null;
    // A thin slice's miter is bevelled: each edge stops where it crosses the circle of twice the
    // offset, on the far side of the centre, which is half a turn less a sixth of one from the
    // edge's own angle, and a straight line joins the two. Past half a turn the apex is the gap's
    // notch, inside the radius, and is never bevelled.
    if (offset > 0 && span < Math.PI && -apex > offset * 2) {
        const bevel = offset * 2;
        const back = Math.PI - Math.asin(offset / bevel);
        return `${arc}L${point(cx, cy, bevel, end + back)}L${point(cx, cy, bevel, start - back)}Z`;
    }
    return `${arc}L${point(cx, cy, apex, middle)}Z`;
}

/** How far a focused slice moves, as `dx` and `dy`; none for a slice that is the whole circle. */
export function pieSliceLift(
    start: number,
    end: number,
    lift = PIE_CHART_LIFT,
): { dx: number; dy: number } {
    if (end - start >= Math.PI * 2 - 1e-9) return { dx: 0, dy: 0 };
    const middle = (start + end) / 2;
    return {
        dx: Math.round(lift * Math.sin(middle) * 100) / 100,
        dy: Math.round(-lift * Math.cos(middle) * 100) / 100,
    };
}

/**
 * Where a readout sits beside a slice, as shares of the drawing's side: the point `gap` past the
 * outer edge on the slice's middle, and the side it opens to, `end` when the point is on the
 * inline-end half (or the middle), `start` otherwise.
 */
export function pieReadoutAnchor(
    start: number,
    end: number,
    gap = 12,
): { x: number; y: number; side: 'start' | 'end' } {
    const middle = (start + end) / 2;
    const half = PIE_CHART_SIZE / 2;
    const radius = PIE_CHART_RADIUS + gap;
    const x = half + radius * Math.sin(middle);
    const y = half - radius * Math.cos(middle);
    return {
        x: Math.round((x / PIE_CHART_SIZE) * 1000) / 1000,
        y: Math.round((y / PIE_CHART_SIZE) * 1000) / 1000,
        side: x >= half ? 'end' : 'start',
    };
}

/** The hole's radius for `hole`: `true` is 62 % of the radius, a share between 0.2 and 0.85 its own. */
export function pieHoleRadius(hole: boolean | number | undefined): number {
    if (hole === true) return Math.round(PIE_CHART_RADIUS * PIE_CHART_HOLE);
    if (typeof hole !== 'number' || !Number.isFinite(hole) || hole <= 0) return 0;
    return Math.round(PIE_CHART_RADIUS * Math.min(0.85, Math.max(0.2, hole)));
}
