import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Tabs } from './Tabs';
import type { TabItem } from './tabItem';

installDomShims();

const items: TabItem[] = ['work', 'checks', 'alerts', 'waiting', 'history'].map((value) => ({
    value,
    label: value,
}));

/** The list is 300px wide at x 100 and holds five triggers of 100px: 500px of tabs. */
const LIST_LEFT = 100;
const LIST_WIDTH = 300;
const TRIGGER_WIDTH = 100;

let scrollIntoView: ReturnType<typeof vi.fn>;
/** What a test changes about the stand-in layout: the list's width and its direction. */
let listWidth = LIST_WIDTH;
let rtl = false;

/** jsdom has no layout: answer the measurements the way a 300px list holding 500px of tabs would. */
function stubLayout(contentWidth = 500) {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.slot === 'tabs-list' ? contentWidth : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.slot === 'tabs-list' ? listWidth : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        const rect = (left: number, width: number) =>
            ({ left, right: left + width, width, top: 0, bottom: 0, height: 0 }) as DOMRect;
        if (this.dataset.slot === 'tabs-list') return rect(LIST_LEFT, LIST_WIDTH);
        if (this.dataset.slot === 'tabs-trigger') {
            const list = this.parentElement as HTMLElement;
            const index = Array.from(list.children).indexOf(this);
            const start = rtl
                ? LIST_LEFT + LIST_WIDTH - (index + 1) * TRIGGER_WIDTH
                : LIST_LEFT + index * TRIGGER_WIDTH;
            return rect(start - list.scrollLeft, TRIGGER_WIDTH);
        }
        return rect(0, 0);
    });
}

/**
 * A stand-in for window.matchMedia: the reduced-motion query answers `calm`, every other (the
 * breakpoint) answers `wide`, which `setWide` changes and announces.
 */
function stubMatchMedia(calm: boolean, wide: boolean = calm) {
    let isWide = wide;
    const listeners = new Set<(event: { matches: boolean }) => void>();
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            get matches() {
                return media.includes('prefers-reduced-motion') ? calm : isWide;
            },
            media,
            onchange: null,
            addEventListener: (_: string, listener: (event: { matches: boolean }) => void) =>
                listeners.add(listener),
            removeEventListener: (_: string, listener: (event: { matches: boolean }) => void) =>
                listeners.delete(listener),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
    return {
        setWide(next: boolean) {
            isWide = next;
            listeners.forEach((listener) => listener({ matches: next }));
        },
    };
}

function renderTabs(props: Record<string, unknown> = {}) {
    const view = render(<Tabs items={items} value="work" listLabel="Job sections" {...props} />);
    return {
        ...view,
        rerenderWith: (next: Record<string, unknown>) =>
            view.rerender(<Tabs items={items} value="work" listLabel="Job sections" {...next} />),
    };
}

const list = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('[data-slot="tabs-list"]') as HTMLElement;

/** Whether the active trigger lies inside the list's visible box. */
function activeInside(container: HTMLElement): boolean {
    const box = list(container).getBoundingClientRect();
    const active = container.querySelector<HTMLElement>(
        '[data-slot="tabs-trigger"][data-state="active"]',
    ) as HTMLElement;
    const tab = active.getBoundingClientRect();
    return tab.left >= box.left && tab.right <= box.right;
}

const realScrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');
const realScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
function restore(target: object, name: string, original: PropertyDescriptor | undefined) {
    if (original) Object.defineProperty(target, name, original);
    else delete (target as Record<string, unknown>)[name];
}

beforeEach(() => {
    listWidth = LIST_WIDTH;
    rtl = false;
    stubLayout();
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView as unknown as Element['scrollIntoView'];
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    restore(HTMLElement.prototype, 'scrollTo', realScrollTo);
    restore(Element.prototype, 'scrollIntoView', realScrollIntoView);
});

describe('Tabs, the active tab in view', () => {
    it('starts an overflowing bar on its active tab, scrolled at once', () => {
        stubMatchMedia(false);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const { container } = renderTabs({ value: 'history' });
        expect(list(container).scrollLeft).toBe(200);
        expect(activeInside(container)).toBe(true);
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('moves by the least distance, with the ring room', () => {
        const { container } = renderTabs({ value: 'waiting' });
        expect(list(container).scrollLeft).toBe(104);
        expect(activeInside(container)).toBe(true);
    });

    it('leaves a bar whose active tab is already visible where it is', () => {
        const { container } = renderTabs({ value: 'checks' });
        expect(list(container).scrollLeft).toBe(0);
    });

    it('scrolls smoothly to a changed value, by the list and not the page', () => {
        stubMatchMedia(false);
        const scrollTo = vi.fn(function (this: HTMLElement, options: ScrollToOptions) {
            this.scrollLeft = options.left ?? 0;
        });
        HTMLElement.prototype.scrollTo = scrollTo as unknown as HTMLElement['scrollTo'];
        const { container, rerenderWith } = renderTabs();
        act(() => rerenderWith({ value: 'history' }));
        expect(scrollTo).toHaveBeenCalledWith({ left: 200, behavior: 'smooth' });
        expect(activeInside(container)).toBe(true);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('jumps instead when reduced motion is asked for', () => {
        stubMatchMedia(true);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const { container, rerenderWith } = renderTabs();
        act(() => rerenderWith({ value: 'history' }));
        expect(scrollTo).not.toHaveBeenCalled();
        expect(list(container).scrollLeft).toBe(200);
        act(() => rerenderWith({ value: 'work' }));
        expect(list(container).scrollLeft).toBe(0);
    });

    it('does nothing when the bar does not overflow', () => {
        vi.restoreAllMocks();
        stubLayout(300);
        const { container } = renderTabs({ value: 'history' });
        expect(list(container).scrollLeft).toBe(0);
    });

    it('does nothing with overflow="wrap"', () => {
        const { container } = renderTabs({ value: 'history', overflow: 'wrap' });
        expect(list(container).scrollLeft).toBe(0);
    });

    it('does nothing while the bar is drawn as the menu button, then jumps when the bar returns', () => {
        const media = stubMatchMedia(false, false);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const { container } = renderTabs({ value: 'history', overflow: 'menu' });
        expect(container.querySelector('[data-slot="tabs-list"]')).toBeNull();
        expect(scrollTo).not.toHaveBeenCalled();
        expect(scrollIntoView).not.toHaveBeenCalled();
        act(() => media.setWide(true));
        expect(list(container).scrollLeft).toBe(200);
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('scrolls a right-to-left bar toward a negative scrollLeft', () => {
        rtl = true;
        vi.spyOn(window, 'getComputedStyle').mockReturnValue({ direction: 'rtl' } as never);
        const { container } = renderTabs({ value: 'waiting' });
        expect(list(container).scrollLeft).toBe(-104);
        expect(activeInside(container)).toBe(true);
    });

    it('leaves a tab the browser already scrolled to after an arrow key', () => {
        stubMatchMedia(false);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const { container, rerenderWith } = renderTabs({ value: 'alerts' });
        list(container).scrollLeft = 104;
        const alerts = container.querySelector<HTMLElement>('[data-testid="tab-alerts"]')!;
        alerts.focus();
        fireEvent.keyDown(alerts, { key: 'ArrowRight' });
        // The browser's own scroll to the newly focused tab, with the list's scroll padding.
        act(() => rerenderWith({ value: 'waiting' }));
        expect(scrollTo).not.toHaveBeenCalled();
        expect(list(container).scrollLeft).toBe(104);
    });

    it('places a bar again when its list goes from no width to a width, and never on a resize', () => {
        const callbacks: Array<() => void> = [];
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: () => void) {
                    callbacks.push(callback);
                }
                observe() {}
                disconnect() {}
            },
        );
        listWidth = 0;
        const { container } = renderTabs({ value: 'history' });
        const fire = () => callbacks[callbacks.length - 1]!();
        expect(list(container).scrollLeft).toBe(0);
        listWidth = LIST_WIDTH;
        fire();
        expect(list(container).scrollLeft).toBe(200);
        // A person scrolls, the list is resized: nothing moves it back.
        list(container).scrollLeft = 20;
        listWidth = 280;
        fire();
        expect(list(container).scrollLeft).toBe(20);
        // Hidden again, the engine drops the position; shown, the tab is placed again.
        listWidth = 0;
        list(container).scrollLeft = 0;
        fire();
        listWidth = LIST_WIDTH;
        fire();
        expect(list(container).scrollLeft).toBe(200);
    });

    it('scrolls when the variant or overflow turns the bar into a scrolling one', () => {
        stubMatchMedia(true);
        const { container, rerenderWith } = renderTabs({ value: 'history', overflow: 'wrap' });
        expect(list(container).scrollLeft).toBe(0);
        act(() => rerenderWith({ value: 'history', overflow: 'scroll' }));
        expect(list(container).scrollLeft).toBe(200);
    });

    it('scrolls a links bar the same way', () => {
        const linked = items.map((item) => ({ ...item, to: `/${item.value}` }));
        const { container } = renderTabs({ items: linked, kind: 'links', value: 'history' });
        expect(list(container).scrollLeft).toBe(200);
    });
});
