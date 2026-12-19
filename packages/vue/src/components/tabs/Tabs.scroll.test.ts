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

beforeEach(() => {
    stubLayout();
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView as unknown as Element['scrollIntoView'];
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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

    it('does nothing while the bar is drawn as the menu button', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({ modelValue: 'history', overflow: 'menu' });
        await nextTick();
        expect(wrapper.find('[data-slot="tabs-list"]').exists()).toBe(false);
    });

    it('scrolls a links bar the same way', () => {
        const linked = items.map((item) => ({ ...item, to: `/${item.value}` }));
        const wrapper = mountTabs({ items: linked, kind: 'links', modelValue: 'history' });
        expect(list(wrapper).scrollLeft).toBe(200);
    });
});
