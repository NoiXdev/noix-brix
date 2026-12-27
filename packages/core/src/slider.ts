import { createNumberFormat } from './numberFormat';

/**
 * What the `Slider` families of both component packages compute without a framework: the values
 * a slider draws, where a mark sits on its track, its step ticks, the text of a range, the rule
 * that keeps a range's two thumbs from passing each other, and which end label a marker's
 * caption covers. It lives here so that the Vue and React packages hold one copy.
 */

/** The most step ticks a slider draws; above this the ticks merge, so it draws none. */
export const SLIDER_MAX_TICKS = 21;

/** The left and right edges of a laid-out box, in the same coordinates for every box compared. */
export interface SliderSpan {
    left: number;
    right: number;
}

function clamp(value: number, min: number, max: number): number {
    if (Number.isNaN(value)) return min;
    return Math.min(max, Math.max(min, value));
}

/**
 * The values a slider draws for `value`: one number, or a range's two ends in order, each clamped
 * into `min`..`max`. A value outside the bounds is drawn at the nearer bound; the caller's value
 * is not changed by drawing it.
 */
export function sliderDrawnValues(
    value: number | readonly number[],
    min: number,
    max: number,
): number[] {
    const values = typeof value === 'number' ? [value] : [...value];
    return values.map((each) => clamp(each, min, max)).sort((a, b) => a - b);
}

/** Where `value` sits between `min` (0) and `max` (1), clamped; 0 where the bounds meet. */
export function sliderPosition(value: number, min: number, max: number): number {
    if (max <= min) return 0;
    return (clamp(value, min, max) - min) / (max - min);
}

/** The number of decimals `value` is written with, so a decimal step stays exact. */
function decimals(value: number): number {
    const text = String(value);
    const dot = text.indexOf('.');
    return dot < 0 ? 0 : text.length - dot - 1;
}

/**
 * Every stop from `min` to `max` at `step`, ends included, or none when there are more than
 * `SLIDER_MAX_TICKS` of them, when `step` is not positive or when `max` is not above `min`.
 */
export function sliderTicks(min: number, max: number, step: number): number[] {
    if (!(step > 0) || !(max > min)) return [];
    const count = Math.floor((max - min) / step + 1e-9) + 1;
    if (count > SLIDER_MAX_TICKS) return [];
    const places = Math.max(decimals(min), decimals(step));
    return Array.from({ length: count }, (_, i) => Number((min + i * step).toFixed(places)));
}

/**
 * A range's text, "from – to" with one unit and an en dash with spaces: where both formatted
 * ends finish with the same unit after a space ("10 days", "40 days"), the first loses it ("10 –
 * 40 days"). A unit is the shared end that starts with a space and holds no digit; ends that
 * share none are written whole ("1 month – 24 months").
 */
export function sliderRangeText(from: string, to: string): string {
    let shared = 0;
    while (
        shared < from.length &&
        shared < to.length &&
        from[from.length - 1 - shared] === to[to.length - 1 - shared]
    ) {
        shared += 1;
    }
    const tail = from.slice(from.length - shared);
    const unit = /\s\D*$/.exec(tail)?.[0];
    if (unit && /\S/.test(unit) && unit.length < from.length) {
        return `${from.slice(0, from.length - unit.length)} – ${to}`;
    }
    return `${from} – ${to}`;
}

/**
 * A range with thumb `index` moved to `value`, never past the other thumb: the first stops at
 * the second's value and the second at the first's, so the two can meet and never cross.
 */
export function placeRangeThumb(
    drawn: readonly [number, number],
    index: 0 | 1,
    value: number,
): [number, number] {
    const [from, to] = drawn;
    return index === 0 ? [Math.min(value, to), to] : [from, Math.max(value, from)];
}

/**
 * Which thumb of a range the slider engine moved, and to what, read from the sorted pair it asks
 * for (`requested`) and the pair drawn now. The engine sorts the pair, so a thumb moved past the
 * other comes back in the other's place: the thumb is read from the end that stayed. Once a
 * gesture holds a thumb (`held`), the engine moves that one. When the two have met, the pair goes
 * to the thumb the move travels toward: the second for a higher value, the first for a lower.
 * `undefined` where nothing moved.
 */
export function sliderRangeRequest(
    drawn: readonly [number, number],
    requested: readonly number[],
    held: 0 | 1 | undefined,
): { index: 0 | 1; value: number } | undefined {
    const [from, to] = drawn;
    const [low, high] = requested;
    if (low === undefined || high === undefined) return undefined;
    if (low === from && high === to) return undefined;
    const besides = (other: number) => (low === other ? high : low);
    if (held !== undefined) return { index: held, value: besides(drawn[held === 0 ? 1 : 0]) };
    if (from === to) {
        const value = besides(from);
        return { index: value > from ? 1 : 0, value };
    }
    const kept = (end: number) => low === end || high === end;
    if (kept(to) && !kept(from)) return { index: 0, value: besides(to) };
    if (kept(from) && !kept(to)) return { index: 1, value: besides(from) };
    return undefined;
}

/**
 * Which end label a marker's caption covers, laid out on one line: a label is covered where the
 * caption reaches within `gap` of it. Nothing is covered without a caption, for a label that is
 * not drawn, or where nothing has been laid out (every box zero wide, as on a server).
 */
export function sliderBoundsCovered(
    caption: SliderSpan | undefined,
    start: SliderSpan | undefined,
    end: SliderSpan | undefined,
    gap: number,
): { start: boolean; end: boolean } {
    if (!caption || caption.right <= caption.left) return { start: false, end: false };
    return {
        start: Boolean(start && start.right > start.left && caption.left < start.right + gap),
        end: Boolean(end && end.right > end.left && caption.right > end.left - gap),
    };
}

/** Where a marker's caption is drawn: centred under the marker, or held to an end of its row. */
export type SliderCaptionAlign = 'start' | 'center' | 'end';

/**
 * Where a marker's caption goes, read from the marker's centre, the caption's width and the row
 * it sits in, all in one horizontal coordinate: centred under the marker where that fits, held to
 * the row's left or right edge where centring would spill past it, so the caption never leaves the
 * track's width. `align` names the side logically (`start` is the right edge in a right-to-left
 * row); `span` is the caption's box once placed. Centred where nothing has been laid out.
 */
export function sliderCaptionPlace(
    centre: number,
    width: number,
    row: SliderSpan,
    rtl: boolean,
): { align: SliderCaptionAlign; span: SliderSpan } {
    const centred = { left: centre - width / 2, right: centre + width / 2 };
    if (row.right <= row.left || width <= 0) return { align: 'center', span: centred };
    if (centred.left < row.left) {
        return {
            align: rtl ? 'end' : 'start',
            span: { left: row.left, right: row.left + width },
        };
    }
    if (centred.right > row.right) {
        return {
            align: rtl ? 'start' : 'end',
            span: { left: row.right - width, right: row.right },
        };
    }
    return { align: 'center', span: centred };
}

/* ---- The number field (`editable`) ------------------------------------------------------------ */

/**
 * The fraction digits a slider's values are written with: as many as `min` or `step` has, so a
 * value the thumb can take is written exactly ("6.5" at a step of 0.5, "0.75" at 0.05).
 */
export function sliderPlaces(min: number, step: number): number {
    return Math.max(decimals(min), decimals(step));
}

/**
 * `value` as a slider's number field writes it, in `locale`'s numbers (the runtime's where
 * `locale` is left out or empty): no grouping, and at most `places` fraction digits, with no
 * trailing zeros ("4", "6.5", "6,5" in German).
 */
export function writeSliderNumber(value: number, locale: string | undefined, places: number) {
    return createNumberFormat(locale, {
        useGrouping: false,
        minimumFractionDigits: 0,
        maximumFractionDigits: places,
    }).format(value);
}

/** The decimal separator `locale` writes, "." or "," for the common ones. */
function decimalSeparator(locale: string | undefined): string {
    const part = createNumberFormat(locale, { useGrouping: false })
        .formatToParts(1.5)
        .find((each) => each.type === 'decimal');
    return part?.value ?? '.';
}

/** The direction marks a locale's numbers may carry: left-to-right, right-to-left, Arabic letter. */
const DIRECTION_MARKS = /[\u200e\u200f\u061c]/g;

/** `text` in Latin digits with an ASCII minus: `locale`'s own digits and minus mapped back. */
function latinDigits(text: string, locale: string | undefined): string {
    const format = createNumberFormat(locale, { useGrouping: false });
    let out = text;
    for (let digit = 0; digit <= 9; digit += 1) {
        const own = format.format(digit).replace(DIRECTION_MARKS, '');
        if (own !== String(digit)) out = out.split(own).join(String(digit));
    }
    const minus = format
        .formatToParts(-1)
        .find((each) => each.type === 'minusSign')
        ?.value.replace(DIRECTION_MARKS, '');
    if (minus && minus !== '-' && out.startsWith(minus)) out = `-${out.slice(minus.length)}`;
    return out.replace(/^\u2212/, '-');
}

/**
 * The number a person typed into a slider's number field, or `null` where the text is not one.
 * The text is read in `locale`'s numbers: digits (Latin, or `locale`'s own, as Arabic-Indic), an
 * optional leading minus (`-`, `−` or `locale`'s own) and at most one decimal separator,
 * `locale`'s own, with spaces and direction marks ignored, so whatever `writeSliderNumber` writes
 * is read back. A group separator makes the text not a number, so "6,5" in English is refused
 * rather than read as 65; an empty text, a unit ("6.5 bar") and anything else are not numbers
 * either.
 */
export function parseSliderNumber(text: string, locale: string | undefined): number | null {
    const trimmed = latinDigits(text.replace(DIRECTION_MARKS, '').trim(), locale);
    if (trimmed === '') return null;
    const separator = decimalSeparator(locale).replace(DIRECTION_MARKS, '');
    const escaped = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`^(-?)(\\d*)(?:${escaped}(\\d*))?$`).exec(trimmed);
    if (!match) return null;
    const [, sign, whole = '', fraction = ''] = match;
    if (whole === '' && fraction === '') return null;
    const value = Number(`${sign}${whole || '0'}.${fraction || '0'}`);
    return Number.isFinite(value) ? value : null;
}

/**
 * `value` as a thumb can take it: clamped into `min`..`max`, then rounded to the nearest step
 * from `min`, the slider engine's own rule, and written with `sliderPlaces` digits so a decimal
 * step stays exact. A value at or past an end is that end, as Home and End take a thumb there,
 * even where the step does not land on `max`. A step that is not positive leaves it unrounded.
 */
export function snapSliderValue(value: number, min: number, max: number, step: number): number {
    const top = Math.max(min, max);
    const held = clamp(value, min, top);
    if (held === min || held === top || !(step > 0)) return held;
    const places = sliderPlaces(min, step);
    const snapped = Math.round((held - min) / step) * step + min;
    return Number(clamp(Number(snapped.toFixed(places)), min, top).toFixed(places));
}

/**
 * The characters a slider's number field is sized for: the longest number the slider can take at
 * its step, a minus sign included where `min` is below zero. The field is that many `ch` wide, so
 * the width follows the field's type at every control size.
 */
export function sliderFieldChars(min: number, max: number, step: number): number {
    const places = sliderPlaces(min, step);
    const whole = (value: number) => String(Math.trunc(Math.abs(value))).length;
    return Math.max(whole(min), whole(max)) + (min < 0 ? 1 : 0) + (places > 0 ? places + 1 : 0);
}
