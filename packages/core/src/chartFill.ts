/** The floor of a filling chart's plot beside a legend, while nothing lowers it. */
const PLOT_FLOOR = 96;
/**
 * What a plot leaves of the chart's floor for what stands beside it: a legend row and the bubbles'
 * size key (69px), or a legend row at the touch size (58px).
 */
const BESIDE_PLOT = 72;

/** The floors of a chart that fills its parent, each an inline style for the box it belongs to. */
export interface ChartFillFloor {
    /** The whole chart: its root, and a box or a plot that is as tall as the root. */
    box: { minHeight: string };
    /** A plot that shares its root with a legend. */
    plot: { minHeight: string };
}

/**
 * The floors a chart with `fill` takes from its `minHeight`, in pixels, or `null` to keep the 160px
 * (and the plot's 96px) its classes draw: with no `minHeight`, and with one that is not a finite
 * number of 0 or more. 0 is no floor. The plot beside a legend keeps 96px, or 72px less than
 * `minHeight` where that is less, so that a legend row and a size key stay inside the box.
 */
export function chartFillFloor(minHeight: number | undefined): ChartFillFloor | null {
    if (minHeight === undefined || !Number.isFinite(minHeight) || minHeight < 0) return null;
    const plot = Math.min(PLOT_FLOOR, Math.max(0, minHeight - BESIDE_PLOT));
    return { box: { minHeight: `${minHeight}px` }, plot: { minHeight: `${plot}px` } };
}
