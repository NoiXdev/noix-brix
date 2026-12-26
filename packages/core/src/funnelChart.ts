/**
 * A funnel's figures and the geometry of its rows (stage 25, F), framework-free and deterministic,
 * so a server and a client draw the same rows. The rows themselves are laid out by CSS: every
 * figure here is a percent of a row's bar track, so nothing is measured.
 */

/** A step of a funnel, with its shares of the step before and of the first. */
export interface FunnelRow {
    /** Its value: the caller's, or 0 for one under 0 or not a finite number. */
    value: number;
    /** Its share of the step before, in tenths of a percent; `null` for the first step or after 0. */
    ofPrevious: number | null;
    /**
     * Its share of the step before as the row prints it (F-2 A), rounded once to a whole percent and
     * given in tenths (`formatShare`'s unit); `null` where `ofPrevious` is.
     */
    ofPreviousWhole: number | null;
    /** Its share of the first step, in tenths of a percent; `null` when the first is 0. */
    ofFirst: number | null;
    /** It is larger than the step before, which a funnel draws as it is and says. */
    larger: boolean;
}

const counted = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);
const shareOf = (value: number, whole: number): number | null =>
    whole > 0 ? Math.round((value / whole) * 1000) : null;

/**
 * A funnel's rows, in the caller's order: each step's share of the step before and of the first, in
 * tenths of a percent (F-2 A), the share of the step before rounded once to the whole percent a row
 * prints, and whether it is larger than the step before. A value under 0, or not a finite number,
 * counts as 0.
 */
export function funnelRows(steps: readonly { value: number }[]): FunnelRow[] {
    const values = steps.map((step) => counted(step.value));
    const first = values[0] ?? 0;
    return values.map((value, index) => {
        const before = index === 0 ? 0 : values[index - 1]!;
        return {
            value,
            ofPrevious: index === 0 ? null : shareOf(value, before),
            ofPreviousWhole:
                index === 0 || before <= 0 ? null : Math.round((value / before) * 100) * 10,
            ofFirst: shareOf(value, first),
            larger: index > 0 && value > before,
        };
    });
}

/** A step's bar and the band above it, as percents of the row's bar track. */
export interface FunnelMark {
    /** The bar's width: its share of the largest step, so the largest spans the whole track. */
    width: number;
    /** Where the centred bar starts, from the track's inline start. */
    start: number;
    /**
     * The band from the bar before down to this one, as a CSS `clip-path` over the track: `null` on
     * the first step. A centred band is the same either way round, so right to left needs nothing.
     */
    drop: string | null;
}

const percent = (value: number): number => Math.round(value * 10000) / 100;

/**
 * A funnel's geometry (F-1 A): each step's bar as wide as its share of the largest step (the first,
 * in a funnel that narrows), centred in its track, and the band from the bar before down to it. A
 * phone's bar (F-3 A) keeps the width and starts at the track's inline start; the CSS places it.
 */
export function funnelChartLayout(rows: readonly FunnelRow[]): FunnelMark[] {
    const largest = Math.max(0, ...rows.map((row) => row.value));
    const widths = rows.map((row) => (largest > 0 ? row.value / largest : 0));
    return widths.map((width, index) => {
        const start = (1 - width) / 2;
        const before = index > 0 ? widths[index - 1]! : null;
        const from = before === null ? 0 : (1 - before) / 2;
        return {
            width: percent(width),
            start: percent(start),
            drop:
                before === null
                    ? null
                    : `polygon(${percent(from)}% 0, ${percent(from + before)}% 0, ` +
                      `${percent(start + width)}% 100%, ${percent(start)}% 100%)`,
        };
    });
}
