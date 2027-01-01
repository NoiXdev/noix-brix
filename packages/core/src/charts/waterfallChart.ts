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
    scaleShare,
    tenth,
    wrapLabel,
} from './barChartScale';
import type {
    ChartBox,
    ChartLine,
    ChartRing,
    ChartTextPlace,
    ChartTick,
    ChartValueScale,
} from './barChartScale';

/**
 * A waterfall's figures and layout (stage 25, V), framework-free and deterministic, so a server and
 * a client draw the same marks.
 */

/** How far a waterfall bar's focus ring stands past the bar (the page's V-1 drawing). */
export const WATERFALL_RING_OFFSET = 3;

/** What a waterfall step is: a change from the running total, or the running total itself. */
export type WaterfallKind = 'change' | 'total';

/** A step of a waterfall as it is drawn. */
export interface WaterfallBar {
    /** A change up, a change down (or none), or a total anchored at zero. */
    kind: 'rise' | 'fall' | 'total';
    /** Where the bar starts and ends: the level before and after a change, 0 and the level of a total. */
    from: number;
    to: number;
    /** The change, `null` for a total. */
    change: number | null;
    /** The running total after the step. */
    total: number;
}

/**
 * A waterfall's bars (V-1 A, V-2 A): each change floats from the running total, a rise when it is 0
 * or more and a fall below that; a `total` step draws the running total at that point from zero, so
 * a subtotal and the end are the same kind, and its own value is not read. `start` is the opening
 * level. A change that is not a finite number, or has none, counts as 0.
 */
export function waterfallBars(
    steps: readonly { value?: number; kind?: WaterfallKind }[],
    start = 0,
): WaterfallBar[] {
    let run = Number.isFinite(start) ? start : 0;
    return steps.map((step): WaterfallBar => {
        if (step.kind === 'total')
            return { kind: 'total', from: 0, to: run, change: null, total: run };
        const change =
            typeof step.value === 'number' && Number.isFinite(step.value) ? step.value : 0;
        const from = run;
        run += change;
        return { kind: change < 0 ? 'fall' : 'rise', from, to: run, change, total: run };
    });
}

/** A step of a waterfall as laid out. */
export interface WaterfallMark {
    /** The step's column (or row), which takes the pointer and the focus. */
    hit: ChartBox;
    bar: ChartBox;
    ring: ChartRing;
    /** The dashed line from the bar before at its level to this bar; `null` on the first. */
    link: ChartLine | null;
    /** The change or the total, with its sign and glyph, above the bar (or at the inline end). */
    value: ChartTextPlace;
    /** The step's name, on one or two lines under the bar (or one at the inline start). */
    name: ChartTextPlace & { lines: string[] };
}

/** A waterfall's layout. */
export interface WaterfallLayout {
    width: number;
    height: number;
    /** The phone's layout: a row per step, the bars running in the reading direction. */
    narrow: boolean;
    scale: ChartValueScale;
    ticks: ChartTick[];
    marks: WaterfallMark[];
}

/** What a waterfall's layout is given. */
export interface WaterfallLayoutOptions {
    /** The drawing's width; `BAR_CHART_WIDTH` when not given. */
    width?: number;
    /** Right to left: the steps run from the inline start, on the right. */
    rtl?: boolean;
    /** The opening level the axis holds as well. */
    start?: number;
    /** The steps' names and value texts, which the layout makes room for. */
    names: readonly string[];
    values: readonly string[];
    /** A tick's number as it is written on the value axis. */
    formatTick: (value: number) => string;
}

const ROW_PITCH = 36;
const ROW_BAR = 20;

/**
 * A waterfall's layout: a column per step with the value axis up its inline start, each bar from
 * its `from` to its `to` (at least 2 high, so a change of 0 still shows its level), its value above
 * it and its name under it, and a dashed line from each bar's level to the next. Under
 * `BAR_CHART_NARROW` the steps are rows, their bars running in the reading direction over an axis
 * along the foot, the name at the inline start and the value at the inline end.
 */
export function waterfallChartLayout(
    bars: readonly WaterfallBar[],
    options: WaterfallLayoutOptions,
): WaterfallLayout {
    const width = options.width ?? BAR_CHART_WIDTH;
    const rtl = options.rtl ?? false;
    const start = Number.isFinite(options.start) ? options.start! : 0;
    const levels = [start, ...bars.flatMap((bar) => [bar.from, bar.to])];
    const scale = chartValueScale(Math.min(...levels), Math.max(...levels));
    const texts = scale.ticks.map(options.formatTick);
    const count = Math.max(1, bars.length);
    if (width < BAR_CHART_NARROW) {
        const nameWidth = Math.min(
            Math.max(56, ...options.names.map((name) => labelWidth(name, 12) + 10)),
            width * 0.34,
        );
        const valueWidth = Math.min(
            Math.max(40, ...options.values.map((text) => labelWidth(text, 11.5) + 10)),
            width * 0.3,
        );
        const x0 = nameWidth;
        const x1 = width - valueWidth;
        const top = 4;
        const y1 = top + count * ROW_PITCH;
        const height = y1 + 22;
        const px = (value: number) => tenth(x0 + scaleShare(scale, value) * (x1 - x0));
        const mx = (x: number) => tenth(rtl ? width - x : x);
        const ticks = scale.ticks.map((value): ChartTick =>
            mirrorText(
                {
                    value,
                    x: px(value),
                    y: y1 + 15,
                    anchor: 'middle',
                    line: mirrorLine({ x1: px(value), y1: top, x2: px(value), y2: y1 }, width, rtl),
                },
                width,
                rtl,
            ),
        );
        const marks = bars.map((bar, index): WaterfallMark => {
            const y = top + index * ROW_PITCH;
            const low = Math.min(bar.from, bar.to);
            const span = Math.max(2, px(Math.max(bar.from, bar.to)) - px(low));
            const shape = mirrorBox(
                { x: px(low), y: y + 8, width: tenth(span), height: ROW_BAR },
                width,
                rtl,
            );
            const before = bars[index - 1];
            return {
                hit: { x: 0, y, width, height: ROW_PITCH },
                bar: shape,
                ring: ringAround(shape, WATERFALL_RING_OFFSET, 4.5),
                link: before
                    ? { x1: mx(px(before.total)), y1: y - 8, x2: mx(px(before.total)), y2: y + 8 }
                    : null,
                value: mirrorText({ x: width, y: y + 22, anchor: 'end' }, width, rtl),
                // One line at the drawn 11px, cut short with an ellipsis where the column is capped.
                name: {
                    ...mirrorText({ x: 0, y: y + 22, anchor: 'start' }, width, rtl),
                    lines: [fitLabel(options.names[index] ?? '', nameWidth - 10)],
                },
            };
        });
        return { width, height, narrow: true, scale, ticks, marks };
    }
    const x0 = Math.max(28, ...texts.map((text) => labelWidth(text) + 10));
    const x1 = width - 8;
    const slot = (x1 - x0) / count;
    const lines = options.names.map((name) => wrapLabel(name, slot - 4));
    const top = 24;
    const height = 250;
    const y1 = height - 40;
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
    const across = slot * 0.56;
    const marks = bars.map((bar, index): WaterfallMark => {
        const left = x0 + slot * index + (slot - across) / 2;
        const high = py(Math.max(bar.from, bar.to));
        const span = Math.max(2, py(Math.min(bar.from, bar.to)) - high);
        const shape = mirrorBox(
            { x: tenth(left), y: high, width: tenth(across), height: tenth(span) },
            width,
            rtl,
        );
        const before = bars[index - 1];
        const centre = tenth(left + across / 2);
        return {
            hit: mirrorBox(
                { x: tenth(x0 + slot * index), y: 0, width: tenth(slot), height },
                width,
                rtl,
            ),
            bar: shape,
            ring: ringAround(shape, WATERFALL_RING_OFFSET, 4.5),
            link: before
                ? mirrorLine(
                      {
                          x1: tenth(left - slot + across),
                          y1: py(before.total),
                          x2: tenth(left),
                          y2: py(before.total),
                      },
                      width,
                      rtl,
                  )
                : null,
            value: mirrorText({ x: centre, y: tenth(high - 6), anchor: 'middle' }, width, rtl),
            name: {
                ...mirrorText({ x: centre, y: y1 + 15, anchor: 'middle' }, width, rtl),
                lines: lines[index] ?? [''],
            },
        };
    });
    return { width, height, narrow: false, scale, ticks, marks };
}

/** The glyph a change carries beside its sign (V-1 A): ▲ for a rise, ▼ for a fall. */
export function waterfallGlyph(bar: WaterfallBar): string {
    if (bar.kind === 'total') return '';
    return bar.kind === 'fall' ? '▼' : '▲';
}

/** A change's sign as it is written: `+` for a rise (0 included), the minus sign for a fall. */
export function waterfallSign(bar: WaterfallBar): string {
    if (bar.kind === 'total') return '';
    return bar.kind === 'fall' ? '−' : '+';
}
