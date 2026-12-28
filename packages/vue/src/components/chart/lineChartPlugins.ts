import type { Chart, Plugin } from 'chart.js';

/**
 * The drawing plugins of the line chart, private to the family: the crosshair with its points,
 * the threshold lines with their bands and labels, the casing a series line runs in over an
 * area or a range, and the range bands. Each reads its state from the chart's own options
 * (`plugins.brixCrosshair`, `plugins.brixThresholds`, `plugins.brixRange`), which the component
 * builds, so a new crosshair position, threshold or band reaches the canvas as an options change
 * and nothing here keeps state. Every colour arrives as a value the canvas can paint, already read from its role.
 */

/**
 * The crosshair's state: the timestamp it stands on, or `null` while it is hidden, and the index of
 * that timestamp, which picks each series' point (a repeated timestamp has a point per index).
 */
export interface CrosshairOptions {
    timestamp: number | null;
    index?: number | null;
    /** The line's colour (`--muted-foreground`). */
    color: string;
    /** The ground the points are ringed in, so a point stays round over a line. */
    ground: string;
    /**
     * The ground the line runs in while an area is shown: a 4px stroke under the 1px line, so the
     * line reads against the ground its entry measures and not against a wash.
     */
    casing?: string;
}

/** One threshold as the plugin draws it. */
export interface ThresholdLine {
    value: number;
    label: string;
    band?: 'above' | 'below';
    /** The line's colour (`--warning`, `--destructive` or `--muted-foreground`). */
    line: string;
    /** The line's dash, from its style (`thresholdDash`); a line given none is dashed. */
    dash: number[];
    /** The label's ink (the tone's on-wash ink; the line's own colour for `muted`). */
    ink: string;
    /** The band's fill, the line's colour at 8%. */
    wash: string;
    /**
     * Which label keeps its place when two would meet: the lower wins (`danger` 0, `warning` 1,
     * `muted` 2; `thresholdRank`), and labels of one rank are settled in the given order.
     */
    rank: number;
}

export interface ThresholdOptions {
    lines: ThresholdLine[];
    /**
     * The ground while an area is shown: each line runs in a 4.5px stroke of it, and each label
     * sits on a plate of it (and of its band, where the label sits on its band).
     */
    casing?: string;
}

/** The casing's state: the ground a series line runs in, or nothing while no area is shown. */
export interface CasingOptions {
    color?: string;
}

/** The dash of the line styles: `dashed`, `dotted` and `solid`; any other value is dashed. */
const DASHED = [6, 4];
const DOTTED = [2, 3];

/** The dash a threshold's line style strokes with: dashed unless it names another style. */
export function thresholdDash(style: string | undefined): number[] {
    if (style === 'dotted') return [...DOTTED];
    if (style === 'solid') return [];
    return [...DASHED];
}

/** A tone's rank among the labels: `danger` 0, `muted` 2, and `warning` (or any other) 1. */
export function thresholdRank(tone: string): number {
    if (tone === 'danger') return 0;
    if (tone === 'muted') return 2;
    return 1;
}

/** The height a label takes on the canvas, at 11px, and its distance from its line. */
const LABEL_HEIGHT = 11;
const LABEL_GAP = 4;

/** The font the canvas writes a label in: the page's own family, at 11px and weight 600. */
function labelFont(chart: Chart): string {
    const family =
        typeof getComputedStyle === 'function' ? getComputedStyle(chart.canvas).fontFamily : '';
    return `600 11px ${family || 'sans-serif'}`;
}

export const crosshairPlugin: Plugin<'line', CrosshairOptions> = {
    id: 'brixCrosshair',
    afterDatasetsDraw(chart, _args, options) {
        if (options.timestamp === null || options.timestamp === undefined) return;
        const { ctx, chartArea, scales } = chart;
        const x = scales.x?.getPixelForValue(options.timestamp);
        const yScale = scales.y;
        if (x === undefined || yScale === undefined) return;
        if (x < chartArea.left - 0.5 || x > chartArea.right + 0.5) return;
        ctx.save();
        if (options.casing) {
            ctx.strokeStyle = options.casing;
            ctx.lineWidth = 4;
            ctx.lineCap = 'butt';
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, chartArea.top);
            ctx.lineTo(Math.round(x) + 0.5, chartArea.bottom);
            ctx.stroke();
        }
        ctx.strokeStyle = options.color;
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, chartArea.top);
        ctx.lineTo(Math.round(x) + 0.5, chartArea.bottom);
        ctx.stroke();
        chart.data.datasets.forEach((dataset, index) => {
            if (!chart.isDatasetVisible(index)) return;
            const points = dataset.data as { x: number; y: number | null }[];
            const point =
                typeof options.index === 'number'
                    ? points[options.index]
                    : points.find((entry) => entry.x === options.timestamp);
            if (point === undefined || point.y === null) return;
            ctx.beginPath();
            ctx.arc(x, yScale.getPixelForValue(point.y), 4, 0, Math.PI * 2);
            ctx.fillStyle = String(dataset.borderColor);
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = options.ground;
            ctx.stroke();
        });
        ctx.restore();
    },
};

/** A label's place on the axis, and the side of its line it is written on. */
interface LabelBox {
    top: number;
    bottom: number;
    below: boolean;
}

/** Two labels meet when their boxes intersect or come closer than the gap. */
function meet(a: LabelBox, b: LabelBox): boolean {
    return a.top < b.bottom + LABEL_GAP && b.top < a.bottom + LABEL_GAP;
}

/** The box of a label on one side of its line, the gap away from it. */
function sideBox(y: number, below: boolean): LabelBox {
    return below
        ? { top: y + LABEL_GAP, bottom: y + LABEL_GAP + LABEL_HEIGHT, below }
        : { top: y - LABEL_GAP - LABEL_HEIGHT, bottom: y - LABEL_GAP, below };
}

/**
 * A place for a label among the ones already settled, inside the plot, or `null` where it fits
 * nowhere. It tries its own side of the line and then the other; then each of those pulled into
 * the plot; then each moved along the axis past the labels it meets, away from the first of them,
 * and the other way when that leaves the plot.
 */
function settle(
    y: number,
    preferBelow: boolean,
    settled: LabelBox[],
    top: number,
    bottom: number,
): LabelBox | null {
    const inside = (box: LabelBox) => box.top >= top && box.bottom <= bottom;
    const free = (box: LabelBox) => !settled.some((other) => meet(box, other));
    const pulled = (box: LabelBox): LabelBox => {
        const at = Math.max(top, Math.min(box.top, bottom - LABEL_HEIGHT));
        return { top: at, bottom: at + LABEL_HEIGHT, below: box.below };
    };
    const own = sideBox(y, preferBelow);
    const other = sideBox(y, !preferBelow);
    const starts = [own, other, pulled(own), pulled(other)];
    for (const box of starts) if (inside(box) && free(box)) return box;
    const slide = (from: LabelBox, step: -1 | 1): LabelBox | null => {
        let box = from;
        for (;;) {
            const hit = settled.find((other) => meet(box, other));
            if (hit === undefined) return inside(box) ? box : null;
            const at = step < 0 ? hit.top - LABEL_GAP - LABEL_HEIGHT : hit.bottom + LABEL_GAP;
            box = { top: at, bottom: at + LABEL_HEIGHT, below: box.below };
            if (!inside(box)) return null;
        }
    };
    for (const box of starts) {
        const hit = settled.find((other) => meet(box, other));
        if (hit === undefined) continue;
        const mine = box.top + box.bottom;
        const theirs = hit.top + hit.bottom;
        const away: -1 | 1 = mine < theirs ? -1 : mine > theirs ? 1 : box.below ? 1 : -1;
        const moved = slide(box, away) ?? slide(box, away === 1 ? -1 : 1);
        if (moved !== null) return moved;
    }
    return null;
}

export const thresholdPlugin: Plugin<'line', ThresholdOptions> = {
    id: 'brixThresholds',
    beforeDatasetsDraw(chart, _args, options) {
        const lines = options.lines ?? [];
        if (lines.length === 0) return;
        const { ctx, chartArea, scales } = chart;
        const yScale = scales.y;
        if (yScale === undefined) return;
        ctx.save();
        const shown: { threshold: ThresholdLine; y: number; order: number }[] = [];
        for (const [order, threshold] of lines.entries()) {
            const y = yScale.getPixelForValue(threshold.value);
            const inside = y >= chartArea.top - 0.5 && y <= chartArea.bottom + 0.5;
            if (threshold.band !== undefined) {
                // A band is clamped to the plot: a line above a fixed domain still has its whole
                // "below" band inside it, and one outside on the band's own side has none.
                const edge = Math.min(Math.max(y, chartArea.top), chartArea.bottom);
                const top = threshold.band === 'above' ? chartArea.top : edge;
                const bottom = threshold.band === 'above' ? edge : chartArea.bottom;
                if (bottom > top) {
                    ctx.fillStyle = threshold.wash;
                    ctx.fillRect(
                        chartArea.left,
                        top,
                        chartArea.right - chartArea.left,
                        bottom - top,
                    );
                }
            }
            if (!inside) continue;
            if (options.casing) {
                ctx.strokeStyle = options.casing;
                ctx.lineWidth = 4.5;
                ctx.lineCap = 'butt';
                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.moveTo(chartArea.left, y);
                ctx.lineTo(chartArea.right, y);
                ctx.stroke();
            }
            ctx.strokeStyle = threshold.line;
            ctx.lineWidth = 1.5;
            ctx.setLineDash(threshold.dash ?? DASHED);
            ctx.beginPath();
            ctx.moveTo(chartArea.left, y);
            ctx.lineTo(chartArea.right, y);
            ctx.stroke();
            ctx.setLineDash([]);
            shown.push({ threshold, y, order });
        }
        // Every label is placed before any is written, the lower rank first and then the given
        // order, so a label of a lower rank keeps its place and the other moves or is left out.
        // The label sits on its band, the ground its contract pair is measured on; with no band it
        // sits above the line, on the bare ground. Where that side has no room for it inside the
        // plot, it goes to the other side of the line.
        const room = LABEL_GAP + LABEL_HEIGHT;
        const settled: LabelBox[] = [];
        const placed = new Map<number, LabelBox>();
        const ranked = [...shown].sort(
            (a, b) => a.threshold.rank - b.threshold.rank || a.order - b.order,
        );
        for (const { threshold, y, order } of ranked) {
            let below = threshold.band === 'below';
            if (below && y + room > chartArea.bottom) below = false;
            else if (!below && y - room < chartArea.top) below = true;
            const box = settle(y, below, settled, chartArea.top, chartArea.bottom);
            if (box === null) continue;
            settled.push(box);
            placed.set(order, box);
        }
        for (const { threshold, order } of shown) {
            const box = placed.get(order);
            if (box === undefined) continue;
            if (options.casing) {
                ctx.font = labelFont(chart);
                // The plate: the ground under the label, 3px past its text on each side, and the
                // band over it where the label sits on its band, so the label keeps its ground.
                const width = ctx.measureText(threshold.label).width;
                const left = chartArea.right - LABEL_GAP - width - PLATE_PAD;
                const top = box.top - 1;
                const plateWidth = width + 2 * PLATE_PAD;
                ctx.fillStyle = options.casing;
                ctx.fillRect(left, top, plateWidth, box.bottom - top);
                if (threshold.band !== undefined && box.below === (threshold.band === 'below')) {
                    ctx.fillStyle = threshold.wash;
                    ctx.fillRect(left, top, plateWidth, box.bottom - top);
                }
            }
            ctx.fillStyle = threshold.ink;
            ctx.font = labelFont(chart);
            ctx.textAlign = 'right';
            ctx.textBaseline = box.below ? 'top' : 'bottom';
            ctx.fillText(
                threshold.label,
                chartArea.right - LABEL_GAP,
                box.below ? box.top : box.bottom,
            );
        }
        ctx.restore();
    },
};

/** How far a label's plate reaches past its text on each side. */
const PLATE_PAD = 3;
/** The casing's width under a 2px series line, and how far past the plot it may reach. */
const CASING_WIDTH = 5;
const CASING_REACH = CASING_WIDTH / 2;

/**
 * The casing of a series line while an area is shown: its path stroked 5px in the ground just
 * before the line itself, broken at its gaps, so the line reads against the ground its entry
 * measures and where two lines cross the later one cuts the earlier. chart.js draws the datasets
 * last first, so each casing lands under its own line and over the lines drawn before it. chart.js
 * clips a dataset only after this hook, so the casing clips itself, to the plot grown by half its
 * width. Only a line dataset is cased: the combo chart draws bars in the same chart, and every
 * one of its lines is cased (CC-8 A).
 */
export const casingPlugin: Plugin<'line', CasingOptions> = {
    id: 'brixCasing',
    beforeDatasetDraw(chart, { index, meta }, options) {
        // A combo chart's bars are datasets too, and a bar is never cased.
        if (!options.color || meta.type !== 'line' || !chart.isDatasetVisible(index)) return;
        const points = meta.data as unknown as { x: number; y: number; skip?: boolean }[];
        const values = (chart.data.datasets[index]?.data ?? []) as { y?: number | null }[];
        const { ctx, chartArea } = chart;
        ctx.save();
        ctx.beginPath();
        ctx.rect(
            chartArea.left - CASING_REACH,
            chartArea.top - CASING_REACH,
            chartArea.right - chartArea.left + CASING_WIDTH,
            chartArea.bottom - chartArea.top + CASING_WIDTH,
        );
        ctx.clip();
        ctx.strokeStyle = options.color;
        ctx.lineWidth = CASING_WIDTH;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.setLineDash([]);
        ctx.beginPath();
        let open = false;
        points.forEach((point, at) => {
            if (point.skip || values[at]?.y === null) {
                open = false;
                return;
            }
            if (open) ctx.lineTo(point.x, point.y);
            else ctx.moveTo(point.x, point.y);
            open = true;
        });
        ctx.stroke();
        ctx.restore();
    },
};

/** One series' range as the plugin draws it: a low and a high per timestamp, and its wash. */
export interface RangeBand {
    /** The x of every place, in epoch ms. */
    x: number[];
    low: (number | null)[];
    high: (number | null)[];
    /** The fill, the series role at 14% (`washOf(colour, 0.14)`). */
    wash: string;
}

/** The range bands of the shown series, in order; none while no shown series has a range. */
export interface RangeOptions {
    bands: RangeBand[];
}

/**
 * The places a band runs over: runs of two or more consecutive places that have both a low and a
 * high. A gap in either ends the run, and a place alone between gaps takes no band.
 */
export function rangeRuns(low: (number | null)[], high: (number | null)[]): number[][] {
    const runs: number[][] = [];
    let run: number[] = [];
    const length = Math.max(low.length, high.length);
    for (let at = 0; at < length; at++) {
        const both = typeof low[at] === 'number' && typeof high[at] === 'number';
        if (both) {
            run.push(at);
            continue;
        }
        if (run.length > 1) runs.push(run);
        run = [];
    }
    if (run.length > 1) runs.push(run);
    return runs;
}

/**
 * The range band of a series: the shape between its low and its high, along the high and back
 * along the low, filled in its wash before anything else is drawn, so it sits under the grid as an
 * area does. It is clipped to the plot, so a fixed `yDomain` cuts it at the plot's edge. A low
 * above its high at a place is drawn between the two all the same.
 */
export const rangePlugin: Plugin<'line', RangeOptions> = {
    id: 'brixRange',
    beforeDraw(chart, _args, options) {
        const bands = options.bands ?? [];
        if (bands.length === 0) return;
        const { ctx, chartArea, scales } = chart;
        const xScale = scales.x;
        const yScale = scales.y;
        if (xScale === undefined || yScale === undefined) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(
            chartArea.left,
            chartArea.top,
            chartArea.right - chartArea.left,
            chartArea.bottom - chartArea.top,
        );
        ctx.clip();
        for (const band of bands) {
            const runs = rangeRuns(band.low, band.high);
            if (runs.length === 0) continue;
            ctx.fillStyle = band.wash;
            ctx.beginPath();
            for (const run of runs) {
                run.forEach((at, step) => {
                    const x = xScale.getPixelForValue(band.x[at]!);
                    const y = yScale.getPixelForValue(band.high[at]!);
                    if (step === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                });
                for (let step = run.length - 1; step >= 0; step--) {
                    const at = run[step]!;
                    ctx.lineTo(
                        xScale.getPixelForValue(band.x[at]!),
                        yScale.getPixelForValue(band.low[at]!),
                    );
                }
                ctx.closePath();
            }
            ctx.fill();
        }
        ctx.restore();
    },
};

/** A colour the canvas can paint (`#rrggbb`) at a share of its strength, for a band's fill. */
export function washOf(hex: string, share: number): string {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
    if (match === null) return hex;
    const [r, g, b] = match.slice(1, 4).map((part) => parseInt(part, 16));
    return `rgba(${r}, ${g}, ${b}, ${share})`;
}
