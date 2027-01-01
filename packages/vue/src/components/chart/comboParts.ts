/**
 * The combo chart's pure parts, private to the family and identical in both packages: which
 * categories are incomplete, the role each series takes, and the corners and edge a bar is drawn
 * with. Pure, so a suite can ask them without a chart. Not `comboChart.ts`: beside
 * `ComboChart.tsx` a case-insensitive filesystem resolves `./ComboChart` to it.
 */

/** The share of its role an incomplete bar's tint takes (CC-5 A). */
export const INCOMPLETE_TINT = 0.1;
/** The width of an incomplete bar's edge in its role, drawn inside the bar (CC-5 A). */
export const INCOMPLETE_EDGE = 1.5;
/** A bar's corner radius, the bar chart's. */
export const BAR_RADIUS = 5;

/** The incomplete categories that are drawn: whole indexes inside `labels`, the rest ignored. */
export function incompleteSet(indexes: readonly number[], count: number): Set<number> {
    return new Set(
        indexes.filter((index) => Number.isInteger(index) && index >= 0 && index < count),
    );
}

/**
 * The role a series paints with: its own, or the palette role at its position, bars first and
 * then lines. A series past the palette's last role has no default, and wrapping round would give
 * two series one colour in silence, so it must name its own.
 */
export function comboRole(
    role: string | undefined,
    position: number,
    palette: readonly string[],
): string {
    const named = role ?? palette[position];
    if (named === undefined) {
        throw new Error(
            `cannot paint a chart: series ${position + 1} names no role and the palette has ` +
                `${palette.length} roles (${palette[0]} to ${palette.at(-1)}); give it a role`,
        );
    }
    return named;
}

/** The corners a bar rounds: the bar chart's 5px at its far end, the zero side square. */
export interface BarCorners {
    topLeft: number;
    topRight: number;
    bottomLeft: number;
    bottomRight: number;
}

/**
 * An incomplete bar's corners. Its edge is drawn on all four sides, so chart.js skips no side and
 * rounds the corners it is told: the far end of the bar, the top for a value of zero or more and
 * the bottom for one below zero, as a complete bar is rounded.
 */
export function incompleteCorners(value: unknown): BarCorners {
    const below = typeof value === 'number' && value < 0;
    return {
        topLeft: below ? 0 : BAR_RADIUS,
        topRight: below ? 0 : BAR_RADIUS,
        bottomLeft: below ? BAR_RADIUS : 0,
        bottomRight: below ? BAR_RADIUS : 0,
    };
}

/** The incomplete swatch of the legend's key and the readout: the bar's tint inside its edge. */
export function incompleteSwatch(role: string, ground: string): Record<string, string> {
    return {
        background: `color-mix(in srgb, var(${role}) 10%, var(${ground}))`,
        border: `${INCOMPLETE_EDGE}px solid var(${role})`,
    };
}

/** The category axis, as far as its labels are placed again. */
export interface LabelledScale {
    ticks: { value: number; label?: string | string[] }[];
    getLabelForValue(value: number): string;
}

/**
 * The categories whose labels are drawn when not all of them fit, counted from one that keeps its
 * label: the last incomplete category, or else the last one, which in a running series is the
 * current one. chart.js counts from the first. The distances are those it chose for the room
 * there is, so the labels fit as its own did.
 */
export function labelledCategories(
    drawn: readonly number[],
    count: number,
    incomplete: ReadonlySet<number>,
): number[] {
    const first = drawn[0];
    if (first === undefined || drawn.length >= count) return [...drawn];
    const kept = incomplete.size > 0 ? Math.max(...incomplete) : count - 1;
    const steps = drawn.map((index) => index - first);
    return [
        ...steps.map((step) => kept - step).reverse(),
        ...steps.slice(1).map((step) => kept + step),
    ].filter((index) => index >= 0 && index < count);
}

/** Places the axis' labels again once chart.js has left out those that do not fit. */
export function keepCurrentLabel(
    scale: LabelledScale,
    count: number,
    incomplete: ReadonlySet<number>,
): void {
    const drawn = scale.ticks.map((tick) => tick.value);
    if (drawn.length >= count) return;
    scale.ticks = labelledCategories(drawn, count, incomplete).map((value) => ({
        value,
        label: scale.getLabelForValue(value),
    }));
}
