import type { Chart, Plugin } from 'chart.js';

/**
 * The two drawing plugins of the line chart, private to the family: the crosshair with its points
 * and the threshold lines with their bands and labels. Each reads its state from the chart's own
 * options (`plugins.brixCrosshair`, `plugins.brixThresholds`), which the component builds, so a
 * new crosshair position or threshold reaches the canvas as an options change and nothing here
 * keeps state. Every colour arrives as a value the canvas can paint, already read from its role.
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

/** A colour the canvas can paint (`#rrggbb`) at a share of its strength, for a band's fill. */
export function washOf(hex: string, share: number): string {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
    if (match === null) return hex;
    const [r, g, b] = match.slice(1, 4).map((part) => parseInt(part, 16));
    return `rgba(${r}, ${g}, ${b}, ${share})`;
}
