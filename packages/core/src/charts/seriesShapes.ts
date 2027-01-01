/**
 * The point shape each series of a chart takes beside its colour, so a series is told by its shape
 * under any vision (stage 25, S-2 A): the radar draws one at every axis and the scatter one at
 * every point, and both draw it in the legend. Framework-free, so the barrel's radar and the door's
 * scatter share one list.
 */

/** The five shapes, in the order the series take them: the first series a circle, and so on. */
export const SERIES_SHAPES = ['circle', 'square', 'triangle', 'diamond', 'cross'] as const;

/** One of the five point shapes. */
export type SeriesShape = (typeof SERIES_SHAPES)[number];

/** The shape of the series at `index`: the five in turn, from the sixth series round again. */
export function seriesShape(index: number): SeriesShape {
    const at = Number.isFinite(index) && index > 0 ? Math.floor(index) : 0;
    return SERIES_SHAPES[at % SERIES_SHAPES.length]!;
}

/** A point's outline as an SVG path, and how it is drawn. */
export interface SeriesShapePath {
    /** The path's `d`. */
    d: string;
    /**
     * `true` for the cross, which is two strokes in the series' role and holds no fill; the other
     * four are filled in the role inside a 1px casing of the ground.
     */
    stroked: boolean;
}

/** A figure to two decimals, so a path reads the same wherever it is drawn. */
const n = (value: number): string => String(Math.round(value * 100) / 100);

/**
 * A point of `shape` centred on `x` and `y`, `size` its half-width (the circle's radius): a square
 * of 1.7 times `size` a side, a triangle and a diamond reaching a little past it, so the five read
 * as one size, and a cross of two diagonals `size` from the centre each way.
 */
export function seriesShapePath(
    shape: SeriesShape,
    x: number,
    y: number,
    size: number,
): SeriesShapePath {
    const s = Number.isFinite(size) && size > 0 ? size : 0;
    switch (shape) {
        case 'square': {
            const h = s * 0.85;
            return {
                d: `M${n(x - h)} ${n(y - h)}H${n(x + h)}V${n(y + h)}H${n(x - h)}Z`,
                stroked: false,
            };
        }
        case 'triangle':
            return {
                d: `M${n(x)} ${n(y - s * 1.1)}L${n(x + s)} ${n(y + s * 0.75)}L${n(x - s)} ${n(y + s * 0.75)}Z`,
                stroked: false,
            };
        case 'diamond': {
            const h = s * 1.15;
            return {
                d: `M${n(x)} ${n(y - h)}L${n(x + h)} ${n(y)}L${n(x)} ${n(y + h)}L${n(x - h)} ${n(y)}Z`,
                stroked: false,
            };
        }
        case 'cross':
            return {
                d:
                    `M${n(x - s)} ${n(y - s)}L${n(x + s)} ${n(y + s)}` +
                    `M${n(x + s)} ${n(y - s)}L${n(x - s)} ${n(y + s)}`,
                stroked: true,
            };
        default:
            return {
                d:
                    `M${n(x - s)} ${n(y)}A${n(s)} ${n(s)} 0 1 0 ${n(x + s)} ${n(y)}` +
                    `A${n(s)} ${n(s)} 0 1 0 ${n(x - s)} ${n(y)}Z`,
                stroked: false,
            };
    }
}
