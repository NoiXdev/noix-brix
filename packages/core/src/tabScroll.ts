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

/**
 * Brings the active tab of a scrolling bar into view by scrolling the tab list itself, never an
 * ancestor and never the page (`scrollIntoView` would move both). `bar` is the element around the
 * list (`data-slot="tabs-bar"`); nothing happens where it is `null`, where it holds no list (the
 * menu button), or where the active trigger is already whole inside it. `jump` scrolls at once,
 * and otherwise the move is smooth unless the person asked for reduced motion.
 *
 * A list that measures no width yet (a hidden parent) cannot be placed: it is observed until it
 * has a size, placed once with a jump, and let go, so a later resize never moves what a person
 * scrolled. Where `ResizeObserver` is missing nothing is observed. Returns the function that stops
 * that watching, to call when the bar unmounts or a newer call replaces this one.
 *
 * The move is measured against the list's own box, so a CSS transform on an ancestor (a scale
 * animation) makes it fall short by that scale.
 */
export function scrollActiveTab(bar: HTMLElement | null, jump: boolean): () => void {
    const list = bar?.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    if (!list) return () => {};
    if (list.clientWidth === 0 && typeof ResizeObserver === 'function') {
        let done = false;
        const watcher = new ResizeObserver(() => {
            if (done || list.clientWidth === 0) return;
            done = true;
            watcher.disconnect();
            placeActive(list, true);
        });
        watcher.observe(list);
        return () => watcher.disconnect();
    }
    placeActive(list, jump);
    return () => {};
}

function placeActive(list: HTMLElement, jump: boolean): void {
    const active = list.querySelector<HTMLElement>(
        '[data-slot="tabs-trigger"][data-state="active"]',
    );
    if (!active) return;
    const box = list.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    const target = tabScrollTarget({
        list: { left: box.left, right: box.right },
        trigger: { left: tab.left, right: tab.right },
        scrollLeft: list.scrollLeft,
        scrollWidth: list.scrollWidth,
        clientWidth: list.clientWidth,
        rtl: getComputedStyle(list).direction === 'rtl',
    });
    if (target === null) return;
    const calm =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (jump || calm || typeof list.scrollTo !== 'function') list.scrollLeft = target;
    else list.scrollTo({ left: target, behavior: 'smooth' });
}
