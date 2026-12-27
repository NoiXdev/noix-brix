/**
 * The scatter chart's framework-free parts: the walk its keys take over the points, and a
 * bubble's radius. A scatter draws on a canvas, so the walk is the only way a keyboard reads a
 * point: one plot stop whose arrows move an active point (stage 25, S-4 A).
 */

/** The point the keys hold: a series' position in the list given, and a point's in its series. */
export interface ScatterPlace {
    series: number;
    point: number;
}

/** What a key did: moved the active point, or let it go. */
export type ScatterKeyAction = { kind: 'move'; place: ScatterPlace } | { kind: 'release' };

/** The largest bubble's radius, in CSS pixels. */
export const SCATTER_BUBBLE_RADIUS = 20;
/** The smallest bubble's radius, so a bubble of a tiny size can still be seen and pointed at. */
export const SCATTER_BUBBLE_MIN_RADIUS = 3;
/** A plain scatter point's size, the radius of its shape. */
export const SCATTER_POINT_SIZE = 3.6;

/**
 * A bubble's radius: its area in proportion to its size against the largest size drawn, never
 * under `SCATTER_BUBBLE_MIN_RADIUS`. A size that is not a number above 0 is drawn at the smallest.
 */
export function bubbleRadius(size: number | undefined, largest: number): number {
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
        return SCATTER_BUBBLE_MIN_RADIUS;
    }
    if (!Number.isFinite(largest) || largest <= 0) return SCATTER_BUBBLE_RADIUS;
    const radius = SCATTER_BUBBLE_RADIUS * Math.sqrt(Math.min(size, largest) / largest);
    return Math.max(SCATTER_BUBBLE_MIN_RADIUS, radius);
}

/** A point as the walk reads it: its two values. */
export interface ScatterWalkPoint {
    x: number;
    y: number;
}

/**
 * Each series' points in the order the keys walk them: by `x`, a tie kept in the caller's order.
 * The result holds the points' positions in their series; a point whose `x` or `y` is not a
 * finite number is skipped.
 */
export function scatterOrder(
    series: readonly { points: readonly ScatterWalkPoint[] }[],
): number[][] {
    return series.map((entry) =>
        entry.points
            .map((point, at) => ({ x: point.x, y: point.y, at }))
            .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
            .sort((a, b) => a.x - b.x || a.at - b.at)
            .map((point) => point.at),
    );
}

/** The point of `order` nearest `x` in x; a tie goes to the earlier one. `-1` when none. */
function nearestIn(
    order: readonly number[],
    points: readonly ScatterWalkPoint[],
    x: number,
): number {
    let best = -1;
    let gap = Infinity;
    for (const at of order) {
        const distance = Math.abs(points[at]!.x - x);
        if (distance < gap) {
            gap = distance;
            best = at;
        }
    }
    return best;
}

/**
 * What a key does on a scatter's plot. `series` is the list the chart draws, `shown` says which
 * of them are shown, and `active` is the point held, or `null`.
 *
 * ArrowLeft and ArrowRight move to the point before or after in x within the active series, and
 * clamp; ArrowDown and ArrowUp to the point nearest in x of the next and the previous shown series
 * that has a point, respectively, as on the pie and the radar (S-4 A, changed by the owner on
 * 2026-12-27), and clamp at the last and the first; Home and End to the active series' ends. With nothing held, ArrowRight, ArrowDown and
 * Home arrive on the first point of the first shown series, and ArrowLeft, ArrowUp and End on the
 * last point of the last one, as a listbox does ("Keyboard ends"). Escape lets the active point
 * go, and only when one is held. A key with Alt, Ctrl or Meta, and any other key, is `null`: the
 * page's.
 */
export function scatterKeyAction(
    event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>,
    active: ScatterPlace | null,
    series: readonly { points: readonly ScatterWalkPoint[] }[],
    shown: readonly boolean[],
): ScatterKeyAction | null {
    if (event.altKey || event.ctrlKey || event.metaKey) return null;
    if (event.key === 'Escape') return active === null ? null : { kind: 'release' };
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key)) return null;
    const order = scatterOrder(series);
    const open = order
        .map((list, index) => (shown[index] !== false && list.length > 0 ? index : -1))
        .filter((index) => index >= 0);
    if (open.length === 0) return null;

    const held =
        active !== null &&
        open.includes(active.series) &&
        order[active.series]!.includes(active.point)
            ? active
            : null;
    if (held === null) {
        if (['ArrowLeft', 'ArrowUp', 'End'].includes(event.key)) {
            const last = open[open.length - 1]!;
            const list = order[last]!;
            return { kind: 'move', place: { series: last, point: list[list.length - 1]! } };
        }
        return { kind: 'move', place: { series: open[0]!, point: order[open[0]!]![0]! } };
    }

    const list = order[held.series]!;
    const at = list.indexOf(held.point);
    const within = (index: number): ScatterKeyAction => ({
        kind: 'move',
        place: { series: held.series, point: list[Math.max(0, Math.min(list.length - 1, index))]! },
    });
    if (event.key === 'ArrowLeft') return within(at - 1);
    if (event.key === 'ArrowRight') return within(at + 1);
    if (event.key === 'Home') return within(0);
    if (event.key === 'End') return within(list.length - 1);

    const step = event.key === 'ArrowDown' ? 1 : -1;
    const slot = open.indexOf(held.series);
    const next = open[Math.max(0, Math.min(open.length - 1, slot + step))]!;
    if (next === held.series) return { kind: 'move', place: held };
    const x = series[held.series]!.points[held.point]!.x;
    const point = nearestIn(order[next]!, series[next]!.points, x);
    return { kind: 'move', place: { series: next, point } };
}
