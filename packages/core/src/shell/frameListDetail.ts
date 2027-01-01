/**
 * What the list-detail frames of both component packages compute without a framework: the list
 * pane's named sizes, the range a resizable list's width is held to, and the separator's keys.
 * The separator's keys and drag serve the inspector frame too, whose resized pane is at the end
 * (`side`). It lives here so that the Vue and React packages hold one copy, and touches neither
 * `window` nor `document`.
 */

/** Which edge of the frame the pane a separator resizes sits at: the list's start, an inspector's end. */
export type FrameSeparatorSide = 'start' | 'end';

/** The list pane's named widths, in CSS pixels. Frozen. */
export const FRAME_LIST_SIZES: Readonly<{ sm: 280; md: 340; lg: 400 }> = Object.freeze({
    sm: 280,
    md: 340,
    lg: 400,
} as const);

/** One of the names in `FRAME_LIST_SIZES`. */
export type FrameListSize = keyof typeof FRAME_LIST_SIZES;

/** The narrowest a resizable list is drawn, in CSS pixels. */
export const FRAME_LIST_MIN_WIDTH = 240;

/** The widest a resizable list is drawn, in CSS pixels. */
export const FRAME_LIST_MAX_WIDTH = 480;

/** The width a resizable list always leaves the detail pane, in CSS pixels. */
export const FRAME_DETAIL_MIN_WIDTH = 360;

/** How far one separator arrow key press moves the list, in CSS pixels. */
export const FRAME_LIST_STEP = 16;

/** How far one separator arrow key press moves the list with Shift held, in CSS pixels. */
export const FRAME_LIST_STEP_LARGE = 64;

/** The range a resizable list's width is held to. */
export interface FrameListBounds {
    min: number;
    max: number;
}

/**
 * The range a resizable list's width is held to in a frame `frameWidth` pixels wide:
 * `FRAME_LIST_MIN_WIDTH` to `FRAME_LIST_MAX_WIDTH`, and never so wide that the detail drops under
 * `FRAME_DETAIL_MIN_WIDTH`. Where the frame is narrower than both minimums together the list keeps
 * its minimum and `max` equals `min`: the list stays usable and the detail takes what is left. A
 * width that is not known yet (the server, a first render before any measuring) leaves the upper
 * bound at `FRAME_LIST_MAX_WIDTH`.
 */
export function frameListBounds(frameWidth?: number): FrameListBounds {
    const room =
        frameWidth !== undefined && Number.isFinite(frameWidth)
            ? frameWidth - FRAME_DETAIL_MIN_WIDTH
            : FRAME_LIST_MAX_WIDTH;
    const max = Math.max(FRAME_LIST_MIN_WIDTH, Math.min(FRAME_LIST_MAX_WIDTH, Math.floor(room)));
    return { min: FRAME_LIST_MIN_WIDTH, max };
}

/**
 * `width` held into `frameListBounds(frameWidth)` and rounded to a whole pixel. A width that is not
 * a number (`NaN`, `undefined` read as one) is the minimum.
 */
export function clampFrameListWidth(width: number, frameWidth?: number): number {
    const { min, max } = frameListBounds(frameWidth);
    if (!Number.isFinite(width)) return min;
    return Math.min(max, Math.max(min, Math.round(width)));
}

/** A separator key press, as the frame reads it off a keyboard event. */
export interface FrameSeparatorKey {
    key: string;
    shiftKey?: boolean;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
}

/**
 * The pane's width after a key press on the separator, or `null` for a key the separator does not
 * take. ArrowLeft and ArrowRight move it `FRAME_LIST_STEP` pixels, `FRAME_LIST_STEP_LARGE` with
 * Shift, following the reading direction: the arrow that points away from the pane widens it. A
 * list is at the start (`side` `'start'`, the default), so ArrowRight widens it in a left-to-right
 * page and ArrowLeft in a right-to-left one; an inspector's panel is at the end (`'end'`), so the
 * same arrows narrow it there. Home
 * goes to the minimum and End to the maximum. The result is clamped, so at either end a further
 * press answers the same width: the separator clamps, it never wraps. A key pressed with Alt,
 * Ctrl or Meta is the browser's (Alt with ArrowLeft goes back in the history), so it answers
 * `null` too; Shift is the large step.
 */
export function frameSeparatorStep(
    press: FrameSeparatorKey,
    width: number,
    bounds: FrameListBounds,
    direction: 'ltr' | 'rtl' = 'ltr',
    side: FrameSeparatorSide = 'start',
): number | null {
    if (press.altKey || press.ctrlKey || press.metaKey) return null;
    const hold = (next: number): number => Math.min(bounds.max, Math.max(bounds.min, next));
    const step = press.shiftKey ? FRAME_LIST_STEP_LARGE : FRAME_LIST_STEP;
    // The arrow that points to the right widens a start pane in a left-to-right page; each of a
    // right-to-left page and an end pane turns that round once.
    const rightWidens = (direction === 'rtl') === (side === 'end');
    const widen = rightWidens ? 'ArrowRight' : 'ArrowLeft';
    const narrow = rightWidens ? 'ArrowLeft' : 'ArrowRight';
    if (press.key === widen) return hold(width + step);
    if (press.key === narrow) return hold(width - step);
    if (press.key === 'Home') return bounds.min;
    if (press.key === 'End') return bounds.max;
    return null;
}

/**
 * The pane's width while a pointer drags the separator: the width it had when the drag began,
 * moved by the pointer's horizontal travel `dx` in the reading direction, clamped. A pane at the
 * end (`side` `'end'`) grows as the pointer travels towards the start.
 */
export function frameSeparatorDrag(
    startWidth: number,
    dx: number,
    bounds: FrameListBounds,
    direction: 'ltr' | 'rtl' = 'ltr',
    side: FrameSeparatorSide = 'start',
): number {
    const rightWidens = (direction === 'rtl') === (side === 'end');
    const next = startWidth + (rightWidens ? dx : -dx);
    return Math.min(bounds.max, Math.max(bounds.min, Math.round(next)));
}
