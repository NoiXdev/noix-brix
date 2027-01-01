import { afterEach, describe, expect, it, vi } from 'vitest';
import { TAB_SCROLL_INSET, scrollActiveTab, tabScrollTarget } from './tabScroll';

/** A 300px list at x 100 holding 800px of tabs. */
const base = { list: { left: 100, right: 400 }, scrollWidth: 800, clientWidth: 300 };

describe('tabScrollTarget', () => {
    it('keeps the ring room as the inset', () => {
        expect(TAB_SCROLL_INSET).toBe(4);
    });

    it('does nothing when the list does not overflow', () => {
        expect(
            tabScrollTarget({
                list: { left: 0, right: 300 },
                trigger: { left: 500, right: 600 },
                scrollLeft: 0,
                scrollWidth: 300,
                clientWidth: 300,
                rtl: false,
            }),
        ).toBeNull();
    });

    it('does nothing for a trigger already inside the box', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 150, right: 250 },
                scrollLeft: 0,
                rtl: false,
            }),
        ).toBeNull();
    });

    it('brings a trigger past the end in by the least distance, with its ring room', () => {
        // Trigger ends 120px past the box's right edge; 4px of room is kept.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 420, right: 520 },
                scrollLeft: 0,
                rtl: false,
            }),
        ).toBe(124);
    });

    it('brings a trigger before the start in', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 60, right: 160 },
                scrollLeft: 300,
                rtl: false,
            }),
        ).toBe(300 - 44);
    });

    it('clamps to the scroll range, so the first tab shows the list start', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 90, right: 190 },
                scrollLeft: 5,
                rtl: false,
            }),
        ).toBe(0);
    });

    it('clamps a move at the far end to the overflow', () => {
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 390, right: 490 },
                scrollLeft: 450,
                rtl: false,
            }),
        ).toBe(500);
    });

    it('holds a right-to-left list to minus the overflow through zero', () => {
        // Scrolled to the start (0); the trigger hangs 120px past the left edge.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: -20, right: 80 },
                scrollLeft: 0,
                rtl: true,
            }),
        ).toBe(-124);
        // Nothing past the far end: -500 is the limit.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: -5000, right: -4900 },
                scrollLeft: 0,
                rtl: true,
            }),
        ).toBe(-500);
        // A trigger beyond the start edge scrolls back toward 0, never past it.
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: 390, right: 490 },
                scrollLeft: -50,
                rtl: true,
            }),
        ).toBe(0);
    });

    it('shows the start edge of a trigger wider than the box', () => {
        const wide = { left: 500, right: 1000 };
        expect(tabScrollTarget({ ...base, trigger: wide, scrollLeft: 0, rtl: false })).toBe(396);
        expect(
            tabScrollTarget({
                ...base,
                trigger: { left: -600, right: -100 },
                scrollLeft: 0,
                rtl: true,
            }),
        ).toBe(-496);
    });

    it('takes an inset of its own, and none when it is 0', () => {
        const input = { ...base, trigger: { left: 420, right: 520 }, scrollLeft: 0, rtl: false };
        expect(tabScrollTarget({ ...input, inset: 0 })).toBe(120);
        expect(tabScrollTarget({ ...input, inset: 10 })).toBe(130);
    });
});

/** A bar of five 100px triggers in a 300px list at x 100; the fourth is active. */
function bar(dir: 'ltr' | 'rtl' = 'ltr', active = 3) {
    const root = document.createElement('div');
    const list = document.createElement('div');
    list.dataset.slot = 'tabs-list';
    list.dir = dir;
    for (let i = 0; i < 5; i++) {
        const t = document.createElement('button');
        t.dataset.slot = 'tabs-trigger';
        t.dataset.state = i === active ? 'active' : 'inactive';
        list.append(t);
    }
    root.append(list);
    document.body.append(root);
    return { root, list };
}

let width = 300;
function stubLayout(list: HTMLElement, rtl = false) {
    Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => 500 });
    Object.defineProperty(list, 'clientWidth', { configurable: true, get: () => width });
    list.getBoundingClientRect = () => ({ left: 100, right: 400 }) as DOMRect;
    Array.from(list.children).forEach((child, i) => {
        // LTR: trigger i starts at i*100 in the content. RTL: the first trigger is at the right.
        (child as HTMLElement).getBoundingClientRect = () => {
            const left = rtl
                ? 400 - (i + 1) * 100 - list.scrollLeft
                : 100 + i * 100 - list.scrollLeft;
            return { left, right: left + 100 } as DOMRect;
        };
    });
}

afterEach(() => {
    document.body.innerHTML = '';
    width = 300;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('scrollActiveTab', () => {
    it('sets the list scrollLeft for a jump, leaving the page alone', () => {
        const { root, list } = bar();
        stubLayout(list);
        const into = vi.fn();
        Element.prototype.scrollIntoView = into;
        scrollActiveTab(root, true);
        expect(list.scrollLeft).toBe(104);
        expect(into).not.toHaveBeenCalled();
        delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    });

    it('scrolls smoothly unless reduced motion is asked for', () => {
        const { root, list } = bar();
        stubLayout(list);
        const to = vi.fn();
        list.scrollTo = to as unknown as HTMLElement['scrollTo'];
        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        scrollActiveTab(root, false);
        expect(to).toHaveBeenCalledWith({ left: 104, behavior: 'smooth' });
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        scrollActiveTab(root, false);
        expect(to).toHaveBeenCalledTimes(1);
        expect(list.scrollLeft).toBe(104);
    });

    it('does nothing for no bar, a bar with no list or no active trigger', () => {
        expect(() => scrollActiveTab(null, true)).not.toThrow();
        expect(() => scrollActiveTab(document.createElement('div'), true)).not.toThrow();
        const { root, list } = bar('ltr', -1);
        stubLayout(list);
        scrollActiveTab(root, true);
        expect(list.scrollLeft).toBe(0);
    });

    it('reads a right-to-left list and scrolls toward a negative scrollLeft', () => {
        const { root, list } = bar('rtl');
        stubLayout(list, true);
        vi.spyOn(window, 'getComputedStyle').mockReturnValue({ direction: 'rtl' } as never);
        scrollActiveTab(root, true);
        expect(list.scrollLeft).toBe(-104);
    });

    it('places a list when its width goes from nothing to something, each time, and never on a resize', () => {
        const callbacks: Array<() => void> = [];
        const disconnect = vi.fn();
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(cb: () => void) {
                    callbacks.push(cb);
                }
                observe() {}
                disconnect() {
                    disconnect();
                }
            },
        );
        const { root, list } = bar();
        stubLayout(list);
        width = 0;
        scrollActiveTab(root, true);
        callbacks[0]!();
        expect(list.scrollLeft).toBe(0);
        width = 300;
        callbacks[0]!();
        expect(list.scrollLeft).toBe(104);
        // A person scrolls and the list is resized: nothing moves it.
        list.scrollLeft = 20;
        width = 280;
        callbacks[0]!();
        expect(list.scrollLeft).toBe(20);
        // Hidden again, the engine drops the position; shown, the tab is placed again.
        width = 0;
        list.scrollLeft = 0;
        callbacks[0]!();
        width = 300;
        callbacks[0]!();
        expect(list.scrollLeft).toBe(104);
        expect(disconnect).not.toHaveBeenCalled();
    });

    it('stops watching when told to, and copes without ResizeObserver', () => {
        const disconnect = vi.fn();
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                disconnect() {
                    disconnect();
                }
            },
        );
        const { root, list } = bar();
        stubLayout(list);
        scrollActiveTab(root, true)();
        expect(disconnect).toHaveBeenCalledTimes(1);
        vi.stubGlobal('ResizeObserver', undefined);
        expect(() => scrollActiveTab(root, true)()).not.toThrow();
    });
});
