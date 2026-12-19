import { tabScrollTarget } from '@noix-dev/brix-core';

/**
 * Brings the active tab of a scrolling bar into view by scrolling the tab list itself, never an
 * ancestor and never the page (`scrollIntoView` would move both). `bar` is the element around the
 * list; nothing happens where the list does not overflow, where it is not drawn (the menu button),
 * or where the active trigger is already whole inside it. `jump` scrolls at once, and otherwise
 * the move is smooth unless the person asked for reduced motion.
 */
export function scrollActiveTab(bar: HTMLElement | null, jump: boolean): void {
    const list = bar?.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    const active = list?.querySelector<HTMLElement>(
        '[data-slot="tabs-trigger"][data-state="active"]',
    );
    if (!list || !active) return;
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
