/**
 * Where a scrolling tab bar has to be scrolled to so that its active tab is fully visible, and the
 * scrolling itself. `tabScrollTarget` is the geometry alone and touches no global. `scrollActiveTab`
 * is what both component packages call: it measures a bar's list and trigger and sets the list's
 * `scrollLeft`, so it reads `getComputedStyle`, `window.matchMedia` and `ResizeObserver`, each only
 * when it is called and only where it exists, which keeps it safe to import on a server.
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
 * The list is also observed, until the returned function is called (when the bar unmounts, turns
 * into the menu button or a newer call replaces this one). When its width goes from nothing to
 * something (a hidden parent shown, a `display: none` panel opened) the active tab is placed with a
 * jump, because the engine drops a hidden box's scroll position and a person did not choose that.
 * No other resize moves anything. Where `ResizeObserver` is missing nothing is observed.
 *
 * The move is measured against the list's own box, so a CSS transform on an ancestor (a scale
 * animation) makes it fall short by that scale.
 */
export function scrollActiveTab(bar: HTMLElement | null, jump: boolean): () => void {
    const list = bar?.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    if (!list) return () => {};
    let width = list.clientWidth;
    if (width > 0) placeActive(list, jump);
    if (typeof ResizeObserver !== 'function') return () => {};
    const watcher = new ResizeObserver(() => {
        const next = list.clientWidth;
        const shown = width === 0 && next > 0;
        width = next;
        if (shown) placeActive(list, true);
    });
    watcher.observe(list);
    return () => watcher.disconnect();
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
