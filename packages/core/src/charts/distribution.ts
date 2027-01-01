import {
    BAR_CHART_NARROW,
    BAR_CHART_WIDTH,
    chartValueScale,
    fitLabel,
    labelWidth,
    mirrorBox,
    mirrorLine,
    mirrorText,
    ringAround,
    roundStep,
    scaleShare,
    tenth,
    wrapLabel,
} from './barChartScale';
import type {
    ChartBox,
    ChartRing,
    ChartTextPlace,
    ChartTick,
    ChartValueScale,
} from './barChartScale';
import { segmentShares } from './segmentShares';

/**
 * The box plot's and the histogram's figures and layouts (stage 25, Q), framework-free and
 * deterministic, so a server and a client draw the same marks.
 */

/** How far a box plot's focus ring stands past its box and whiskers (the page's Q-2 drawing). */
export const BOX_PLOT_RING_OFFSET = 6;
/** How far a histogram bin's focus ring stands past its bar: a 1px gap and half the 2px ring. */
export const HISTOGRAM_RING_OFFSET = 2;
/** The radius of an outlier's hollow circle: 7px across. */
export const BOX_PLOT_OUTLIER_RADIUS = 3.5;

/** Five figures that describe a group of values, and the values past its whiskers. */
export interface BoxSummary {
    /** The lowest value within 1.5 times the middle half below the first quartile. */
    low: number;
    /** The first quartile. */
    q1: number;
    median: number;
    /** The third quartile. */
    q3: number;
    /** The highest value within 1.5 times the middle half above the third quartile. */
    high: number;
    /** The values beyond the whiskers, lowest first. */
    outliers: number[];
    /** How many values the summary holds; left out when the caller gives only the figures. */
    count?: number;
}

const finiteValues = (values: readonly number[]): number[] =>
    values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);

/**
 * A caller's five figures in their order: `low`, `q1`, `median`, `q3` and `high` sorted ascending,
 * and the outliers lowest first, so a summary given out of order never draws a box of negative
 * width. A summary already in order comes back equal.
 */
export function orderedSummary(summary: BoxSummary): BoxSummary {
    const [low, q1, median, q3, high] = [
        summary.low,
        summary.q1,
        summary.median,
        summary.q3,
        summary.high,
    ].sort((a, b) => a - b) as [number, number, number, number, number];
    const ordered: BoxSummary = {
        low,
        q1,
        median,
        q3,
        high,
        outliers: [...summary.outliers].sort((a, b) => a - b),
    };
    if (summary.count !== undefined) ordered.count = summary.count;
    return ordered;
}

/** The quantile `p` of sorted values by the inclusive method: interpolated at `(n - 1) * p`. */
function quantile(sorted: readonly number[], p: number): number {
    const at = (sorted.length - 1) * p;
    const below = Math.floor(at);
    const above = Math.ceil(at);
    return sorted[below]! + (sorted[above]! - sorted[below]!) * (at - below);
}

/**
 * The box plot's figures of a group of values: the quartiles by the inclusive method, the whiskers
 * at the furthest values within 1.5 times the middle half of the box, and the values beyond them as
 * outliers. Values that are not finite numbers are left out; with none left there is no summary.
 */
export function boxSummary(values: readonly number[]): BoxSummary | null {
    const sorted = finiteValues(values);
    if (sorted.length === 0) return null;
    const q1 = quantile(sorted, 0.25);
    const median = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const reach = (q3 - q1) * 1.5;
    const inside = sorted.filter((value) => value >= q1 - reach && value <= q3 + reach);
    return {
        low: inside[0]!,
        q1,
        median,
        q3,
        high: inside.at(-1)!,
        outliers: sorted.filter((value) => value < q1 - reach || value > q3 + reach),
        count: sorted.length,
    };
}

/** One bin of a histogram: its range, how many values fall in it and their share. */
export interface HistogramBin {
    /** Where it starts; a value at `from` is in this bin. */
    from: number;
    /** Where it ends; a value at `to` is in the next bin, or in this one when it is the last. */
    to: number;
    count: number;
    /** Its share of the values counted, in tenths of a percent; the shares add up to 1 000. */
    share: number;
}

/** The most bins the rule of a round width makes; a wider bin is taken past it. */
export const HISTOGRAM_MAX_BINS = 60;

function edgesOf(sorted: readonly number[], bins?: number | readonly number[]): number[] {
    const low = sorted[0]!;
    const high = sorted.at(-1)!;
    if (Array.isArray(bins)) {
        const edges = [...new Set(bins.filter((edge) => Number.isFinite(edge)))].sort(
            (a, b) => a - b,
        );
        if (edges.length >= 2) return edges;
    }
    if (typeof bins === 'number' && Number.isFinite(bins) && bins >= 1) {
        const count = Math.floor(bins);
        const span = high > low ? high - low : 1;
        return Array.from({ length: count + 1 }, (_, at) =>
            at === count ? low + span : low + (span * at) / count,
        );
    }
    // Freedman and Diaconis's width, twice the middle half over the cube root of the count, or
    // Sturges's count of bins where the middle half is empty, rounded to a round width.
    const spread = quantile(sorted, 0.75) - quantile(sorted, 0.25);
    let raw = (2 * spread) / Math.cbrt(sorted.length);
    if (!(raw > 0)) raw = (high - low) / Math.ceil(Math.log2(sorted.length) + 1);
    let width = roundStep(raw);
    const start = (step: number) => Math.floor(low / step + 1e-9) * step;
    const countOf = (step: number) => Math.floor((high - start(step)) / step + 1e-9) + 1;
    while (countOf(width) > HISTOGRAM_MAX_BINS) width = roundStep(width * 1.000001);
    const first = start(width);
    return Array.from({ length: countOf(width) + 1 }, (_, at) =>
        Number((first + at * width).toPrecision(12)),
    );
}

/**
 * A histogram's bins of `values`: of a round width by default (Freedman and Diaconis's rule,
 * rounded to 1, 2, 2.5 or 5 times a power of ten, starting on a multiple of it), or `bins` of
 * equal width from the lowest value to the highest when it is a count, or between the given edges
 * when it is a list. A value at an edge falls in the bin it starts; the last bin holds its upper
 * edge too. A value outside the given edges, or not a finite number, is not counted. With no value
 * there are no bins.
 */
export function histogramBins(
    values: readonly number[],
    bins?: number | readonly number[],
): HistogramBin[] {
    const sorted = finiteValues(values);
    if (sorted.length === 0) return [];
    const edges = edgesOf(sorted, bins);
    const counts = edges.slice(1).map(() => 0);
    const last = counts.length - 1;
    for (const value of sorted) {
        if (value < edges[0]! || value > edges.at(-1)!) continue;
        let at = edges.findIndex((edge, index) => index > 0 && value < edge) - 1;
        if (at < 0) at = last;
        counts[at]! += 1;
    }
    const shares = segmentShares(counts);
    return counts.map((count, index) => ({
        from: edges[index]!,
        to: edges[index + 1]!,
        count,
        share: shares[index]!,
    }));
}

/** What both layouts are given: the drawing's width and direction and how a number is written. */
export interface DistributionLayoutOptions {
    /** The drawing's width; `BAR_CHART_WIDTH` when not given. */
    width?: number;
    /** Right to left: the drawing is mirrored, so the axis stands at the inline start. */
    rtl?: boolean;
    /** A tick's number as it is written on the value axis. */
    formatTick: (value: number) => string;
}

/** A box of a box plot as laid out. */
export interface BoxPlotMark {
    /** The group's column (or row), which takes the pointer and the focus. */
    hit: ChartBox;
    box: ChartBox;
    median: { x1: number; y1: number; x2: number; y2: number };
    /** The whiskers and their caps, one path. */
    whiskers: string;
    outliers: { cx: number; cy: number }[];
    ring: ChartRing;
    /** The group's name, on one or two lines. */
    label: ChartTextPlace & { lines: string[] };
}

/** A box plot's layout. */
export interface BoxPlotLayout {
    /** Whether the groups are drawn as rows: asked for, or on a phone when no orientation is given. */
    horizontal: boolean;
    width: number;
    height: number;
    scale: ChartValueScale;
    ticks: ChartTick[];
    marks: (BoxPlotMark | null)[];
}

/** What a box plot's layout is given beside the shared options. */
export interface BoxPlotLayoutOptions extends DistributionLayoutOptions {
    /**
     * `vertical`, a column per group, or `horizontal`, a row per group. Not given, a drawing
     * narrower than `BAR_CHART_NARROW` (a phone) takes rows and a wider one columns.
     */
    orientation?: 'vertical' | 'horizontal';
    /** The groups' names, which the layout fits under or beside their boxes. */
    names: readonly string[];
}

const ROW = 44;
const BOX_ACROSS = 24;

/**
 * A box plot's layout: a column per group with the value axis up its inline start, or a row per
 * group with the axis along its foot, each group's box from the first to the third quartile, its
 * median across it, its whiskers and caps, and its outliers. A group with no summary keeps its
 * place and draws nothing. The axis holds every group's whiskers and outliers, and not 0 unless
 * the values reach it: a box plot says where values lie, not how long a bar is.
 */
export function boxPlotLayout(
    groups: readonly (BoxSummary | null)[],
    options: BoxPlotLayoutOptions,
): BoxPlotLayout {
    const width = options.width ?? BAR_CHART_WIDTH;
    const rtl = options.rtl ?? false;
    const drawn = groups.filter((group): group is BoxSummary => group !== null);
    const lows = drawn.map((group) => Math.min(group.low, ...group.outliers));
    const highs = drawn.map((group) => Math.max(group.high, ...group.outliers));
    const scale =
        drawn.length > 0
            ? chartValueScale(Math.min(...lows), Math.max(...highs), 4, false, false)
            : chartValueScale(0, 0);
    const texts = scale.ticks.map(options.formatTick);
    const count = Math.max(1, groups.length);
    const horizontal =
        options.orientation === 'horizontal' ||
        (options.orientation === undefined && width < BAR_CHART_NARROW);
    if (horizontal) {
        const nameWidth = Math.min(
            Math.max(56, ...options.names.map((name) => labelWidth(name, 12) + 12)),
            width * 0.35,
        );
        const top = 8;
        const x0 = nameWidth;
        const x1 = width - Math.max(12, labelWidth(texts.at(-1) ?? '') / 2 + 2);
        const y1 = top + count * ROW;
        const height = y1 + 26;
        const px = (value: number) => tenth(x0 + scaleShare(scale, value) * (x1 - x0));
        const ticks = scale.ticks.map((value): ChartTick =>
            mirrorText(
                {
                    value,
                    x: px(value),
                    y: y1 + 16,
                    anchor: 'middle',
                    line: mirrorLine({ x1: px(value), y1: top, x2: px(value), y2: y1 }, width, rtl),
                },
                width,
                rtl,
            ),
        );
        const marks = groups.map((group, index): BoxPlotMark | null => {
            if (group === null) return null;
            const cy = top + ROW * (index + 0.5);
            const mx = (value: number) => (rtl ? tenth(width - px(value)) : px(value));
            const half = BOX_ACROSS / 2;
            const box = mirrorBox(
                {
                    x: px(group.q1),
                    y: cy - half,
                    width: tenth(px(group.q3) - px(group.q1)),
                    height: BOX_ACROSS,
                },
                width,
                rtl,
            );
            const outer = {
                low: Math.min(group.low, group.q1),
                high: Math.max(group.high, group.q3),
            };
            const span = mirrorBox(
                {
                    x: px(outer.low),
                    y: cy - half,
                    width: tenth(px(outer.high) - px(outer.low)),
                    height: BOX_ACROSS,
                },
                width,
                rtl,
            );
            return {
                hit: { x: 0, y: top + ROW * index, width, height: ROW },
                box,
                median: {
                    x1: mx(group.median),
                    y1: cy - half,
                    x2: mx(group.median),
                    y2: cy + half,
                },
                whiskers:
                    `M${mx(group.low)} ${cy}H${mx(group.q1)}M${mx(group.q3)} ${cy}H${mx(group.high)}` +
                    `M${mx(group.low)} ${cy - 6}v12M${mx(group.high)} ${cy - 6}v12`,
                outliers: group.outliers.map((value) => ({ cx: mx(value), cy })),
                ring: ringAround(span, BOX_PLOT_RING_OFFSET, 6),
                // One line at the drawn 11px, cut short with an ellipsis where the column is capped.
                label: {
                    ...mirrorText({ x: 0, y: cy + 4, anchor: 'start' }, width, rtl),
                    lines: [fitLabel(options.names[index] ?? '', nameWidth - 12)],
                },
            };
        });
        return { horizontal, width, height, scale, ticks, marks };
    }
    const x0 = Math.max(28, ...texts.map((text) => labelWidth(text) + 10));
    const x1 = width - 8;
    const slot = (x1 - x0) / count;
    const lines = options.names.map((name) => wrapLabel(name, slot - 4));
    const top = 14;
    const height = 240 + (lines.some((line) => line.length > 1) ? 13 : 0);
    const y1 = height - 30 - (lines.some((line) => line.length > 1) ? 13 : 0);
    const py = (value: number) => tenth(y1 - scaleShare(scale, value) * (y1 - top));
    const ticks = scale.ticks.map((value): ChartTick =>
        mirrorText(
            {
                value,
                x: x0 - 6,
                y: py(value) + 4,
                anchor: 'end',
                line: mirrorLine({ x1: x0, y1: py(value), x2: x1, y2: py(value) }, width, rtl),
            },
            width,
            rtl,
        ),
    );
    const across = Math.min(36, slot * 0.6);
    const marks = groups.map((group, index): BoxPlotMark | null => {
        if (group === null) return null;
        const centre = x0 + slot * (index + 0.5);
        const cx = tenth(rtl ? width - centre : centre);
        const half = tenth(across / 2);
        const top3 = py(group.q3);
        // The ring holds the whisker caps (18 across) where the box is narrower than they are.
        const reach = Math.max(half, 9);
        const outer = { low: Math.min(group.low, group.q1), high: Math.max(group.high, group.q3) };
        return {
            hit: mirrorBox(
                { x: tenth(x0 + slot * index), y: top, width: tenth(slot), height: y1 - top },
                width,
                rtl,
            ),
            box: {
                x: tenth(cx - half),
                y: top3,
                width: tenth(half * 2),
                height: tenth(py(group.q1) - top3),
            },
            median: {
                x1: tenth(cx - half),
                y1: py(group.median),
                x2: tenth(cx + half),
                y2: py(group.median),
            },
            whiskers:
                `M${cx} ${py(group.low)}V${py(group.q1)}M${cx} ${py(group.q3)}V${py(group.high)}` +
                `M${tenth(cx - 9)} ${py(group.low)}h18M${tenth(cx - 9)} ${py(group.high)}h18`,
            outliers: group.outliers.map((value) => ({ cx, cy: py(value) })),
            ring: ringAround(
                {
                    x: tenth(cx - reach),
                    y: py(outer.high),
                    width: tenth(reach * 2),
                    height: tenth(py(outer.low) - py(outer.high)),
                },
                BOX_PLOT_RING_OFFSET,
                6,
            ),
            label: { x: cx, y: y1 + 16, anchor: 'middle', lines: lines[index] ?? [''] },
        };
    });
    return { horizontal, width, height, scale, ticks, marks };
}

/** A bin of a histogram as laid out. */
export interface HistogramMark {
    /** The bin's column, which takes the pointer and the focus, and the band drawn while it is held. */
    hit: ChartBox;
    bar: ChartBox;
    ring: ChartRing;
}

/** A histogram's layout. */
export interface HistogramLayout {
    width: number;
    height: number;
    scale: ChartValueScale;
    ticks: ChartTick[];
    marks: HistogramMark[];
    /** The bin edges written under the bars, thinned so that none touches the next. */
    edges: (ChartTextPlace & { value: number })[];
}

/** What a histogram's layout is given beside the shared options. */
export interface HistogramLayoutOptions extends DistributionLayoutOptions {
    /** An edge's number as it is written under the bars. */
    formatEdge: (value: number) => string;
}

/**
 * A histogram's layout: a bar per bin, 1px apart, from the count axis up its inline start, in the
 * reading direction, and the bins' edges under them, every one or every few, so that no two touch.
 */
export function histogramLayout(
    bins: readonly HistogramBin[],
    options: HistogramLayoutOptions,
): HistogramLayout {
    const width = options.width ?? BAR_CHART_WIDTH;
    const rtl = options.rtl ?? false;
    const height = 220;
    const scale = chartValueScale(0, Math.max(0, ...bins.map((bin) => bin.count)), 4, true);
    const texts = scale.ticks.map(options.formatTick);
    const edgeValues = bins.length > 0 ? [bins[0]!.from, ...bins.map((bin) => bin.to)] : [];
    const edgeTexts = edgeValues.map(options.formatEdge);
    const widest = Math.max(0, ...edgeTexts.map((text) => labelWidth(text)));
    const x0 = Math.max(28, ...texts.map((text) => labelWidth(text) + 10), widest / 2 + 2);
    const x1 = width - Math.max(8, widest / 2 + 2);
    const top = 14;
    const y1 = height - 30;
    const across = (x1 - x0) / Math.max(1, bins.length);
    const py = (value: number) => tenth(y1 - scaleShare(scale, value) * (y1 - top));
    const ticks = scale.ticks.map((value): ChartTick =>
        mirrorText(
            {
                value,
                x: x0 - 6,
                y: py(value) + 4,
                anchor: 'end',
                line: mirrorLine({ x1: x0, y1: py(value), x2: x1, y2: py(value) }, width, rtl),
            },
            width,
            rtl,
        ),
    );
    const marks = bins.map((bin, index): HistogramMark => {
        const left = x0 + across * index;
        const bar = mirrorBox(
            {
                x: tenth(left + 0.5),
                y: py(bin.count),
                width: tenth(Math.max(0, across - 1)),
                height: tenth(py(0) - py(bin.count)),
            },
            width,
            rtl,
        );
        return {
            hit: mirrorBox(
                { x: tenth(left), y: top, width: tenth(across), height: y1 - top },
                width,
                rtl,
            ),
            bar,
            ring: ringAround(bar, HISTOGRAM_RING_OFFSET, 3),
        };
    });
    const every = Math.max(1, Math.ceil((widest + 8) / Math.max(1, across)));
    const edges = edgeValues
        .map((value, index) => ({ value, index }))
        .filter(({ index }) => index % every === 0)
        .map(({ value, index }) =>
            mirrorText(
                { value, x: tenth(x0 + across * index), y: y1 + 16, anchor: 'middle' as const },
                width,
                rtl,
            ),
        );
    return { width, height, scale, ticks, marks, edges };
}
