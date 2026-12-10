import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import ProseTable from './ProseTable.vue';

/** A `ResizeObserver` that records what it watches and reports when told to. */
class FakeResizeObserver {
    static all: FakeResizeObserver[] = [];
    readonly watched = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.all.push(this);
    }
    observe(target: Element) {
        this.watched.add(target);
    }
    unobserve(target: Element) {
        this.watched.delete(target);
    }
    disconnect() {
        this.watched.clear();
    }
}

function report(target: Element): void {
    for (const observer of FakeResizeObserver.all) {
        if (!observer.watched.has(target)) continue;
        (observer as unknown as { callback: ResizeObserverCallback }).callback(
            [{ target } as ResizeObserverEntry],
            observer as unknown as ResizeObserver,
        );
    }
}

/** jsdom lays nothing out: a block's widths are set by hand. */
function widths(element: Element, scroll: number, client: number): void {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
}

const mounted: VueWrapper[] = [];
beforeEach(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    FakeResizeObserver.all = [];
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const table = () => h('table', [h('tbody', [h('tr', [h('td', '700c')])])]);

describe('ProseTable', () => {
    it('is the scroll box around the table it is given, and moves nothing', () => {
        const wrapper = mount(ProseTable, { slots: { default: table }, attachTo: document.body });
        mounted.push(wrapper);
        expect(wrapper.element.tagName).toBe('DIV');
        expect(wrapper.attributes('data-slot')).toBe('prose-table');
        expect(wrapper.element.firstElementChild?.tagName).toBe('TABLE');
        expect(wrapper.attributes('tabindex')).toBeUndefined();
        expect(wrapper.attributes('role')).toBeUndefined();
    });

    it('lets attributes and a class fall through to the box', () => {
        const wrapper = mount(ProseTable, {
            slots: { default: table },
            attrs: { id: 'tension', class: 'my-6' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        expect(wrapper.attributes('id')).toBe('tension');
        expect(wrapper.classes()).toContain('my-6');
    });

    it('is a named stop while the table overflows, and none once it fits', async () => {
        const wrapper = mount(ProseTable, { slots: { default: table }, attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        const box = wrapper.element;
        widths(box, 900, 320);
        report(wrapper.get('table').element);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Table');
        widths(box, 320, 320);
        report(box);
        expect(box.hasAttribute('tabindex')).toBe(false);
        expect(box.hasAttribute('aria-label')).toBe(false);
    });

    it('takes its name from the label contract, and follows a change of it', async () => {
        const names = ref({ proseTable: 'Tabelle' });
        const Host = defineComponent({
            setup() {
                provideUiLabels(names);
                return () => h(ProseTable, null, table);
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        const box = wrapper.get('[data-slot="prose-table"]').element;
        widths(box, 900, 320);
        report(box);
        expect(box.getAttribute('aria-label')).toBe('Tabelle');
        names.value = { proseTable: 'Übersicht' };
        await nextTick();
        expect(box.getAttribute('aria-label')).toBe('Übersicht');
    });

    it('stops reading once unmounted', async () => {
        const wrapper = mount(ProseTable, { slots: { default: table }, attachTo: document.body });
        await flushPromises();
        const observer = FakeResizeObserver.all.find((each) => each.watched.has(wrapper.element));
        expect(observer).toBeDefined();
        wrapper.unmount();
        expect(observer?.watched.size).toBe(0);
    });
});
