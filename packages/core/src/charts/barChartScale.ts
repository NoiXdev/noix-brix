import { chartMarkKey } from './chartMarks';
import type { ChartMarkAction, ChartMarkKeyEvent } from './chartMarks';

/**
 * What the bar-shaped chart kinds share (stage 25c: the box plot, the histogram, the funnel and the
 * waterfall), framework-free and deterministic, so a server and a client draw the same marks: a
 * value axis of round steps, an estimate of a label's width that never measures text, and the keys
 * of a list of marks laid along one axis.
 */

/** The width a bar-shaped chart is laid out at before its box is measured, and on a server. */
export const BAR_CHART_WIDTH = 640;
/** Under this width the funnel and the waterfall draw their phone layout (F-3 A, V). */
export const BAR_CHART_NARROW = 480;

/**
 * The smallest round step at or above `raw`: 1, 2, 2.5 or 5 times a power of ten. A step that is
 * not a finite number above 0 reads as 1.
 */
export function roundStep(raw: number): number {
    if (!Number.isFinite(raw) || raw <= 0) return 1;
    const power = 10 ** Math.floor(Math.log10(raw));
    for (const factor of [1, 2, 2.5, 5, 10]) {
        const step = factor * power;
        // A rounding error in the power must not lift an exact step to the next one.
        if (step >= raw * (1 - 1e-12)) return tidy(step);
    }
    return tidy(10 * power);
}

/** A sum of steps written as the decimal it is meant to be, not its binary neighbour. */
function tidy(value: number): number {
    return Number(value.toPrecision(12));
}

/** A value axis: its ends, its round step and the ticks from one end to the other. */
export interface ChartValueScale {
    min: number;
    max: number;
    step: number;
    ticks: number[];
}

/**
 * A value axis over `low` to `high` in about `count` round steps (`roundStep`), its ends on a step.
 * It holds 0 unless `zero` is false, which a chart that encodes position rather than length asks
 * (the box plot). With nothing between the ends, the axis runs from the value to one step past
 * it; values that are not finite read as 0. `whole` keeps the step a whole number, for counts.
 */
export function chartValueScale(
    low: number,
    high: number,
    count = 4,
    whole = false,
    zero = true,
): ChartValueScale {
    const lowest = Number.isFinite(low) ? low : 0;
    const highest = Number.isFinite(high) ? high : 0;
    let from = zero ? Math.min(0, lowest) : Math.min(lowest, highest);
    let to = zero ? Math.max(0, highest) : Math.max(lowest, highest);
    if (to === from) to = from + 1;
    const raw = roundStep((to - from) / Math.max(1, Math.floor(count)));
    const step = whole ? Math.max(1, Math.ceil(raw)) : raw;
    from = tidy(Math.floor(from / step + 1e-9) * step);
    to = tidy(Math.ceil(to / step - 1e-9) * step);
    const ticks: number[] = [];
    for (let at = 0; tidy(from + at * step) <= to; at += 1) ticks.push(tidy(from + at * step));
    return { min: from, max: to, step, ticks };
}

/** Where a value falls between two ends of a scale, as a share from 0 to 1. */
export function scaleShare(scale: Pick<ChartValueScale, 'min' | 'max'>, value: number): number {
    const span = scale.max - scale.min;
    return span === 0 ? 0 : (value - scale.min) / span;
}

/**
 * An estimate of a label's width in pixels at a font size, from its length, never a measurement,
 * so a server and a client agree: a character is taken at 0.6 of the size.
 */
export function labelWidth(text: string, size = 11): number {
    return Math.ceil(text.length * size * 0.6);
}

/** A glyph about a full em wide: East Asian wide and fullwidth forms, and emoji. */
const WIDE_GLYPH =
    /[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]|[\u{20000}-\u{3fffd}]|\p{Extended_Pictographic}/u;
/** A strong right-to-left character: Hebrew, Arabic, Syriac, Thaana, N'Ko and their forms. */
const STRONG_RTL =
    /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]|[\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
const STRONG = /\p{L}/u;

/** The text's user-perceived characters, by `Intl.Segmenter` where it exists, else code points. */
function graphemes(text: string): string[] {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
        const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
        return Array.from(segmenter.segment(text), (part) => part.segment);
    }
    return Array.from(text);
}

/** Whether the text's first strong character reads right to left. */
function startsRtl(text: string): boolean {
    for (const char of text) {
        if (STRONG_RTL.test(char)) return true;
        if (STRONG.test(char)) return false;
    }
    return false;
}

/**
 * A label kept to one line of `width` by an estimate from its characters, never a measurement, so
 * a server and a client cut it alike: a character is taken at `labelWidth`'s 0.6 of the size, and
 * a wide one (an East Asian wide or fullwidth glyph, an emoji) at the whole size. `text` comes back
 * as it is when it fits, and otherwise cut short with an ellipsis, between user-perceived
 * characters (`Intl.Segmenter` where it exists), so no accent, flag or joined emoji is split. A
 * cut label whose first strong character reads right to left is isolated (U+2067 to U+2069), so
 * its ellipsis sits at its reading end inside a left-to-right drawing too. The full label belongs
 * in the mark's name, the readout and the table, never only here.
 */
export function fitLabel(text: string, width: number, size = 11): string {
    const parts = graphemes(text);
    // In tenths of the size, so the sums stay whole numbers.
    const tenths = (part: string): number => (WIDE_GLYPH.test(part) ? 10 : 6);
    const room = width * 10;
    if (parts.reduce((sum, part) => sum + tenths(part), 0) * size <= room) return text;
    let used = 6; // the ellipsis
    let kept = 0;
    while (kept < parts.length && (used + tenths(parts[kept]!)) * size <= room) {
        used += tenths(parts[kept]!);
        kept += 1;
    }
    const cut = `${parts.slice(0, kept).join('').trimEnd()}\u2026`;
    return startsRtl(text) ? `\u2067${cut}\u2069` : cut;
}

/**
 * A label broken into at most `lines` lines that fit `width` by the estimate (`labelWidth`), at its
 * spaces; what is left past the last line stays on it. A word longer than the width keeps a line of
 * its own.
 */
export function wrapLabel(text: string, width: number, size = 11, lines = 2): string[] {
    const words = text.split(/\s+/).filter((word) => word !== '');
    const out: string[] = [];
    for (const word of words) {
        const last = out.length - 1;
        if (
            last >= 0 &&
            (out.length >= lines || labelWidth(`${out[last]} ${word}`, size) <= width)
        ) {
            out[last] = `${out[last]} ${word}`;
        } else {
            out.push(word);
        }
    }
    return out;
}

/** A place across the drawing, mirrored right to left round the drawing's middle. */
export function mirrorX(x: number, width: number, rtl: boolean): number {
    return rtl ? width - x : x;
}

/** The axis a list of marks is laid along: across, in the reading direction, or down. */
export type ChartListAxis = 'inline' | 'block';

/**
 * What a key does on a chart whose marks are a list laid along one axis (the listbox rule of
 * "Keyboard ends", stage 25, X-7 A): along `inline` (a histogram's bins, a waterfall's steps, a box
 * plot's groups) ArrowRight goes to the next mark and ArrowLeft to the one before in the reading
 * direction, so right to left ArrowLeft goes on; along `block` (a funnel's steps, a horizontal box
 * plot) ArrowDown goes on and ArrowUp back. The arrows of the other axis are the page's. Home, End,
 * Escape, Enter and Space, the clamping at the ends and the modifiers are `chartMarkKey`'s.
 */
export function chartListKey(
    event: ChartMarkKeyEvent,
    index: number,
    count: number,
    axis: ChartListAxis,
    rtl = false,
): ChartMarkAction | null {
    const next = axis === 'inline' ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';
    const back = axis === 'inline' ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
    if (event.key.startsWith('Arrow')) {
        if (event.key === next) return chartMarkKey({ ...event, key: 'ArrowRight' }, index, count);
        if (event.key === back) return chartMarkKey({ ...event, key: 'ArrowLeft' }, index, count);
        return null;
    }
    return chartMarkKey(event, index, count);
}

/** A box in a drawing's own units. */
export interface ChartBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A focus ring's box and corner, drawn past a mark (X-8 A). */
export interface ChartRing extends ChartBox {
    radius: number;
}

/** How a text is anchored at its `x`, as SVG's `text-anchor` says it, after any mirroring. */
export type ChartAnchor = 'start' | 'middle' | 'end';

/** A piece of text's place in a drawing. */
export interface ChartTextPlace {
    x: number;
    y: number;
    anchor: ChartAnchor;
}

/** A line in a drawing's own units. */
export interface ChartLine {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
}

/** A tick of a value axis: its value, where its number is written and its grid line. */
export interface ChartTick extends ChartTextPlace {
    value: number;
    line: ChartLine;
}

/** A box mirrored right to left round the drawing's middle. */
export function mirrorBox<T extends ChartBox>(box: T, width: number, rtl: boolean): T {
    return rtl ? { ...box, x: width - box.x - box.width } : box;
}

/** A line mirrored right to left round the drawing's middle. */
export function mirrorLine(line: ChartLine, width: number, rtl: boolean): ChartLine {
    return rtl ? { ...line, x1: width - line.x1, x2: width - line.x2 } : line;
}

/** A text's place mirrored right to left: its `x` moves and a start or an end anchor turns over. */
export function mirrorText<T extends ChartTextPlace>(place: T, width: number, rtl: boolean): T {
    if (!rtl) return place;
    const anchor: ChartAnchor =
        place.anchor === 'start' ? 'end' : place.anchor === 'end' ? 'start' : 'middle';
    return { ...place, x: width - place.x, anchor };
}

/** A box grown by `by` on every side, with a corner. */
export function ringAround(box: ChartBox, by: number, radius: number): ChartRing {
    return {
        x: box.x - by,
        y: box.y - by,
        width: box.width + by * 2,
        height: box.height + by * 2,
        radius,
    };
}

/**
 * A formatted number with its hyphen-minus written as the minus sign (U+2212), so a chart's ticks,
 * totals and changes carry one sign for "less than zero" whichever locale formatted them.
 */
export function minusSign(text: string): string {
    return text.replace(/-(?=[\d\s\u00a0\u202f\p{Sc}]|$)/gu, '\u2212');
}

/** A number rounded to a tenth, so the drawing's attributes stay short and agree everywhere. */
export function tenth(value: number): number {
    return Math.round(value * 10) / 10;
}
