/**
 * What the inspector frames of both component packages compute without a framework: the panel's
 * named sizes and the range a resizable panel's width is held to. The separator's keys and drag
 * are the list-detail frame's (`frameSeparatorStep`, `frameSeparatorDrag`), with `side` `'end'`.
 * It lives here so that the Vue and React packages hold one copy, and touches neither `window` nor
 * `document`.
 */

/** The panel's named widths, in CSS pixels. Frozen. */
export const FRAME_INSPECTOR_SIZES: Readonly<{ sm: 320; md: 380; lg: 440 }> = Object.freeze({
    sm: 320,
    md: 380,
    lg: 440,
} as const);

/** One of the names in `FRAME_INSPECTOR_SIZES`. */
export type FrameInspectorSize = keyof typeof FRAME_INSPECTOR_SIZES;

/** The narrowest a resizable panel is drawn, in CSS pixels. */
export const FRAME_INSPECTOR_MIN_WIDTH = 280;

/** The widest a resizable panel is drawn, in CSS pixels. */
export const FRAME_INSPECTOR_MAX_WIDTH = 560;

/** The width a resizable panel always leaves the main region, in CSS pixels. */
export const FRAME_INSPECTOR_MAIN_MIN_WIDTH = 360;

/** The range a resizable panel's width is held to. */
export interface FrameInspectorBounds {
    min: number;
    max: number;
}

/**
 * The range a resizable panel's width is held to in a frame `frameWidth` pixels wide:
 * `FRAME_INSPECTOR_MIN_WIDTH` to `FRAME_INSPECTOR_MAX_WIDTH`, and never so wide that the main
 * region drops under `FRAME_INSPECTOR_MAIN_MIN_WIDTH`. Where the frame is narrower than both
 * minimums together the panel keeps its minimum and `max` equals `min`. A width that is not known
 * yet (the server, a first render before any measuring) leaves the upper bound at
 * `FRAME_INSPECTOR_MAX_WIDTH`.
 */
export function frameInspectorBounds(frameWidth?: number): FrameInspectorBounds {
    const room =
        frameWidth !== undefined && Number.isFinite(frameWidth)
            ? frameWidth - FRAME_INSPECTOR_MAIN_MIN_WIDTH
            : FRAME_INSPECTOR_MAX_WIDTH;
    const max = Math.max(
        FRAME_INSPECTOR_MIN_WIDTH,
        Math.min(FRAME_INSPECTOR_MAX_WIDTH, Math.floor(room)),
    );
    return { min: FRAME_INSPECTOR_MIN_WIDTH, max };
}

/**
 * `width` held into `frameInspectorBounds(frameWidth)` and rounded to a whole pixel. A width that
 * is not a number (`NaN`, `undefined` read as one) is the minimum.
 */
export function clampFrameInspectorWidth(width: number, frameWidth?: number): number {
    const { min, max } = frameInspectorBounds(frameWidth);
    if (!Number.isFinite(width)) return min;
    return Math.min(max, Math.max(min, Math.round(width)));
}
