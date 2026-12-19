import { act, cleanup, render } from '@testing-library/react';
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
        return this.dataset.slot === 'tabs-list' ? LIST_WIDTH : 0;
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
            return rect(LIST_LEFT + index * TRIGGER_WIDTH - list.scrollLeft, TRIGGER_WIDTH);
        }
        return rect(0, 0);
    });
}

function stubMatchMedia(matches: boolean) {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches,
            media,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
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

beforeEach(() => {
    stubLayout();
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView as unknown as Element['scrollIntoView'];
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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

    it('does nothing while the bar is drawn as the menu button', () => {
        stubMatchMedia(false);
        const { container } = renderTabs({ value: 'history', overflow: 'menu' });
        expect(container.querySelector('[data-slot="tabs-list"]')).toBeNull();
    });

    it('scrolls a links bar the same way', () => {
        const linked = items.map((item) => ({ ...item, to: `/${item.value}` }));
        const { container } = renderTabs({ items: linked, kind: 'links', value: 'history' });
        expect(list(container).scrollLeft).toBe(200);
    });
});
