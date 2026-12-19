import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import Tabs from './Tabs.vue';
import type { TabItem } from './tabItem';

const items: TabItem[] = ['work', 'checks', 'alerts', 'waiting', 'history'].map((value) => ({
    value,
    label: value,
}));

/** The list is 300px wide at x 100 and holds five triggers of 100px: 500px of tabs. */
const LIST_LEFT = 100;
const LIST_WIDTH = 300;
const TRIGGER_WIDTH = 100;

const mounted: VueWrapper[] = [];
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

function mountTabs(props: Record<string, unknown> = {}) {
    const wrapper = mount(Tabs, {
        props: { items, modelValue: 'work', listLabel: 'Job sections', ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const list = (wrapper: VueWrapper) => wrapper.get('[data-slot="tabs-list"]').element as HTMLElement;

/** Whether the active trigger lies inside the list's visible box. */
function activeInside(wrapper: VueWrapper): boolean {
    const box = list(wrapper).getBoundingClientRect();
    const tab = wrapper
        .get('[data-slot="tabs-trigger"][data-state="active"]')
        .element.getBoundingClientRect();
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
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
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
        const wrapper = mountTabs({ modelValue: 'history' });
        expect(list(wrapper).scrollLeft).toBe(200);
        expect(activeInside(wrapper)).toBe(true);
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('moves by the least distance, with the ring room', () => {
        const wrapper = mountTabs({ modelValue: 'waiting' });
        expect(list(wrapper).scrollLeft).toBe(104);
        expect(activeInside(wrapper)).toBe(true);
    });

    it('leaves a bar whose active tab is already visible where it is', () => {
        const wrapper = mountTabs({ modelValue: 'checks' });
        expect(list(wrapper).scrollLeft).toBe(0);
    });

    it('scrolls smoothly to a changed value, by the list and not the page', async () => {
        stubMatchMedia(false);
        const scrollTo = vi.fn(function (this: HTMLElement, options: ScrollToOptions) {
            this.scrollLeft = options.left ?? 0;
        });
        HTMLElement.prototype.scrollTo = scrollTo as unknown as HTMLElement['scrollTo'];
        const wrapper = mountTabs();
        await wrapper.setProps({ modelValue: 'history' });
        await nextTick();
        expect(scrollTo).toHaveBeenCalledWith({ left: 200, behavior: 'smooth' });
        expect(activeInside(wrapper)).toBe(true);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('jumps instead when reduced motion is asked for', async () => {
        stubMatchMedia(true);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const wrapper = mountTabs();
        await wrapper.setProps({ modelValue: 'history' });
        await nextTick();
        expect(scrollTo).not.toHaveBeenCalled();
        expect(list(wrapper).scrollLeft).toBe(200);
        await wrapper.setProps({ modelValue: 'work' });
        await nextTick();
        expect(list(wrapper).scrollLeft).toBe(0);
    });

    it('does nothing when the bar does not overflow', () => {
        vi.restoreAllMocks();
        stubLayout(300);
        const wrapper = mountTabs({ modelValue: 'history' });
        expect(list(wrapper).scrollLeft).toBe(0);
    });

    it('does nothing with overflow="wrap"', () => {
        const wrapper = mountTabs({ modelValue: 'history', overflow: 'wrap' });
        expect(list(wrapper).scrollLeft).toBe(0);
    });

    it('does nothing while the bar is drawn as the menu button, then jumps when the bar returns', async () => {
        const media = stubMatchMedia(false, false);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const wrapper = mountTabs({ modelValue: 'history', overflow: 'menu' });
        await nextTick();
        expect(wrapper.find('[data-slot="tabs-list"]').exists()).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
        expect(scrollIntoView).not.toHaveBeenCalled();
        media.setWide(true);
        await nextTick();
        await nextTick();
        expect(list(wrapper).scrollLeft).toBe(200);
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('scrolls a right-to-left bar toward a negative scrollLeft', () => {
        rtl = true;
        vi.spyOn(window, 'getComputedStyle').mockReturnValue({ direction: 'rtl' } as never);
        const wrapper = mountTabs({ modelValue: 'waiting' });
        expect(list(wrapper).scrollLeft).toBe(-104);
        expect(activeInside(wrapper)).toBe(true);
    });

    it('leaves a tab the browser already scrolled to after an arrow key', async () => {
        stubMatchMedia(false);
        const scrollTo = vi.fn();
        HTMLElement.prototype.scrollTo = scrollTo;
        const wrapper = mountTabs({ modelValue: 'alerts' });
        list(wrapper).scrollLeft = 104;
        const alerts = wrapper.get('[data-testid="tab-alerts"]').element as HTMLElement;
        alerts.focus();
        await wrapper.get('[data-testid="tab-alerts"]').trigger('keydown', { key: 'ArrowRight' });
        // The browser's own scroll to the newly focused tab, with the list's scroll padding.
        await wrapper.setProps({ modelValue: 'waiting' });
        await nextTick();
        expect(scrollTo).not.toHaveBeenCalled();
        expect(list(wrapper).scrollLeft).toBe(104);
    });

    it('places a bar again when its list goes from no width to a width, and never on a resize', async () => {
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
        const wrapper = mountTabs({ modelValue: 'history' });
        const fire = () => callbacks[callbacks.length - 1]!();
        expect(list(wrapper).scrollLeft).toBe(0);
        listWidth = LIST_WIDTH;
        fire();
        expect(list(wrapper).scrollLeft).toBe(200);
        // A person scrolls, the list is resized: nothing moves it back.
        list(wrapper).scrollLeft = 20;
        listWidth = 280;
        fire();
        expect(list(wrapper).scrollLeft).toBe(20);
        // Hidden again, the engine drops the position; shown, the tab is placed again.
        listWidth = 0;
        list(wrapper).scrollLeft = 0;
        fire();
        listWidth = LIST_WIDTH;
        fire();
        expect(list(wrapper).scrollLeft).toBe(200);
    });

    it('scrolls when the variant or overflow turns the bar into a scrolling one', async () => {
        stubMatchMedia(true);
        const wrapper = mountTabs({ modelValue: 'history', overflow: 'wrap' });
        expect(list(wrapper).scrollLeft).toBe(0);
        await wrapper.setProps({ overflow: 'scroll' });
        await nextTick();
        expect(list(wrapper).scrollLeft).toBe(200);
    });

    it('scrolls a links bar the same way', () => {
        const linked = items.map((item) => ({ ...item, to: `/${item.value}` }));
        const wrapper = mountTabs({ items: linked, kind: 'links', modelValue: 'history' });
        expect(list(wrapper).scrollLeft).toBe(200);
    });
});
