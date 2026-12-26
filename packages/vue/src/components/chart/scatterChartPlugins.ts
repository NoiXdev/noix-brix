import type { Plugin } from 'chart.js';
import { seriesShapePath, type SeriesShape } from '@noix-dev/brix-core';

/** One mark the scatter plugin draws, in the data's own units. */
export interface ScatterMark {
    /** The mark's dataset and its point in it, as the chart's data holds them. */
    dataset: number;
    index: number;
    x: number;
    y: number;
    /** The series' role, read for the canvas. */
    colour: string;
    /** A plain point's shape; a bubble is always a circle. */
    shape: SeriesShape;
    /** A bubble's radius in CSS pixels; `null` for a plain point. */
    radius: number | null;
}

/**
 * What the plugin paints, read at every draw from the component that owns the chart, never from
 * chart.js's options: a held point that changes repaints the canvas (`chart.draw()`) without an
 * update, and no mark passes through chart.js's option resolver.
 */
export interface ScatterPaint {
    marks: ScatterMark[];
    /** The ground, read for the canvas: every point's casing and every bubble's tint over it. */
    ground: string;
    /** The ring's colour, `--ring` read for the canvas. */
    ring: string;
    /** The mark the keys or the pointer hold, its place in `marks`; `null` for none. */
    active: number | null;
    /** A plain point's size, the radius of its shape. */
    size: number;
}

/** The ring round a plain point, and how far outside a bubble's edge it is drawn. */
export const SCATTER_RING_RADIUS = 7.5;
export const SCATTER_RING_GAP = 3;

/** A hex colour mixed over a hex ground at `share`, as one opaque hex: a wash in gamma sRGB. */
export function mixOver(hex: string, ground: string, share: number): string {
    const parse = (value: string) => {
        const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(value);
        return match === null ? null : match.slice(1, 4).map((part) => parseInt(part, 16));
    };
    const ink = parse(hex);
    const base = parse(ground);
    if (ink === null || base === null) return hex;
    return `#${ink
        .map((channel, at) => Math.round(channel * share + base[at]! * (1 - share)))
        .map((channel) => channel.toString(16).padStart(2, '0'))
        .join('')}`;
}

/** The plot's area on the canvas, as chart.js lays it out. */
export interface PlotArea {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** What a mark's place is asked of: the chart's scales and its plot area. */
export interface PixelChart {
    scales: { [key: string]: { getPixelForValue(value: number): number } | undefined };
    chartArea: PlotArea;
}

/** How far past the plot area's edge a mark's centre may fall and still count as inside it. */
const AREA_SLACK = 0.5;

/**
 * Where a mark is on the canvas, or `null` while the chart has no scales and when its centre is
 * outside the plot area (a point beyond a given `xDomain` or `yDomain`), which is not drawn.
 */
export function markPixel(chart: PixelChart, mark: ScatterMark): { x: number; y: number } | null {
    const x = chart.scales.x?.getPixelForValue(mark.x);
    const y = chart.scales.y?.getPixelForValue(mark.y);
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) {
        return null;
    }
    const area = chart.chartArea;
    if (
        x < area.left - AREA_SLACK ||
        x > area.right + AREA_SLACK ||
        y < area.top - AREA_SLACK ||
        y > area.bottom + AREA_SLACK
    ) {
        return null;
    }
    return { x, y };
}

/** The drawn mark nearest a canvas pixel, its place in `marks`; `-1` when none is drawn. */
export function nearestMark(
    chart: PixelChart,
    marks: readonly ScatterMark[],
    x: number,
    y: number,
): number {
    let best = -1;
    let gap = Infinity;
    marks.forEach((mark, at) => {
        const place = markPixel(chart, mark);
        if (place === null) return;
        const distance = Math.hypot(place.x - x, place.y - y);
        if (distance < gap) {
            gap = distance;
            best = at;
        }
    });
    return best;
}

/** The marks in the order they are painted: the largest bubble first, so none hides a smaller. */
export function paintOrder(marks: readonly ScatterMark[]): number[] {
    return marks
        .map((mark, at) => ({ at, radius: mark.radius ?? 0 }))
        .sort((a, b) => b.radius - a.radius || a.at - b.at)
        .map((entry) => entry.at);
}

/** The plugin of one chart, with what it paints. */
export type ScatterPlugin = Plugin<'scatter'> & { paint: () => ScatterPaint | null };

/**
 * Builds the plugin for one chart. It draws every point itself, from core's `seriesShapePath`, so
 * the canvas draws the same five shapes as the legend's swatches: a filled shape inside a 1px
 * casing of the ground, the cross stroked 2.2px over a casing 2px wider. A bubble is its 10% tint
 * over the ground inside a 1.5px edge in its role, the largest first. Every mark is clipped to the
 * plot area, as chart.js clips a dataset it draws. The held mark takes a 2px ring of `--ring`,
 * drawn last and outside the clip, round a mark whose centre is inside the area only. chart.js
 * draws no point of its own (every dataset's radius is 0); it lays out the scales.
 *
 * `read` gives what to paint at each draw, and the plugin hands it back as `paint`. A shape's
 * path is built once per shape and size, at the origin, and moved to each point.
 */
export function createScatterPlugin(read: () => ScatterPaint | null): ScatterPlugin {
    const paths = new Map<string, { path: Path2D; stroked: boolean }>();
    const tints = new Map<string, string>();
    const shapeAt = (shape: SeriesShape, size: number) => {
        const key = `${shape}:${size}`;
        let entry = paths.get(key);
        if (entry === undefined) {
            const { d, stroked } = seriesShapePath(shape, 0, 0, size);
            entry = { path: new Path2D(d), stroked };
            paths.set(key, entry);
        }
        return entry;
    };
    const tintOf = (colour: string, ground: string) => {
        const key = `${colour}|${ground}`;
        let tint = tints.get(key);
        if (tint === undefined) {
            tint = mixOver(colour, ground, 0.1);
            tints.set(key, tint);
        }
        return tint;
    };
    return {
        id: 'brixScatter',
        paint: read,
        afterDatasetsDraw(chart) {
            const paint = read();
            if (paint === null || typeof Path2D === 'undefined') return;
            const { ctx, chartArea: area } = chart;
            ctx.save();
            ctx.beginPath();
            ctx.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
            ctx.clip();
            ctx.setLineDash([]);
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            for (const at of paintOrder(paint.marks)) {
                const mark = paint.marks[at]!;
                if (!chart.isDatasetVisible(mark.dataset)) continue;
                const place = markPixel(chart, mark);
                if (place === null) continue;
                if (mark.radius !== null) {
                    ctx.beginPath();
                    ctx.arc(place.x, place.y, mark.radius, 0, Math.PI * 2);
                    ctx.fillStyle = tintOf(mark.colour, paint.ground);
                    ctx.fill();
                    ctx.strokeStyle = mark.colour;
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                    continue;
                }
                const { path, stroked } = shapeAt(mark.shape, paint.size);
                ctx.translate(place.x, place.y);
                if (stroked) {
                    ctx.strokeStyle = paint.ground;
                    ctx.lineWidth = 4.2;
                    ctx.stroke(path);
                    ctx.strokeStyle = mark.colour;
                    ctx.lineWidth = 2.2;
                    ctx.stroke(path);
                } else {
                    ctx.fillStyle = mark.colour;
                    ctx.fill(path);
                    ctx.strokeStyle = paint.ground;
                    ctx.lineWidth = 1;
                    ctx.stroke(path);
                }
                ctx.translate(-place.x, -place.y);
            }
            ctx.restore();
            const held = paint.active === null ? undefined : paint.marks[paint.active];
            const place =
                held && chart.isDatasetVisible(held.dataset) ? markPixel(chart, held) : null;
            if (held && place) {
                ctx.save();
                ctx.beginPath();
                const radius =
                    held.radius === null ? SCATTER_RING_RADIUS : held.radius + SCATTER_RING_GAP;
                ctx.arc(place.x, place.y, radius, 0, Math.PI * 2);
                ctx.strokeStyle = paint.ring;
                ctx.lineWidth = 2;
                ctx.setLineDash([]);
                ctx.stroke();
                ctx.restore();
            }
        },
    };
}
