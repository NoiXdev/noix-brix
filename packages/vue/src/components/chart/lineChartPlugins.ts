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
    /** The dashed line's colour (`--warning` or `--destructive`). */
    line: string;
    /** The label's ink (the tone's on-wash ink). */
    ink: string;
    /** The band's fill, the line's colour at 8%. */
    wash: string;
}

export interface ThresholdOptions {
    lines: ThresholdLine[];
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

export const thresholdPlugin: Plugin<'line', ThresholdOptions> = {
    id: 'brixThresholds',
    beforeDatasetsDraw(chart, _args, options) {
        const lines = options.lines ?? [];
        if (lines.length === 0) return;
        const { ctx, chartArea, scales } = chart;
        const yScale = scales.y;
        if (yScale === undefined) return;
        ctx.save();
        for (const threshold of lines) {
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
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(chartArea.left, y);
            ctx.lineTo(chartArea.right, y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = threshold.ink;
            ctx.font = labelFont(chart);
            ctx.textAlign = 'right';
            // The label sits on its band, the ground its contract pair is measured on; with no
            // band it sits above the line, on the bare ground. Where that side has no room for it
            // inside the plot, it goes to the other side of the line.
            const room = LABEL_GAP + LABEL_HEIGHT;
            let below = threshold.band === 'below';
            if (below && y + room > chartArea.bottom) below = false;
            else if (!below && y - room < chartArea.top) below = true;
            ctx.textBaseline = below ? 'top' : 'bottom';
            ctx.fillText(
                threshold.label,
                chartArea.right - LABEL_GAP,
                below ? y + LABEL_GAP : y - LABEL_GAP,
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
