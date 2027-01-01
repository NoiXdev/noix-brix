import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref, type VNode } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { provideUiLabels } from '../../labels';
import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
    RICH_MERGE_FIELD_RULES,
} from './contentRules';
import Prose from './Prose.vue';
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
    report(target: Element) {
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
}

/** Reports a resize of `target` to whichever observer watches it, as the browser would. */
function report(target: Element): void {
    for (const observer of FakeResizeObserver.all) {
        if (observer.watched.has(target)) observer.report(target);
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
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:overflow-x-auto',
            '[&_pre_code]:bg-transparent',
            '[&_[data-slot=prose-table]]:overflow-x-auto',
            '[&_[data-slot=prose-table]]:ring-border',
            '[&_th]:bg-muted',
            '[&_th]:text-start',
            '[&_td]:border-t',
            // A table the editor stored holds a paragraph in every cell: no margin there.
            '[&_:is(td,th)>p]:my-0',
            '[&_:is(td,th)]:align-top',
            // A link in a code block takes the block's ink, which reads on the code surface.
            '[&_pre_a]:text-inherit',
            "[&_[data-level='2']]:text-lg",
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-2',
            '[&_:is(pre,[data-slot=prose-table]):focus-visible]:ring-offset-2',
        ]) {
            expect(classes.has(rule), rule).toBe(true);
        }
        // A cell wraps, as in the editor: stored tables hold sentences (issue #361).
        expect([...classes].filter((rule) => /^\[&_t[dh]\]:whitespace/.test(rule))).toEqual([]);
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

    it('draws a child table as a plain table, and moves no node of it', async () => {
        const wrapper = draw({}, () => [
            h('p', 'Spokes'),
            h('table', [h('tbody', [h('tr', [h('td', '700c')])])]),
        ]);
        await flushPromises();
        const table = wrapper.get('table').element;
        expect(table.parentElement).toBe(wrapper.element);
        expect(wrapper.find('[data-slot="prose-table"]').exists()).toBe(false);
    });

    it('makes a child table in a ProseTable a named stop when it overflows', async () => {
        const wrapper = draw({}, () =>
            h(ProseTable, null, () =>
                h('table', [
                    h('caption', 'Spoke tension'),
                    h('tbody', [h('tr', [h('td', '700c')])]),
                ]),
            ),
        );
        await flushPromises();
        const box = wrapper.get('[data-slot="prose-table"]').element;
        expect(box.parentElement).toBe(wrapper.element);
        expect(box.firstElementChild?.tagName).toBe('TABLE');
        widths(box, 900, 320);
        report(box);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Spoke tension');
    });

    it('drops the stop when it fits', async () => {
        const wrapper = draw({}, () => h('pre', [h('code', 'stand set --gauge 1.0 --rim 700c')]));
        await flushPromises();
        const pre = wrapper.get('pre').element;
        widths(pre, 600, 300);
        report(pre);
        expect(pre.getAttribute('aria-label')).toBe('Code');
        widths(pre, 300, 300);
        report(pre);
        expect(pre.hasAttribute('tabindex')).toBe(false);
        expect(pre.hasAttribute('role')).toBe(false);
    });

    it('takes the names from the label contract, and follows a change of them', async () => {
        const names = ref({ proseTable: 'Tabelle', proseCode: 'Quelltext' });
        const Host = defineComponent({
            setup() {
                provideUiLabels(names);
                return () =>
                    h(Prose, null, {
                        default: () => [
                            h('pre', 'stand zero'),
                            h(ProseTable, null, () => h('table', [h('tr', [h('td', 'Rim')])])),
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
            report(block);
        }
        expect(pre.getAttribute('aria-label')).toBe('Quelltext');
        expect(box.getAttribute('aria-label')).toBe('Tabelle');

        names.value = { proseTable: 'Übersicht', proseCode: 'Befehl' };
        await nextTick();
        expect(pre.getAttribute('aria-label')).toBe('Befehl');
        expect(box.getAttribute('aria-label')).toBe('Übersicht');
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

    describe('a door that changes after mount', () => {
        // Stored HTML is often loaded after the page is drawn, so `v-html` starts undefined; the
        // door is asked when the content changes, never read once at mount.
        const STORED = '<table><tbody><tr><td>Stored</td></tr></tbody></table>';
        const boxed = (wrapper: VueWrapper) =>
            wrapper.findAll('[data-slot="prose-table"] table').length;

        function hostOf(body: { value: string | undefined }) {
            // What `<Prose v-html="body" />` compiles to.
            return defineComponent({ setup: () => () => h(Prose, { innerHTML: body.value }) });
        }

        it('boxes the tables of HTML that arrives after mount, and of every later string', async () => {
            const body = ref<string | undefined>(undefined);
            const wrapper = mount(hostOf(body), { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            expect(wrapper.element.innerHTML).toBe('');

            body.value = STORED;
            await nextTick();
            await mutationsRead();
            expect(boxed(wrapper)).toBe(1);

            body.value = `${STORED}<p>Collects on Friday.</p>`;
            await nextTick();
            await mutationsRead();
            expect(boxed(wrapper)).toBe(1);
        });

        it('boxes them again after the HTML went away and came back (string, undefined, string)', async () => {
            const body = ref<string | undefined>(STORED);
            const wrapper = mount(hostOf(body), { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            expect(boxed(wrapper)).toBe(1);

            body.value = undefined;
            await nextTick();
            await mutationsRead();
            expect(wrapper.find('table').exists()).toBe(false);

            body.value = STORED;
            await nextTick();
            await mutationsRead();
            expect(boxed(wrapper)).toBe(1);
        });

        it('boxes stored HTML, leaves a child table placed, and boxes HTML again (string, children, string)', async () => {
            // Two instances, as `v-if` and `v-else` write it: one Prose switched between `v-html`
            // and slot children fails inside Vue itself, with or without Prose.
            const html = ref(true);
            const lead = ref(false);
            const Host = defineComponent({
                setup: () => () =>
                    html.value
                        ? h(Prose, { key: 'html', innerHTML: STORED })
                        : h(Prose, { key: 'children' }, () => [
                              lead.value ? h('p', 'Lead') : null,
                              h('table', { 'data-key': 'placed' }, [
                                  h('tbody', [h('tr', [h('td', 'Placed')])]),
                              ]),
                          ]),
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            expect(boxed(wrapper)).toBe(1);

            html.value = false;
            await nextTick();
            await mutationsRead();
            const placed = wrapper.get('table[data-key="placed"]').element;
            expect(placed.parentElement).toBe(wrapper.element);
            expect(wrapper.findAll('[data-slot="prose-table"]')).toHaveLength(0);

            lead.value = true;
            await nextTick();
            await mutationsRead();
            expect(wrapper.text()).toMatch(/^Lead/);
            expect(wrapper.get('table[data-key="placed"]').element.parentElement).toBe(
                wrapper.element,
            );

            html.value = true;
            await nextTick();
            await mutationsRead();
            expect(boxed(wrapper)).toBe(1);
        });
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

    describe('a change of the children after mount', () => {
        // The sequences that once broke a framework's own update: a node before a child table, a
        // removed table, one inserted before another, a keyed swap. Prose moves no node, so every
        // one of them is Vue's own update, with no error and no empty box left behind.
        const errors: unknown[] = [];
        const lead = ref(false);
        const tail = ref(false);
        const tables = ref(['rim', 'hub']);
        const boxed = ref(false);

        const tableOf = (key: string): VNode => {
            const rows = () => [h('tbody', [h('tr', [h('td', key)])])];
            return boxed.value
                ? h(ProseTable, { key }, () => h('table', { 'data-key': key }, rows()))
                : h('table', { key, 'data-key': key }, rows());
        };
        const Host = defineComponent({
            setup: () => () =>
                h(Prose, null, () => [
                    lead.value ? h('p', { key: 'lead' }, 'Lead') : null,
                    h('table', { key: 'fixed', 'data-key': 'fixed' }, [
                        h('tbody', [h('tr', [h('td', 'fixed')])]),
                    ]),
                    h('p', { key: 'body' }, 'Body'),
                    ...tables.value.map(tableOf),
                    tail.value ? h('p', { key: 'tail' }, 'Tail') : null,
                ]),
        });

        const order = (wrapper: VueWrapper) =>
            wrapper.findAll('table').map((table) => table.attributes('data-key'));
        const emptyBoxes = (wrapper: VueWrapper) =>
            wrapper
                .findAll('[data-slot="prose-table"]')
                .filter((box) => !box.find('table').exists());

        async function host(withBoxes: boolean) {
            lead.value = false;
            tail.value = false;
            tables.value = ['rim', 'hub'];
            boxed.value = withBoxes;
            errors.length = 0;
            const wrapper = mount(Host, {
                attachTo: document.body,
                global: { config: { errorHandler: (error) => void errors.push(error) } },
            });
            mounted.push(wrapper);
            await flushPromises();
            return wrapper;
        }

        for (const withBoxes of [false, true]) {
            const shape = withBoxes ? 'in ProseTable' : 'bare';
            it(`takes a node before a child table (${shape})`, async () => {
                const wrapper = await host(withBoxes);
                lead.value = true;
                await flushPromises();
                tail.value = true;
                await flushPromises();
                expect(errors).toEqual([]);
                expect(wrapper.text()).toMatch(/^Lead/);
                expect(order(wrapper)).toEqual(['fixed', 'rim', 'hub']);
                expect(emptyBoxes(wrapper)).toEqual([]);
            });

            it(`removes a table, and inserts one before another (${shape})`, async () => {
                const wrapper = await host(withBoxes);
                tables.value = ['hub'];
                await flushPromises();
                expect(order(wrapper)).toEqual(['fixed', 'hub']);
                tables.value = ['rim', 'hub'];
                await flushPromises();
                expect(errors).toEqual([]);
                expect(order(wrapper)).toEqual(['fixed', 'rim', 'hub']);
                expect(emptyBoxes(wrapper)).toEqual([]);
            });

            it(`swaps two keyed tables (${shape})`, async () => {
                const wrapper = await host(withBoxes);
                tables.value = ['hub', 'rim'];
                await flushPromises();
                expect(errors).toEqual([]);
                expect(order(wrapper)).toEqual(['fixed', 'hub', 'rim']);
                expect(emptyBoxes(wrapper)).toEqual([]);
                wrapper.unmount();
                mounted.splice(mounted.indexOf(wrapper), 1);
                expect(errors).toEqual([]);
            });
        }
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

describe('RICH_MENTION_RULES', () => {
    // Fails if: the mention atom leaves the info tone, or draws it from the primary family.
    it('draws the mention atom in the info tone', () => {
        const tokens = RICH_MENTION_RULES.split(' ');
        expect(tokens).toContain('[&_[data-type=mention]]:bg-info/10');
        expect(tokens).toContain('[&_[data-type=mention]]:text-info-on-wash');
        expect(tokens.some((token) => token.includes('primary'))).toBe(false);
    });
});

describe('merge fields', () => {
    const FIELDS = [
        { token: 'first_name', label: 'First name', group: 'Customer' },
        { token: 'bike', label: 'Bike', group: 'Job' },
        { token: 'total', label: 'Total', group: 'Job' },
    ];
    const NOTICE = '<p>Hello {{first_name}}, your {{bike}} is ready. Size {{frame_size}}.</p>';
    const chipsOf = (wrapper: VueWrapper) => wrapper.findAll('[data-type="merge-field"]');
    const shown = (chip: { find: VueWrapper['find'] }) =>
        chip.find('span[aria-hidden="true"]').text();

    function hostOf(fields: { value: boolean | readonly (typeof FIELDS)[number][] | undefined }) {
        // What `<Prose v-html="notice" :merge-fields="fields" />` compiles to.
        return defineComponent({
            setup: () => () => h(Prose, { innerHTML: NOTICE, mergeFields: fields.value }),
        });
    }

    it('draws chips with labels, and marks the token the list does not hold', async () => {
        const wrapper = mount(hostOf(ref(FIELDS)), { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        const chips = chipsOf(wrapper);
        expect(chips.map((chip) => chip.attributes('data-token'))).toEqual([
            'first_name',
            'bike',
            'frame_size',
        ]);
        expect(shown(chips[1]!)).toBe('Bike');
        expect(chips[1]!.find('[data-merge-field-name]').text()).toBe('Bike, field');
        expect(chips[2]!.attributes('data-unknown')).toBe('');
        expect(chips[2]!.find('[data-merge-field-name]').text()).toBe('frame_size, unknown field');
    });

    it('draws the token itself with true', async () => {
        const wrapper = mount(hostOf(ref(true)), { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        expect(chipsOf(wrapper)[1]!.attributes('data-raw')).toBe('');
        expect(chipsOf(wrapper)[1]!.text()).toBe('{{bike}}');
    });

    it('keeps the text as stored without the prop', async () => {
        const wrapper = mount(hostOf(ref(undefined)), { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        expect(chipsOf(wrapper)).toHaveLength(0);
        expect(wrapper.text()).toContain('{{first_name}}');
    });

    it('leaves slot content as it is', async () => {
        const wrapper = draw({ mergeFields: FIELDS }, () => h('p', 'Your {{bike}} is ready.'));
        await flushPromises();
        expect(chipsOf(wrapper)).toHaveLength(0);
        expect(wrapper.text()).toBe('Your {{bike}} is ready.');
    });

    it('draws a chip again when its label changes', async () => {
        const fields = ref<typeof FIELDS>(FIELDS);
        const wrapper = mount(hostOf(fields), { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        fields.value = FIELDS.map((field) =>
            field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
        );
        await nextTick();
        expect(shown(chipsOf(wrapper)[1]!)).toBe('Bicycle');
    });

    it('renders the HTML as given on a server, and touches no document', async () => {
        vi.stubGlobal('document', undefined);
        const markup = await renderToString(
            createSSRApp({
                render: () => h(Prose, { innerHTML: NOTICE, mergeFields: FIELDS }),
            }),
        );
        expect(markup).toContain('Hello {{first_name}}, your {{bike}}');
        expect(markup).not.toContain('data-token');
    });

    it('draws every utility of the chip on its root', () => {
        const wrapper = draw({ mergeFields: FIELDS });
        const classes = classesOf(wrapper);
        for (const token of RICH_MERGE_FIELD_RULES.split(' ')) expect(classes).toContain(token);
    });
});
