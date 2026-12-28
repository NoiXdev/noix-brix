import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createSSRApp, defineComponent, h, nextTick, ref, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DataTable from '../data-table/DataTable.vue';
import SortableList from '../sortable-list/SortableList.vue';
import Radio from './Radio.vue';
import RadioGroup from './RadioGroup.vue';
import { RADIO_ALONE, RADIO_INVALID, RADIO_OPTION } from './radioClasses';

interface View {
    id: string;
    label: string;
    disabled?: boolean;
}

const VIEWS: View[] = [
    { id: 'bench', label: 'Bench overview' },
    { id: 'waiting', label: 'Waiting for parts' },
    { id: 'ready', label: 'Ready for pickup', disabled: true },
    { id: 'today', label: 'Due today' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/**
 * A group whose radios sit in rows, each row with a rename and a delete button around its radio,
 * as a list of saved views draws them.
 */
function rows(views: View[] = VIEWS) {
    return defineComponent({
        props: {
            modelValue: { type: String, default: undefined },
            disabled: { type: Boolean, default: false },
            name: { type: String, default: undefined },
        },
        emits: ['update:modelValue'],
        setup(props, { emit }) {
            return () =>
                h(
                    RadioGroup,
                    {
                        groupLabel: 'Start view',
                        modelValue: props.modelValue,
                        disabled: props.disabled,
                        name: props.name,
                        'onUpdate:modelValue': (value: string) => emit('update:modelValue', value),
                    },
                    () =>
                        h(
                            'ul',
                            views.map((view) =>
                                h('li', { 'data-row': view.id }, [
                                    h('button', { type: 'button' }, `Rename ${view.label}`),
                                    h(Radio, {
                                        value: view.id,
                                        disabled: view.disabled,
                                        'aria-label': `Open ${view.label} at start`,
                                    }),
                                    h('span', view.label),
                                    h('button', { type: 'button' }, `Delete ${view.label}`),
                                ]),
                            ),
                        ),
                );
        },
    });
}

function make(props: Record<string, unknown> = {}, component: Component = rows()) {
    const wrapper = mount(component, { props, attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
}
const radios = (w: VueWrapper) => w.findAll<HTMLElement>('[role="radio"]');
const radio = (w: VueWrapper, id: string) =>
    w.find<HTMLElement>(`[data-row="${id}"] [role="radio"]`);
const stops = (w: VueWrapper) =>
    radios(w)
        .filter((r) => r.attributes('tabindex') === '0')
        .map((r) => r.element.closest('li')!.dataset.row);
const chosen = (w: VueWrapper) =>
    radios(w)
        .filter((r) => r.attributes('aria-checked') === 'true')
        .map((r) => r.element.closest('li')!.dataset.row);

/** A group that keeps its value, as `v-model` does. */
function controlled(start?: string) {
    const value = ref<string | undefined>(start);
    const Rows = rows();
    const wrapper = make(
        {},
        defineComponent({
            setup: () => () =>
                h(Rows, {
                    modelValue: value.value,
                    'onUpdate:modelValue': (next: string) => (value.value = next),
                }),
        }),
    );
    return { wrapper, value };
}

describe('Radio in a RadioGroup drawn from free content', () => {
    it('draws the slot when no options are given, inside the named radiogroup', () => {
        const w = make();
        const group = w.find('[data-slot="radio-group"]');
        expect(group.attributes('role')).toBe('radiogroup');
        expect(group.attributes('aria-label')).toBe('Start view');
        expect(radios(w)).toHaveLength(4);
        expect(w.findAll('li')).toHaveLength(4);
    });

    it('is the group circle: the same option, indicator and invalid strings', () => {
        const w = make();
        const first = radio(w, 'bench');
        expect(first.attributes('type')).toBe('button');
        expect(first.attributes('data-slot')).toBe('radio-option');
        for (const token of RADIO_ALONE.split(' ')) expect(first.classes()).toContain(token);
        // The circle alone drops the option's two columns and its block display, nothing else.
        expect(first.classes()).not.toContain('grid');
        for (const token of RADIO_OPTION.split(' ').filter(
            (t) => t !== 'grid' && !t.startsWith('grid-cols-'),
        )) {
            expect(first.classes()).toContain(token);
        }
        const indicator = first.find('[data-slot="radio-indicator"]');
        for (const token of RADIO_INVALID.split(' ')) expect(indicator.classes()).toContain(token);
        expect(first.find('[data-slot="radio-label"]').exists()).toBe(false);
    });

    it('is named by its aria-label without a label, and by its label with one', () => {
        const w = make();
        expect(radio(w, 'bench').attributes('aria-label')).toBe('Open Bench overview at start');
        expect(radio(w, 'bench').attributes('aria-labelledby')).toBeUndefined();

        const labelled = make(
            {},
            defineComponent({
                setup: () => () =>
                    h(RadioGroup, { groupLabel: 'Start view' }, () =>
                        h(Radio, { value: 'bench', label: 'Bench overview' }),
                    ),
            }),
        );
        const option = labelled.find('[role="radio"]');
        const label = option.find('[data-slot="radio-label"]');
        expect(label.text()).toBe('Bench overview');
        expect(option.attributes('aria-labelledby')).toBe(label.attributes('id'));
        expect(option.classes()).toContain('grid');
        expect(option.classes()).not.toContain('inline-grid');
    });

    it('warns in development about a radio with no name and one outside a group', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        make(
            {},
            defineComponent({
                setup: () => () =>
                    h(RadioGroup, { groupLabel: 'Start view' }, () => h(Radio, { value: 'a' })),
            }),
        );
        expect(warn.mock.calls[0]?.[0]).toContain('`Radio` has no accessible name');
        make({}, defineComponent({ setup: () => () => h(Radio, { value: 'a', label: 'A' }) }));
        expect(warn.mock.calls[1]?.[0]).toContain('outside a `RadioGroup`');
    });

    it('marks the chosen radio and only that one', () => {
        const w = make({ modelValue: 'waiting' });
        expect(chosen(w)).toEqual(['waiting']);
    });

    it('chooses on a click and emits the value, as v-model', async () => {
        const { wrapper, value } = controlled('bench');
        await radio(wrapper, 'today').trigger('click');
        expect(value.value).toBe('today');
        expect(chosen(wrapper)).toEqual(['today']);
    });

    it('keeps its own value when none is given', async () => {
        const w = make();
        await radio(w, 'waiting').trigger('click');
        expect(chosen(w)).toEqual(['waiting']);
    });

    it('is one tab stop across the rows: the chosen radio', () => {
        const w = make({ modelValue: 'today' });
        expect(stops(w)).toEqual(['today']);
        // The row's own buttons stay in the tab order; only the radios rove.
        expect(
            w.findAll('li button:not([role="radio"])').map((b) => b.attributes('tabindex')),
        ).toEqual(Array(8).fill(undefined));
    });

    it('makes the first enabled radio the tab stop once mounted, while nothing is chosen', async () => {
        const w = make();
        await nextTick();
        expect(stops(w)).toEqual(['bench']);
    });

    it('falls back to the first enabled radio while the chosen one is disabled', async () => {
        const w = make({ modelValue: 'ready' });
        await nextTick();
        expect(stops(w)).toEqual(['bench']);
    });

    it('moves and chooses in document order with the arrows, wrapping and skipping disabled', async () => {
        const { wrapper } = controlled('waiting');
        radio(wrapper, 'waiting').element.focus();
        await radio(wrapper, 'waiting').trigger('keydown', { key: 'ArrowDown' });
        await nextTick();
        expect(chosen(wrapper)).toEqual(['today']);
        expect(document.activeElement).toBe(radio(wrapper, 'today').element);
        await radio(wrapper, 'today').trigger('keydown', { key: 'ArrowRight' });
        await nextTick();
        expect(chosen(wrapper)).toEqual(['bench']);
        await radio(wrapper, 'bench').trigger('keydown', { key: 'ArrowUp' });
        await nextTick();
        expect(chosen(wrapper)).toEqual(['today']);
        await radio(wrapper, 'today').trigger('keydown', { key: 'ArrowLeft' });
        await nextTick();
        expect(chosen(wrapper)).toEqual(['waiting']);
        expect(stops(wrapper)).toEqual(['waiting']);
    });

    it('jumps to the first and last enabled radio with Home and End', async () => {
        const { wrapper } = controlled('waiting');
        await radio(wrapper, 'waiting').trigger('keydown', { key: 'End' });
        await nextTick();
        expect(chosen(wrapper)).toEqual(['today']);
        await radio(wrapper, 'today').trigger('keydown', { key: 'Home' });
        await nextTick();
        expect(chosen(wrapper)).toEqual(['bench']);
    });

    it('leaves an arrow with Alt, Ctrl or Meta to the browser', async () => {
        const { wrapper } = controlled('bench');
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
                [modifier]: true,
            });
            radio(wrapper, 'bench').element.dispatchEvent(event);
            await nextTick();
            expect(event.defaultPrevented).toBe(false);
            expect(chosen(wrapper)).toEqual(['bench']);
        }
    });

    it('chooses with Space and does nothing on Enter', async () => {
        const { wrapper } = controlled();
        await radio(wrapper, 'today').trigger('keydown', { key: 'Enter' });
        expect(chosen(wrapper)).toEqual([]);
        await radio(wrapper, 'today').trigger('keydown', { key: ' ' });
        expect(chosen(wrapper)).toEqual(['today']);
    });

    it('never chooses a disabled radio, and a disabled group chooses none', async () => {
        const w = make();
        await radio(w, 'ready').trigger('click');
        expect(chosen(w)).toEqual([]);
        expect(radio(w, 'ready').attributes('aria-disabled')).toBe('true');

        const off = make({ disabled: true });
        await nextTick();
        await radio(off, 'bench').trigger('click');
        expect(chosen(off)).toEqual([]);
        expect(radios(off).every((r) => r.attributes('aria-disabled') === 'true')).toBe(true);
        expect(stops(off)).toEqual([]);
    });

    it('submits the chosen value under the group name, from the chosen radio', async () => {
        const Rows = rows();
        const value = ref('waiting');
        const w = make(
            {},
            defineComponent({
                setup: () => () =>
                    h('form', [
                        h(Rows, {
                            name: 'startView',
                            modelValue: value.value,
                            'onUpdate:modelValue': (next: string) => (value.value = next),
                        }),
                    ]),
            }),
        );
        const form = () => new FormData(w.find('form').element as HTMLFormElement);
        expect(form().getAll('startView')).toEqual(['waiting']);
        expect(w.findAll('[data-slot="radio-input"]')).toHaveLength(1);
        await radio(w, 'today').trigger('click');
        expect(form().getAll('startView')).toEqual(['today']);
        value.value = 'ready';
        await nextTick();
        expect(form().getAll('startView')).toEqual([]);
    });

    it('leaves a nested group out of the arrows', async () => {
        const w = make(
            {},
            defineComponent({
                setup: () => () =>
                    h(RadioGroup, { groupLabel: 'Outer', modelValue: 'a' }, () => [
                        h(Radio, { value: 'a', label: 'A' }),
                        h(RadioGroup, { groupLabel: 'Inner' }, () =>
                            h(Radio, { value: 'x', label: 'X' }),
                        ),
                        h(Radio, { value: 'b', label: 'B' }),
                    ]),
            }),
        );
        const all = radios(w);
        await all[0]!.trigger('keydown', { key: 'ArrowDown' });
        await nextTick();
        expect(document.activeElement).toBe(all[2]!.element);
        expect(all[1]!.attributes('aria-checked')).toBe('false');
    });

    /** A group around a `SortableList` of the enabled views, which registers them in that order. */
    function sortable(start?: string) {
        const value = ref<string | undefined>(start);
        const items = ref(VIEWS.filter((v) => !v.disabled));
        const w = make(
            {},
            defineComponent({
                setup: () => () =>
                    h(
                        RadioGroup,
                        {
                            groupLabel: 'Start view',
                            modelValue: value.value,
                            'onUpdate:modelValue': (next: string) => (value.value = next),
                        },
                        () =>
                            h(
                                SortableList<View>,
                                {
                                    items: items.value,
                                    label: 'Saved views',
                                    onReorder: (next: View[]) => (items.value = next),
                                },
                                {
                                    item: ({ item }: { item: View }) => [
                                        h(Radio, {
                                            value: item.id,
                                            'aria-label': `Open ${item.label} at start`,
                                        }),
                                        h('span', item.label),
                                    ],
                                },
                            ),
                    ),
            }),
        );
        const option = (id: string) =>
            w.find<HTMLElement>(
                `[role="radio"][aria-label="Open ${
                    VIEWS.find((v) => v.id === id)!.label
                } at start"]`,
            );
        /** Sorts the list by ids, as a drag would: the rows move and nothing remounts. */
        const sortTo = async (ids: string[]) => {
            items.value = ids.map((id) => items.value.find((item) => item.id === id)!);
            await flushPromises();
        };
        return { w, value, option, sortTo };
    }

    it('walks the rows of a SortableList in the order they are drawn, past the handles', async () => {
        const { w, value, option, sortTo } = sortable('bench');
        expect(w.findAll('[data-slot="sortable-list-handle"]')).toHaveLength(3);
        await option('bench').trigger('keydown', { key: 'ArrowDown' });
        await nextTick();
        expect(value.value).toBe('waiting');
        // Registered bench, waiting, today; drawn now as waiting, bench, today, which is no rotation
        // of the registered order, so a walk of the registry would answer otherwise both ways.
        await sortTo(['waiting', 'bench', 'today']);
        await option('bench').trigger('keydown', { key: 'ArrowDown' });
        await nextTick();
        expect(value.value).toBe('today');
        expect(document.activeElement).toBe(option('today').element);
        await option('bench').trigger('keydown', { key: 'ArrowUp' });
        await nextTick();
        expect(value.value).toBe('waiting');
    });

    it('moves the tab stop to the first radio drawn when an unchosen list is sorted', async () => {
        const { option, sortTo } = sortable();
        await flushPromises();
        const stopIds = () =>
            ['bench', 'waiting', 'today'].filter((id) => option(id).attributes('tabindex') === '0');
        expect(stopIds()).toEqual(['bench']);
        await sortTo(['waiting', 'bench', 'today']);
        expect(stopIds()).toEqual(['waiting']);
    });

    it('keeps its keys and presses from the rows of an activatable DataTable', async () => {
        const value = ref('bench');
        const activated: string[] = [];
        const rowsOf = VIEWS.filter((v) => !v.disabled);
        const w = make(
            {},
            defineComponent({
                setup: () => () =>
                    h(
                        RadioGroup,
                        {
                            groupLabel: 'Start view',
                            modelValue: value.value,
                            'onUpdate:modelValue': (next: string) => (value.value = next),
                        },
                        () =>
                            h(
                                DataTable,
                                {
                                    columns: [
                                        { key: 'start', label: 'Start' },
                                        { key: 'label', label: 'View' },
                                    ],
                                    rows: rowsOf,
                                    rowKey: (row: unknown) => (row as View).id,
                                    visibleKeys: ['start', 'label'],
                                    sort: null,
                                    rowActivatable: true,
                                    onRowActivate: (row: unknown) =>
                                        activated.push((row as View).id),
                                },
                                {
                                    'cell:start': ({ row }: { row: View }) =>
                                        h(Radio, {
                                            value: row.id,
                                            'aria-label': `Open ${row.label} at start`,
                                        }),
                                    'cell:label': ({ row }: { row: View }) => row.label,
                                },
                            ),
                    ),
            }),
        );
        await flushPromises();
        const option = (id: string) =>
            w.find<HTMLElement>(
                `[role="radio"][aria-label="Open ${
                    VIEWS.find((v) => v.id === id)!.label
                } at start"]`,
            );
        await option('waiting').trigger('click');
        expect(value.value).toBe('waiting');
        option('waiting').element.focus();
        await option('waiting').trigger('keydown', { key: 'ArrowDown' });
        await nextTick();
        expect(value.value).toBe('today');
        expect(document.activeElement).toBe(option('today').element);
        await option('today').trigger('keydown', { key: 'Enter' });
        expect(activated).toEqual([]);
    });

    it('runs a consumer listener before its own', async () => {
        const order: string[] = [];
        const value = ref<string | undefined>();
        const w = make(
            {},
            defineComponent({
                setup: () => () =>
                    h(
                        RadioGroup,
                        {
                            groupLabel: 'Start view',
                            modelValue: value.value,
                            'onUpdate:modelValue': (next: string) => {
                                order.push('own');
                                value.value = next;
                            },
                        },
                        () =>
                            h(Radio, {
                                value: 'a',
                                label: 'A',
                                onClick: () => order.push('consumer'),
                            }),
                    ),
            }),
        );
        await w.find('[role="radio"]').trigger('click');
        expect(order).toEqual(['consumer', 'own']);
    });

    it('renders on a server and hydrates without a warning', async () => {
        const Rows = rows();
        const App = defineComponent({
            setup: () => () => h('form', [h(Rows, { modelValue: 'waiting', name: 'startView' })]),
        });
        const html = await renderToString(createSSRApp(App));
        expect(html).toContain('role="radiogroup"');
        expect(html.match(/tabindex="0"/g)).toHaveLength(1);
        expect(html).toContain('name="startView" value="waiting"');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const app = createSSRApp(App);
        app.mount(host);
        await nextTick();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        expect(host.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
        app.unmount();
    });

    it('renders no tab stop on a server while nothing is chosen, and finds one after hydrating', async () => {
        const Rows = rows();
        const App = defineComponent({ setup: () => () => h(Rows) });
        const html = await renderToString(createSSRApp(App));
        expect(html).not.toContain('tabindex="0"');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const app = createSSRApp(App);
        app.mount(host);
        await nextTick();
        await nextTick();
        expect(warn).not.toHaveBeenCalled();
        const stop = host.querySelectorAll<HTMLElement>('[tabindex="0"]');
        expect([...stop].map((el) => el.closest('li')!.dataset.row)).toEqual(['bench']);
        app.unmount();
    });

    it('lets the first of two radios sharing a value hold the stop and the input, and warns', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const twice: View[] = [
            { id: 'bench', label: 'Bench overview' },
            { id: 'bench', label: 'Bench overview again' },
            { id: 'today', label: 'Due today' },
        ];
        const w = make({ modelValue: 'bench', name: 'start' }, rows(twice));
        await flushPromises();
        const tabbable = radios(w).filter((r) => r.attributes('tabindex') === '0');
        expect(tabbable).toHaveLength(1);
        expect(tabbable[0]!.element).toBe(radios(w)[0]!.element);
        expect(w.findAll('input[type="hidden"]')).toHaveLength(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('share the value "bench"'));
    });

    it('merges a consumer class over its own through the class merge', () => {
        const w = make(
            {},
            defineComponent({
                setup: () => () =>
                    h(RadioGroup, { groupLabel: 'Start view' }, () =>
                        h(Radio, { value: 'bench', label: 'Bench', class: 'gap-x-4 extra' }),
                    ),
            }),
        );
        const classes = w.find('[role="radio"]').classes();
        expect(classes).toContain('gap-x-4');
        expect(classes).toContain('extra');
        expect(classes).not.toContain('gap-x-2.5');
    });
});

describe('Radio types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no role or tabindex, which it writes over a consumer value', () => {
        const written: Partial<InstanceType<typeof Radio>['$props']>[] = [
            { value: 'a', label: 'A' },
            // @ts-expect-error — the radio writes `role="radio"` on its button
            { role: 'checkbox' },
            // @ts-expect-error — the radio is the group's roving tab stop
            { tabindex: 0 },
        ];
        expect(written).toHaveLength(3);
    });
});
