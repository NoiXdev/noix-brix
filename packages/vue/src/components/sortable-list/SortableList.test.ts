import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Checkbox from '../checkbox/Checkbox.vue';
import Dialog from '../dialog/Dialog.vue';
import PopoverPanel from '../popover-panel/PopoverPanel.vue';
import SortableList from './SortableList.vue';
import type { SortableItem } from './sortableItem';

const CHECKLIST: SortableItem[] = [
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const reordered: SortableItem[][] = [];

/** A caller that owns the order and takes every new one, as the list expects. */
const Host = defineComponent({
    props: {
        start: { type: Array as PropType<SortableItem[]>, default: () => CHECKLIST },
        listProps: { type: Object, default: () => ({}) },
    },
    setup(props, { slots }) {
        const items = ref(props.start.slice());
        return () =>
            h(
                SortableList,
                {
                    items: items.value,
                    label: 'Repair checklist',
                    ...props.listProps,
                    onReorder: (next: SortableItem[]) => {
                        reordered.push(next);
                        items.value = next;
                    },
                },
                slots,
            );
    },
});

async function make(listProps: Record<string, unknown> = {}, start = CHECKLIST) {
    reordered.length = 0;
    const wrapper = mount(Host, { props: { listProps, start }, attachTo: document.body });
    mounted.push(wrapper);
    await wait();
    return wrapper;
}

const handle = (label: string) => {
    const found = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-handle"]'),
    ].find((el) => el.getAttribute('aria-label')?.startsWith(`Reorder ${label},`));
    if (!found) throw new Error(`no handle for ${label}`);
    return found;
};
const order = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]')].map(
        (row) => row.dataset.item,
    );
const live = () => document.querySelector('[data-slot="sortable-list-live"]')!;
const liveText = () => live().textContent!.replaceAll(String.fromCharCode(0xa0), '').trim();

async function press(target: Element, key: string): Promise<KeyboardEvent> {
    const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(down);
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
    return down;
}

/** Holds a key down past the repeat delay: a keydown, a repeated one, then the keyup. */
async function hold(target: Element, key: string): Promise<void> {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
    const again = document.activeElement ?? target;
    again.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, repeat: true }),
    );
    again.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
}

/** Presses each key on whatever holds the focus, as a person would. */
async function keys(...pressed: string[]): Promise<void> {
    for (const key of pressed) await press(document.activeElement ?? document.body, key);
}

describe('SortableList', () => {
    it('moves by keyboard and emits on drop only', async () => {
        await make();
        handle('Lube chain').focus();

        await keys(' ');
        expect(liveText()).toBe('Lube chain picked up, position 3 of 5.');
        await keys('ArrowUp');
        expect(liveText()).toBe('Position 2 of 5.');
        // The rows show the preview, and the focus stays on the moved item's handle.
        expect(order()).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
        expect(document.activeElement).toBe(handle('Lube chain'));
        expect(reordered).toHaveLength(0);

        await keys(' ');
        expect(reordered).toHaveLength(1);
        expect(reordered[0]!.map((item) => item.id)).toEqual([
            'frame',
            'lube',
            'wheels',
            'brakes',
            'ride',
        ]);
        expect(liveText()).toBe('Lube chain dropped at position 2 of 5.');
        expect(document.activeElement).toBe(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-label')).toBe(
            'Reorder Lube chain, position 2 of 5',
        );
    });

    it('picks up and drops with Enter, and goes to either end with Home and End', async () => {
        await make();
        handle('True wheels').focus();
        await keys('Enter', 'End');
        expect(order()).toEqual(['frame', 'lube', 'brakes', 'ride', 'wheels']);
        await keys('Home');
        expect(order()).toEqual(['wheels', 'frame', 'lube', 'brakes', 'ride']);
        await keys('Enter');
        expect(reordered.at(-1)!.map((item) => item.id)[0]).toBe('wheels');
    });

    it('clamps at an end and says the position again', async () => {
        await make();
        handle('Inspect frame').focus();
        await keys(' ', 'ArrowUp');
        expect(order()[0]).toBe('frame');
        expect(liveText()).toBe('Position 1 of 5.');
        await keys('ArrowUp');
        // The same words again are still a change of the region, so they are read again.
        expect(liveText()).toBe('Position 1 of 5.');
        await keys(' ');
        // A drop where it started is not a new order.
        expect(reordered).toHaveLength(0);
    });

    it('puts the item back on Escape, emits nothing and says where it is', async () => {
        await make();
        handle('Lube chain').focus();
        const reached: string[] = [];
        document.body.addEventListener('keydown', (event) => reached.push(event.key));
        await keys(' ', 'ArrowUp', 'ArrowUp');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(reached).not.toContain('Escape');
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
        expect(reordered).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(document.activeElement).toBe(handle('Lube chain'));
    });

    it('lets Escape pass at rest', async () => {
        await make();
        handle('Lube chain').focus();
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(false);
    });

    it('consumes Escape inside a dialog', async () => {
        reordered.length = 0;
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Checklist',
                            description: 'Put the steps in order.',
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () => h(Host),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp', 'Escape');
        expect(open.value).toBe(true);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(reordered).toHaveLength(0);
        // At rest the key is not the list's: the same Escape closes the dialog.
        await keys('Escape');
        expect(open.value).toBe(false);
    });

    it('drops on Tab', async () => {
        await make();
        handle('Lube chain').focus();
        const down = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        await keys(' ', 'ArrowDown');
        handle('Lube chain').dispatchEvent(down);
        await flushPromises();
        // Tab is not taken: the browser moves the focus on.
        expect(down.defaultPrevented).toBe(false);
        expect(reordered).toHaveLength(1);
        expect(reordered[0]!.map((item) => item.id)).toEqual([
            'frame',
            'wheels',
            'brakes',
            'lube',
            'ride',
        ]);
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
    });

    it('puts the item back when the focus leaves by anything but Tab', async () => {
        const wrapper = await make();
        const outside = document.createElement('button');
        document.body.append(outside);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        outside.focus();
        await wait(20);
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
        expect(reordered).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(wrapper.find('[data-slot="sortable-list-hint"]').exists()).toBe(false);
    });

    it('stays open in a popover panel', async () => {
        reordered.length = 0;
        const open = ref(true);
        const shown = ref<Record<string, boolean>>({ frame: true, wheels: true, lube: true });
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        PopoverPanel,
                        {
                            open: open.value,
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        {
                            trigger: () => h('button', { type: 'button' }, 'Columns'),
                            panel: () =>
                                h(
                                    Host,
                                    {
                                        start: CHECKLIST.slice(0, 3),
                                        listProps: { surface: 'popover' },
                                    },
                                    {
                                        item: ({ item }: { item: SortableItem }) => [
                                            h(Checkbox, {
                                                modelValue: shown.value[item.id] ?? false,
                                                'aria-label': `Show ${item.label}`,
                                                'onUpdate:modelValue': (value: boolean) =>
                                                    (shown.value = {
                                                        ...shown.value,
                                                        [item.id]: value,
                                                    }),
                                            }),
                                            h('span', item.label),
                                        ],
                                    },
                                ),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp', ' ');
        expect(reordered).toHaveLength(1);
        expect(open.value).toBe(true);
        await keys(' ', 'Escape');
        expect(open.value).toBe(true);

        const box = document.querySelector<HTMLElement>('[aria-label="Show True wheels"]')!;
        box.click();
        await flushPromises();
        expect(shown.value.wheels).toBe(false);
        expect(open.value).toBe(true);
    });

    it('does not move past a fixed item', async () => {
        await make({ moveButtons: true }, [
            { id: 'job', label: 'Job', fixed: true },
            { id: 'customer', label: 'Customer' },
            { id: 'bike', label: 'Bike' },
        ]);
        const rows = document.querySelectorAll('[data-slot="sortable-list-item"]');
        expect(rows[0]!.querySelector('[data-slot="sortable-list-handle"]')).toBeNull();
        expect(rows[0]!.querySelector('[data-slot="sortable-list-fixed"] svg')).not.toBeNull();
        expect(rows[0]!.querySelector('[data-slot="sortable-list-move"]')).toBeNull();
        expect(rows[0]!.textContent).toContain('Job, fixed in place');
        const up = document.querySelector<HTMLButtonElement>('[aria-label="Move Customer up"]')!;
        expect(up.disabled).toBe(true);

        handle('Bike').focus();
        await keys(' ', 'ArrowUp', 'ArrowUp', 'Home');
        expect(order()).toEqual(['job', 'bike', 'customer']);
    });

    it('names the handle with its position and note', async () => {
        await make({}, [
            { id: 'customer', label: 'Customer' },
            { id: 'status', label: 'Status', note: 'hidden' },
        ]);
        const named = handle('Status');
        expect(named.getAttribute('aria-label')).toBe('Reorder Status, position 2 of 2, hidden');
        const described = document.getElementById(named.getAttribute('aria-describedby')!);
        expect(described?.textContent).toBe(
            'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.',
        );
        expect(document.querySelector('ul')!.getAttribute('aria-label')).toBe('Repair checklist');
    });

    it('presses the handle while picked up', async () => {
        await make();
        const lube = handle('Lube chain');
        expect(lube.getAttribute('aria-pressed')).toBe('false');
        lube.focus();
        await keys(' ');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        expect(handle('Inspect frame').getAttribute('aria-pressed')).toBe('false');
        await keys(' ');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
    });

    it('toggles on a press that is not a key', async () => {
        await make();
        handle('Lube chain').click();
        await flushPromises();
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        handle('Lube chain').click();
        await flushPromises();
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        expect(reordered).toHaveLength(0);
    });

    it('moves with the buttons and keeps focus', async () => {
        await make({ moveButtons: true });
        const up = () =>
            document.querySelector<HTMLButtonElement>('[aria-label="Move True wheels up"]')!;
        const down = () =>
            document.querySelector<HTMLButtonElement>('[aria-label="Move True wheels down"]')!;
        up().focus();
        up().click();
        await flushPromises();
        await wait();
        expect(order()).toEqual(['wheels', 'frame', 'lube', 'brakes', 'ride']);
        expect(reordered).toHaveLength(1);
        expect(liveText()).toBe('Position 1 of 5.');
        // At the top the up button is disabled, so the focus went to its twin.
        expect(up().disabled).toBe(true);
        expect(document.activeElement).toBe(down());
        down().click();
        await flushPromises();
        await wait();
        expect(order()).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        expect(document.activeElement).toBe(down());
        expect(
            document.querySelector<HTMLButtonElement>('[aria-label="Move Test ride down"]')!
                .disabled,
        ).toBe(true);
    });

    it('draws no move buttons without moveButtons', async () => {
        await make();
        expect(document.querySelector('[data-slot="sortable-list-move"]')).toBeNull();
    });

    it('shows the hint bar only while carrying', async () => {
        await make();
        const hint = () => document.querySelector('[data-slot="sortable-list-hint"]');
        expect(hint()).toBeNull();
        handle('Lube chain').focus();
        await keys(' ');
        const groups = [...hint()!.children].map((part) => part.textContent!.replace(/\s+/g, ''));
        expect(groups).toEqual(['↑↓move', '·', 'Spacedrop', '·', 'Esccancel']);
        expect(hint()!.querySelectorAll('kbd')).toHaveLength(4);
        await keys('Escape');
        expect(hint()).toBeNull();
    });

    it('draws the lifted row without a wash', async () => {
        await make();
        handle('Lube chain').focus();
        await keys(' ');
        const row = handle('Lube chain').closest('li')!;
        expect(row.className).toContain('ring-primary');
        expect(row.className).toContain('ring-2');
        expect(row.className).not.toMatch(/bg-primary\//);
        expect(row.className).not.toContain('shadow-[inset_0_1px_0_var(--border)]');
    });

    it("does not start a move from a row's own control", async () => {
        await make({}, CHECKLIST.slice(0, 2));
        const Inner = defineComponent({
            setup: () => () =>
                h(Host, null, {
                    item: ({ item }: { item: SortableItem }) =>
                        h('button', { type: 'button', 'data-own': item.id }, item.label),
                }),
        });
        const wrapper = mount(Inner, { attachTo: document.body });
        mounted.push(wrapper);
        await wait();
        const own = document.querySelector<HTMLElement>('[data-own="lube"]')!;
        own.focus();
        await keys(' ', 'ArrowUp', ' ');
        expect(reordered).toHaveLength(0);
        expect(wrapper.find('[aria-pressed="true"]').exists()).toBe(false);
    });

    it('draws rules on a card and none in a popover', async () => {
        const card = await make();
        const rows = card.findAll('[data-slot="sortable-list-item"]');
        expect(rows[0]!.classes()).not.toContain('shadow-[inset_0_1px_0_var(--border)]');
        expect(rows[1]!.classes()).toContain('shadow-[inset_0_1px_0_var(--border)]');
        expect(rows[1]!.classes()).toContain('bg-card');
        card.unmount();
        mounted.length = 0;

        const popover = await make({ surface: 'popover' });
        const inPanel = popover.findAll('[data-slot="sortable-list-item"]');
        expect(inPanel[1]!.classes()).not.toContain('shadow-[inset_0_1px_0_var(--border)]');
        expect(inPanel[1]!.classes()).toContain('bg-popover');
    });

    it('renders the item slot with the item, its index and whether it is lifted', async () => {
        const seen: string[] = [];
        const Inner = defineComponent({
            setup: () => () =>
                h(Host, null, {
                    item: (state: { item: SortableItem; index: number; lifted: boolean }) => {
                        seen.push(`${state.item.id}:${state.index}:${state.lifted}`);
                        return h('em', state.item.label);
                    },
                }),
        });
        const wrapper = mount(Inner, { attachTo: document.body });
        mounted.push(wrapper);
        await wait();
        expect(seen).toContain('lube:2:false');
        handle('Lube chain').focus();
        await keys(' ');
        expect(seen).toContain('lube:2:true');
        expect(wrapper.findAll('em')).toHaveLength(5);
    });

    it('keeps a carry through a parent that derives a new array on every render', async () => {
        const items = ref(CHECKLIST.slice());
        const tick = ref(0);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h('div', { 'data-tick': tick.value }, [
                        h(SortableList, {
                            items: items.value.map((item) => item),
                            label: 'Checklist',
                            onReorder: (next: SortableItem[]) => {
                                reordered.push(next);
                                items.value = next;
                            },
                        }),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        reordered.length = 0;
        await wait();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        tick.value += 1;
        await flushPromises();
        expect(order()).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        await keys('ArrowUp', ' ');
        expect(reordered.at(-1)!.map((item) => item.id)).toEqual([
            'lube',
            'frame',
            'wheels',
            'brakes',
            'ride',
        ]);
    });

    it('drops an item the caller removed during a carry, in place or as a new array', async () => {
        const items = ref(CHECKLIST.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(SortableList, {
                        items: items.value,
                        label: 'Checklist',
                        onReorder: (next: SortableItem[]) => reordered.push(next),
                    }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        reordered.length = 0;
        await wait();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        items.value.splice(0, 1);
        await flushPromises();
        expect(order()).toEqual(['lube', 'wheels', 'brakes', 'ride']);
        items.value = items.value.filter((item) => item.id !== 'ride');
        await flushPromises();
        expect(order()).toEqual(['lube', 'wheels', 'brakes']);
        await keys('ArrowDown', 'ArrowDown', ' ');
        // The removed items do not come back with the drop.
        expect(reordered.at(-1)!.map((item) => item.id)).toEqual(['wheels', 'brakes', 'lube']);
    });

    it('ends a carry, and says so, when the carried item is removed', async () => {
        const items = ref(CHECKLIST.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () => h(SortableList, { items: items.value, label: 'Checklist' }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        items.value = items.value.filter((item) => item.id !== 'lube');
        await flushPromises();
        expect(order()).toEqual(['frame', 'wheels', 'brakes', 'ride']);
        expect(wrapper.find('[data-slot="sortable-list-hint"]').exists()).toBe(false);
        expect(liveText()).toBe('Lube chain was removed.');
    });

    it('moves the focus to the row that took the place of a removed carried item, else the one above', async () => {
        const items = ref(CHECKLIST.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () => h(SortableList, { items: items.value, label: 'Checklist' }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        items.value = items.value.filter((item) => item.id !== 'lube');
        await flushPromises();
        await wait();
        // Shown between Inspect frame and True wheels: True wheels took its place.
        expect(document.activeElement).toBe(handle('True wheels'));

        handle('Test ride').focus();
        await keys(' ');
        items.value = items.value.filter((item) => item.id !== 'ride');
        await flushPromises();
        await wait();
        // Nothing took the last row's place: the row above it.
        expect(document.activeElement).toBe(handle('Adjust brakes'));
    });

    it('ends a carry on an Escape from a control in the carried row, and the next is the dialog’s', async () => {
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Checklist',
                            description: 'Put the steps in order.',
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () =>
                            h(Host, null, {
                                item: ({ item }: { item: SortableItem }) =>
                                    h(
                                        'button',
                                        { type: 'button', 'data-own': item.id },
                                        item.label,
                                    ),
                            }),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        reordered.length = 0;
        await flushPromises();
        await wait(20);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        // A press on the row's own control that focuses nothing: the handle keeps the focus.
        const own = document.querySelector<HTMLElement>('[data-own="lube"]')!;
        const escape = await press(own, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(order()).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(open.value).toBe(true);
        const next = await press(document.querySelector('[data-own="lube"]')!, 'Escape');
        // Not swallowed: the dialog claims the key itself (issue 188) and closes on it.
        expect(next.defaultPrevented).toBe(true);
        expect(open.value).toBe(false);
    });

    it('cancels, and says so, when the focus moves into a control of the carried row', async () => {
        const wrapper = mount(Host, {
            slots: {
                item: ({ item }: { item: SortableItem }) =>
                    h('button', { type: 'button', 'data-own': item.id }, item.label),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        handle('Lube chain').focus();
        await keys(' ');
        const own = document.querySelector<HTMLElement>('[data-own="lube"]')!;
        own.focus();
        await wait(10);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(document.activeElement).toBe(own);
    });

    it('ignores a held Space and a held Enter', async () => {
        await make();
        handle('Lube chain').focus();
        await hold(document.activeElement!, ' ');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        await keys('ArrowUp');
        await hold(document.activeElement!, 'Enter');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        expect(reordered).toHaveLength(1);
    });

    it('keeps a dialog open under a held Escape', async () => {
        reordered.length = 0;
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Checklist',
                            description: 'Put the steps in order.',
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () => h(Host),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await hold(document.activeElement!, 'Escape');
        expect(open.value).toBe(true);
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
    });

    it('moves the focus to the handle a press picks up', async () => {
        await make();
        handle('Lube chain').click();
        await flushPromises();
        expect(document.activeElement).toBe(handle('Lube chain'));
    });

    it('submits no form around it', async () => {
        const submitted: Event[] = [];
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: Event) => (
                                event.preventDefault(),
                                submitted.push(event)
                            ),
                        },
                        [h(Host, { listProps: { moveButtons: true } })],
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        for (const button of document.querySelectorAll<HTMLButtonElement>('form button')) {
            expect(button.type).toBe('button');
            button.click();
            await flushPromises();
        }
        expect(submitted).toHaveLength(0);
    });

    it('takes its window listeners away when it unmounts mid-carry', async () => {
        const wrapper = await make();
        handle('Lube chain').focus();
        await keys(' ');
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.body.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(false);
    });
});
