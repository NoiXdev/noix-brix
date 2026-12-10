import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { provideUiLabels } from '../../labels';
import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
} from '../rich-editor/contentRules';
import Prose from './Prose.vue';

/** A `ResizeObserver` that records what it watches and reports when told to. */
class FakeResizeObserver {
    static last: FakeResizeObserver | undefined;
    readonly watched = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.last = this;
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
    report(target: Element) {
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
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
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

function draw(
    props: Record<string, unknown> = {},
    content: () => unknown = () => h('p', 'Collects on Friday.'),
    attrs: Record<string, unknown> = {},
) {
    const wrapper = mount(Prose, {
        props: props as never,
        attrs,
        slots: { default: content as never },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const classesOf = (wrapper: VueWrapper) =>
    new Set((wrapper.attributes('class') ?? '').split(/\s+/));

/** The editor's three rules written with a physical side, which Prose draws logically. */
const LOGICAL: Record<string, string> = {
    '[&_:is(ul,ol)]:pl-5': '[&_:is(ul,ol)]:ps-5',
    '[&_blockquote]:border-l-2': '[&_blockquote]:border-s-2',
    '[&_blockquote]:pl-3': '[&_blockquote]:ps-3',
};

/** A mutation observer reports after the current task's microtasks. */
const mutationsRead = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Prose', () => {
    it('keeps the content’s own structure: a div with the slot, no role and no landmark', () => {
        const wrapper = draw({}, () => [h('h2', 'Customer note'), h('p', 'Collects on Friday.')]);
        expect(wrapper.element.tagName).toBe('DIV');
        expect(wrapper.attributes('data-slot')).toBe('prose');
        expect(wrapper.attributes('role')).toBeUndefined();
        expect(wrapper.html()).toContain('<h2>Customer note</h2>');
        expect(wrapper.html()).toContain('<p>Collects on Friday.</p>');
    });

    it('draws the editor’s rules, the three with a side in their logical spelling', () => {
        const classes = classesOf(draw());
        for (const rule of [RICH_CONTENT_RULES, RICH_MENTION_RULES, RICH_IMAGE_RULES]
            .join(' ')
            .split(' ')) {
            const drawn = LOGICAL[rule] ?? rule;
            expect(classes.has(drawn), drawn).toBe(true);
        }
        for (const physical of Object.keys(LOGICAL)) expect(classes.has(physical)).toBe(false);
    });

    it('draws its own additions: a fourth heading, a code block, a table box and its focus stop', () => {
        const classes = classesOf(draw());
        for (const rule of [
            'text-foreground',
            'max-w-[72ch]',
            'wrap-break-word',
            '[&_h4]:text-sm',
            '[&_pre]:bg-code-surface',
            '[&_pre]:text-code-foreground',
            '[&_pre]:overflow-x-auto',
            '[&_pre_code]:bg-transparent',
            '[&_[data-slot=prose-table]]:overflow-x-auto',
            '[&_[data-slot=prose-table]]:ring-border',
            '[&_th]:bg-muted',
            '[&_th]:text-start',
            '[&_td]:border-t',
            "[&_[data-level='2']]:text-lg",
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-2',
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-offset-2',
        ]) {
            expect(classes.has(rule), rule).toBe(true);
        }
    });

    it('merges a consumer’s class and lets attributes fall through to the root', () => {
        const wrapper = draw({ class: 'max-w-none' }, undefined, { id: 'stand-readme' });
        const classes = classesOf(wrapper);
        expect(classes.has('max-w-none')).toBe(true);
        expect(classes.has('max-w-[72ch]')).toBe(false);
        expect(wrapper.attributes('id')).toBe('stand-readme');
    });

    it('offsets without replacing', async () => {
        const wrapper = draw({ headingOffset: 1 }, () => [
            h('h1', 'Wheel truing stand'),
            h('h3', 'Setting up'),
        ]);
        await flushPromises();
        const h1 = wrapper.get('h1');
        expect(h1.attributes('aria-level')).toBe('2');
        expect(h1.attributes('data-level')).toBe('2');
        expect(wrapper.get('h3').attributes('aria-level')).toBe('4');
    });

    it('caps the level at six, and follows a change of the offset', async () => {
        const wrapper = draw({ headingOffset: 5 }, () => h('h3', 'Gauge'));
        await flushPromises();
        expect(wrapper.get('h3').attributes('aria-level')).toBe('6');
        await wrapper.setProps({ headingOffset: 0 } as never);
        expect(wrapper.get('h3').attributes('aria-level')).toBeUndefined();
        expect(wrapper.get('h3').attributes('data-level')).toBeUndefined();
    });

    it('puts a table in a scroll box and makes it a named stop when it overflows', async () => {
        const wrapper = draw({}, () =>
            h('table', [h('caption', 'Spoke tension'), h('tbody', [h('tr', [h('td', '700c')])])]),
        );
        await flushPromises();
        const box = wrapper.get('[data-slot="prose-table"]').element;
        expect(box.firstElementChild?.tagName).toBe('TABLE');
        widths(box, 900, 320);
        FakeResizeObserver.last?.report(box);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Spoke tension');
    });

    it('drops the stop when it fits', async () => {
        const wrapper = draw({}, () => h('pre', [h('code', 'stand set --gauge 1.0 --rim 700c')]));
        await flushPromises();
        const pre = wrapper.get('pre').element;
        widths(pre, 600, 300);
        FakeResizeObserver.last?.report(pre);
        expect(pre.getAttribute('aria-label')).toBe('Code');
        widths(pre, 300, 300);
        FakeResizeObserver.last?.report(pre);
        expect(pre.hasAttribute('tabindex')).toBe(false);
        expect(pre.hasAttribute('role')).toBe(false);
    });

    it('takes the names from the label contract', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ proseTable: 'Tabelle', proseCode: 'Quelltext' });
                return () =>
                    h(Prose, null, {
                        default: () => [
                            h('pre', 'stand zero'),
                            h('table', [h('tr', [h('td', 'Rim')])]),
                        ],
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        const pre = wrapper.get('pre').element;
        const box = wrapper.get('[data-slot="prose-table"]').element;
        for (const block of [pre, box]) {
            widths(block, 600, 300);
            FakeResizeObserver.last?.report(block);
        }
        expect(pre.getAttribute('aria-label')).toBe('Quelltext');
        expect(box.getAttribute('aria-label')).toBe('Tabelle');
    });

    it('takes stored HTML through v-html, and reads it again when it changes', async () => {
        const html = ref('<h1>Wheel truing stand</h1>');
        const offset = ref(1);
        // What `<Prose v-html="html" :heading-offset="offset" />` compiles to.
        const Host = defineComponent({
            setup: () => () => h(Prose, { innerHTML: html.value, headingOffset: offset.value }),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        expect(wrapper.get('h1').attributes('aria-level')).toBe('2');

        offset.value = 2;
        await nextTick();
        expect(wrapper.get('h1').attributes('aria-level')).toBe('3');

        html.value = '<h2>Tension</h2><table><tr><td>700c</td></tr></table>';
        await nextTick();
        await mutationsRead();
        expect(wrapper.get('h2').attributes('aria-level')).toBe('4');
        expect(wrapper.find('[data-slot="prose-table"] table').exists()).toBe(true);
    });

    it('stops reading the content once unmounted', async () => {
        const wrapper = draw({ headingOffset: 1 });
        await flushPromises();
        const root = wrapper.element as HTMLElement;
        wrapper.unmount();
        mounted.splice(mounted.indexOf(wrapper), 1);
        document.body.append(root);
        root.innerHTML = '<h1>Stand</h1>';
        await mutationsRead();
        expect(root.querySelector('h1')?.hasAttribute('aria-level')).toBe(false);
    });

    it('renders its content on a server, where there is no document, and writes nothing', async () => {
        vi.stubGlobal('document', undefined);
        const markup = await renderToString(
            createSSRApp({
                render: () =>
                    h(
                        Prose,
                        { headingOffset: 1 },
                        { default: () => h('h1', 'Wheel truing stand') },
                    ),
            }),
        );
        expect(markup).toContain('data-slot="prose"');
        expect(markup).toContain('<h1>Wheel truing stand</h1>');
        expect(markup).not.toContain('aria-level');
    });
});
