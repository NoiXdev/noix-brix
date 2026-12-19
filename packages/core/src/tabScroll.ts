/**
 * Where a scrolling tab bar has to be scrolled to so that its active tab is fully visible. It is
 * the geometry only, so the Vue and React packages hold one copy, and it touches neither `window`
 * nor `document`: each package measures its own list and trigger and does the scrolling.
 */

/**
 * The room kept between the trigger and the list's edge, in CSS pixels: the focus ring's 2px gap
 * plus its 2px width, so a trigger brought into view is brought in with its ring.
 */
export const TAB_SCROLL_INSET = 4;

/** A box's horizontal extent in one coordinate space, left edge first. */
export interface TabScrollSpan {
    left: number;
    right: number;
}

/** What `tabScrollTarget` reads. Both spans are in the same space (the viewport, say). */
export interface TabScrollInput {
    /** The list's visible box. */
    list: TabScrollSpan;
    /** The active trigger's box. */
    trigger: TabScrollSpan;
    /** The list's current `scrollLeft`. */
    scrollLeft: number;
    /** The list's `scrollWidth`. */
    scrollWidth: number;
    /** The list's `clientWidth`. */
    clientWidth: number;
    /** Whether the list is laid out right to left, where `scrollLeft` is 0 or negative. */
    rtl: boolean;
    /** Room kept at the edge the trigger is brought to; `TAB_SCROLL_INSET` when absent. */
    inset?: number;
}

/**
 * The `scrollLeft` that shows the trigger whole by the least distance, or `null` when nothing has
 * to move: the list does not overflow, the trigger is already inside the visible box (less the
 * inset), or the move would be lost to the scroll range.
 *
 * The distance is the trigger's overhang past the nearer edge, taken as a physical move, so the
 * same sum serves both directions; only the range the result is held to differs (`0` to the
 * overflow in a left-to-right list, minus the overflow to `0` in a right-to-left one). A trigger
 * wider than the box shows its start edge, the left one in a left-to-right list.
 */
export function tabScrollTarget(input: TabScrollInput): number | null {
    const { list, trigger, scrollLeft, scrollWidth, clientWidth, rtl } = input;
    const overflow = scrollWidth - clientWidth;
    if (!(overflow > 0)) return null;
    const inset = Math.max(0, input.inset ?? TAB_SCROLL_INSET);
    const from = list.left + inset;
    const to = list.right - inset;
    let delta = 0;
    if (trigger.right - trigger.left > to - from) {
        delta = rtl ? trigger.right - to : trigger.left - from;
    } else if (trigger.left < from) {
        delta = trigger.left - from;
    } else if (trigger.right > to) {
        delta = trigger.right - to;
    } else {
        return null;
    }
    const min = rtl ? -overflow : 0;
    const max = rtl ? 0 : overflow;
    const target = Math.min(max, Math.max(min, scrollLeft + delta));
    return Math.abs(target - scrollLeft) < 0.5 ? null : target;
}
