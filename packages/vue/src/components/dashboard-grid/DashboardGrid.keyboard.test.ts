import type { DashboardItem } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import DashboardGrid from './DashboardGrid.vue';

const BASE: DashboardItem[] = [
    { id: 'A', label: 'On the bench', x: 0, y: 0, w: 3, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 3 },
    { id: 'B', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
    { id: 'C', label: 'Parts below reorder level', x: 6, y: 0, w: 3, h: 2 },
    { id: 'D', label: 'Average turnaround', x: 9, y: 0, w: 3, h: 2 },
    { id: 'E', label: 'Jobs in, last 8 weeks', x: 0, y: 2, w: 8, h: 4 },
    { id: 'F', label: 'Due today', x: 8, y: 2, w: 4, h: 4 },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** The grid's width from here on, as a ResizeObserver reports it; the last observer is the grid's. */
function stubObserver() {
    const observers: ResizeObserverCallback[] = [];
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: ResizeObserverCallback) {
                observers.push(callback);
            }
            observe() {}
            disconnect() {}
        },
    );
    return async (width: number) => {
        observers.at(-1)!([{ contentRect: { width } } as ResizeObserverEntry], {} as never);
        await flushPromises();
    };
}
const live = () => document.querySelector('[data-slot="dashboard-grid-live"]');

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const written: DashboardItem[][] = [];
const moves: unknown[] = [];
const resizes: unknown[] = [];

/** A caller that owns the layout and takes every new one, as the grid expects. */
const Host = defineComponent({
    props: {
        start: { type: Array as PropType<DashboardItem[]>, default: () => BASE },
        gridProps: { type: Object, default: () => ({}) },
    },
    setup(props, { slots }) {
        const layout = ref(props.start.slice());
        return () =>
            h(
                DashboardGrid,
                {
                    modelValue: layout.value,
                    label: 'Workshop overview',
                    editing: true,
                    ...props.gridProps,
                    'onUpdate:modelValue': (next: DashboardItem[]) => {
                        written.push(next);
                        layout.value = next;
                    },
                    onMove: (move: unknown) => moves.push(move),
                    onResize: (resize: unknown) => resizes.push(resize),
                },
                slots,
            );
    },
});

function reset(): void {
    written.length = 0;
    moves.length = 0;
    resizes.length = 0;
}

async function make(gridProps: Record<string, unknown> = {}, start = BASE) {
    reset();
    const wrapper = mount(Host, { props: { gridProps, start }, attachTo: document.body });
    mounted.push(wrapper);
    await wait();
    return wrapper;
}

const itemOf = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="dashboard-grid-item"][data-item="${id}"]`)!;
const moveOf = (id: string) =>
    itemOf(id).querySelector<HTMLElement>('[data-slot="dashboard-grid-move"]')!;
const resizeOf = (id: string) =>
    itemOf(id).querySelector<HTMLElement>('[data-slot="dashboard-grid-resize"]')!;
const order = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="dashboard-grid-item"]')].map(
        (item) => item.dataset.item,
    );
const rowOf = (id: string) => itemOf(id).style.getPropertyValue('--dashboard-grid-row');
const liveText = () =>
    document
        .querySelector('[data-slot="dashboard-grid-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const hint = () => document.querySelector('[data-slot="dashboard-grid-hint"]');
const readout = () => document.querySelector('[data-slot="dashboard-grid-readout"]');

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

const inDialog = (open: { value: boolean }, inner: () => unknown = () => h(Host)) =>
    defineComponent({
        setup: () => () =>
            h(
                Dialog,
                {
                    open: open.value,
                    title: 'Overview',
                    description: 'Arrange the widgets.',
                    'onUpdate:open': (value: boolean) => (open.value = value),
                },
                inner,
            ),
    });

describe('DashboardGrid by keyboard', () => {
    it('moves by keyboard, pushes what is in the way and emits on drop only', async () => {
        await make();
        moveOf('D').focus();
        await keys(' ');
        expect(liveText()).toBe('Average turnaround picked up, column 10 of 12, row 1.');
        expect(itemOf('D').className).toContain('ring-primary');
        expect(hint()).not.toBeNull();
        await keys('ArrowDown');
        expect(liveText()).toBe('Column 10 of 12, row 2. Pushed down: 1.');
        await keys('ArrowDown');
        expect(liveText()).toBe('Column 10 of 12, row 3. Pushed down: 1.');
        expect(rowOf('F')).toBe('5 / span 4');
        // The order in the document is kept while carrying.
        expect(order()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
        expect(written).toHaveLength(0);

        await keys(' ');
        expect(written).toHaveLength(1);
        expect(written[0]!.map((item) => item.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
        expect(written[0]!.find((item) => item.id === 'D')).toMatchObject({ x: 9, y: 2 });
        expect(written[0]!.find((item) => item.id === 'F')).toMatchObject({ x: 8, y: 4 });
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 2 } }]);
        expect(liveText()).toBe('Average turnaround dropped at column 10 of 12, row 3.');
        await flushPromises();
        expect(document.activeElement).toBe(moveOf('D'));
        expect(order()).toEqual(['A', 'B', 'C', 'E', 'D', 'F']);
        expect(hint()).toBeNull();
    });

    it('picks up and drops with Enter, and goes to either end with Home and End', async () => {
        await make();
        moveOf('B').focus();
        await keys('Enter', 'End');
        expect(liveText()).toBe('Column 10 of 12, row 1. Pushed down: 2.');
        await keys('Home');
        expect(liveText()).toBe('Column 1 of 12, row 1. Pushed down: 2.');
        await keys('Enter');
        expect(moves).toEqual([{ id: 'B', from: { x: 3, y: 0 }, to: { x: 0, y: 0 } }]);
    });

    it('clamps at an end and says the place again', async () => {
        await make();
        moveOf('D').focus();
        await keys(' ', 'ArrowRight');
        expect(liveText()).toBe('Column 10 of 12, row 1.');
        await keys('ArrowUp');
        expect(liveText()).toBe('Column 10 of 12, row 1.');
        await keys(' ');
        // A drop where it started writes nothing back.
        expect(written).toHaveLength(0);
        expect(moves).toHaveLength(0);
    });

    it('moves in the reading direction under rtl', async () => {
        reset();
        const wrapper = mount(
            defineComponent({ setup: () => () => h('div', { dir: 'rtl' }, [h(Host)]) }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        moveOf('B').focus();
        await keys(' ', 'ArrowLeft');
        expect(liveText()).toBe('Column 5 of 12, row 1. Pushed down: 3.');
        await keys('ArrowRight', 'ArrowRight');
        expect(liveText()).toBe('Column 3 of 12, row 1. Pushed down: 2.');
    });

    it('puts everything back on Escape, emits nothing and says where it is', async () => {
        await make();
        moveOf('D').focus();
        const reached: string[] = [];
        document.body.addEventListener('keydown', (event) => reached.push(event.key));
        await keys(' ', 'ArrowDown', 'ArrowDown');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(reached).not.toContain('Escape');
        expect(rowOf('F')).toBe('3 / span 4');
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(document.activeElement).toBe(moveOf('D'));
    });

    it('lets Escape pass at rest', async () => {
        await make();
        moveOf('D').focus();
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(false);
    });

    it('consumes Escape inside a dialog, and the next one is the dialog’s', async () => {
        reset();
        const open = ref(true);
        const wrapper = mount(inDialog(open), { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
        moveOf('D').focus();
        await keys(' ', 'ArrowDown', 'Escape');
        expect(open.value).toBe(true);
        expect(written).toHaveLength(0);
        await keys('Escape');
        expect(open.value).toBe(false);
    });

    it('keeps a dialog open under a held Escape', async () => {
        reset();
        const open = ref(true);
        const wrapper = mount(inDialog(open), { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        await hold(document.activeElement!, 'Escape');
        expect(open.value).toBe(true);
        expect(rowOf('F')).toBe('3 / span 4');
    });

    it('drops on Tab and lets the focus move on', async () => {
        await make();
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        const down = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        moveOf('D').dispatchEvent(down);
        await flushPromises();
        expect(down.defaultPrevented).toBe(false);
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 1 } }]);
        expect(hint()).toBeNull();
    });

    it('puts everything back when the focus leaves by anything but Tab', async () => {
        await make();
        const outside = document.createElement('button');
        document.body.append(outside);
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        outside.focus();
        await wait(20);
        expect(rowOf('F')).toBe('3 / span 4');
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(hint()).toBeNull();
    });

    it('resizes by keyboard within the limits, with a readout', async () => {
        await make();
        resizeOf('A').focus();
        await keys(' ');
        expect(liveText()).toBe('Resizing On the bench, 3 wide, 2 tall.');
        expect(readout()?.textContent).toBe('3 × 2');
        expect(readout()?.getAttribute('aria-hidden')).toBe('true');
        await keys('ArrowDown');
        expect(liveText()).toBe('3 wide, 3 tall. Pushed down: 1.');
        expect(rowOf('E')).toBe('4 / span 4');
        await keys('ArrowDown');
        expect(liveText()).toBe('On the bench is at most 3 tall.');
        expect(readout()?.textContent).toBe('3 × 3 · at most');
        expect(rowOf('E')).toBe('4 / span 4');
        await keys('ArrowLeft');
        expect(liveText()).toBe('2 wide, 3 tall. Pushed down: 1.');
        expect(readout()?.textContent).toBe('2 × 3');
        await keys('ArrowLeft');
        expect(liveText()).toBe('On the bench is at least 2 wide.');
        expect(readout()?.textContent).toBe('2 × 3 · at least');
        await keys('Enter');
        expect(written).toHaveLength(1);
        expect(written[0]!.find((item) => item.id === 'A')).toMatchObject({ w: 2, h: 3 });
        expect(resizes).toEqual([{ id: 'A', from: { w: 3, h: 2 }, to: { w: 2, h: 3 } }]);
        expect(liveText()).toBe('On the bench is 2 wide, 3 tall.');
        expect(readout()).toBeNull();
        await flushPromises();
        expect(document.activeElement).toBe(resizeOf('A'));
    });

    it('puts the size back on Escape', async () => {
        await make();
        resizeOf('A').focus();
        await keys(' ', 'ArrowDown', 'Escape');
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. On the bench is back to 3 wide, 2 tall.');
        expect(rowOf('E')).toBe('3 / span 4');
    });

    it('ignores a held Space and a held Enter', async () => {
        await make();
        moveOf('D').focus();
        await hold(document.activeElement!, ' ');
        expect(hint()).not.toBeNull();
        await keys('ArrowDown');
        await hold(document.activeElement!, 'Enter');
        expect(hint()).toBeNull();
        expect(written).toHaveLength(1);
    });

    it('does nothing on a pointer’s click, and picks up on a click with no pointer', async () => {
        await make();
        moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        await flushPromises();
        expect(hint()).toBeNull();
        moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
        await flushPromises();
        expect(hint()).not.toBeNull();
        expect(document.activeElement).toBe(moveOf('D'));
        expect(liveText()).toBe('Average turnaround picked up, column 10 of 12, row 1.');
        moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
        await flushPromises();
        expect(hint()).toBeNull();
    });

    it('keeps a carry through a parent that hands over a new array on every render', async () => {
        reset();
        const layout = ref(BASE.slice());
        const tick = ref(0);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h('div', { 'data-tick': tick.value }, [
                        h(DashboardGrid, {
                            modelValue: layout.value.map((item) => ({ ...item })),
                            label: 'Workshop overview',
                            editing: true,
                            'onUpdate:modelValue': (next: DashboardItem[]) => {
                                written.push(next);
                                layout.value = next;
                            },
                        }),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        tick.value += 1;
        await flushPromises();
        expect(hint()).not.toBeNull();
        expect(rowOf('D')).toBe('2 / span 2');
        await keys('ArrowDown', ' ');
        expect(written.at(-1)!.find((item) => item.id === 'D')).toMatchObject({ y: 2 });
    });

    it('ends a carry when the widget is removed, says so and moves the focus on', async () => {
        reset();
        const layout = ref(BASE.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(DashboardGrid, {
                        modelValue: layout.value,
                        label: 'Workshop overview',
                        editing: true,
                    }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        layout.value = layout.value.filter((item) => item.id !== 'D');
        await flushPromises();
        await wait();
        expect(hint()).toBeNull();
        expect(liveText()).toBe('Average turnaround was removed.');
        expect(document.activeElement).toBe(moveOf('E'));
    });

    it('cancels, and says so, when edit mode ends during a carry', async () => {
        const wrapper = await make();
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        await wrapper.setProps({ gridProps: { editing: false } });
        await flushPromises();
        expect(hint()).toBeNull();
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(written).toHaveLength(0);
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
                        [h(Host)],
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        moveOf('D').focus();
        await keys('Enter', 'ArrowDown', 'Enter');
        for (const button of document.querySelectorAll<HTMLButtonElement>('form button')) {
            expect(button.type).toBe('button');
        }
        expect(submitted).toHaveLength(0);
    });

    it('takes its window listeners away when it unmounts mid-carry', async () => {
        const wrapper = await make();
        moveOf('D').focus();
        await keys(' ');
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.body.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(false);
    });

    it('cancels, and says so, when the grid turns narrow during a carry', async () => {
        const report = stubObserver();
        await make();
        await report(1188);
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        await report(700);
        expect(hint()).toBeNull();
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(written).toHaveLength(0);
        expect(moves).toHaveLength(0);
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.body.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(false);
    });

    it('takes the click a modified Space or Enter makes as nothing', async () => {
        await make();
        for (const key of [' ', 'Enter']) {
            for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) {
                const handle = moveOf('D');
                handle.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key,
                        [modifier]: true,
                        bubbles: true,
                        cancelable: true,
                    }),
                );
                handle.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
                await flushPromises();
                expect(hint()).toBeNull();
            }
        }
        // The next activation with no key behind it still picks up.
        moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
        await flushPromises();
        expect(hint()).not.toBeNull();
    });

    it('resizes in the reading direction under rtl: ArrowLeft widens', async () => {
        reset();
        const wrapper = mount(
            defineComponent({ setup: () => () => h('div', { dir: 'rtl' }, [h(Host)]) }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        resizeOf('A').focus();
        await keys(' ', 'ArrowLeft');
        expect(readout()?.textContent).toBe('4 × 2');
        await keys('ArrowRight', 'ArrowRight');
        expect(readout()?.textContent).toBe('2 × 2');
        await keys('Enter');
        expect(resizes).toEqual([{ id: 'A', from: { w: 3, h: 2 }, to: { w: 2, h: 2 } }]);
    });

    it('takes the last line away when edit mode ends, also on a narrow grid', async () => {
        const report = stubObserver();
        const wrapper = await make();
        await report(1188);
        moveOf('D').focus();
        await keys(' ', 'ArrowDown', 'Enter');
        expect(live()).not.toBeNull();
        await report(700);
        await wrapper.setProps({ gridProps: { editing: false } });
        await flushPromises();
        expect(live()).toBeNull();
    });

    it('takes the last line away when edit mode ends as the carried widget is removed', async () => {
        reset();
        const layout = ref(BASE.slice());
        const editing = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(DashboardGrid, {
                        modelValue: layout.value,
                        label: 'Workshop overview',
                        editing: editing.value,
                    }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        moveOf('D').focus();
        await keys(' ', 'ArrowDown');
        layout.value = layout.value.filter((item) => item.id !== 'D');
        editing.value = false;
        await flushPromises();
        await wait();
        expect(live()).toBeNull();
    });

    it('finds its own widgets, never those of a grid a widget holds', async () => {
        reset();
        const inner = [{ id: 'D', label: 'Spokes in stock', x: 0, y: 0, w: 2, h: 1 }];
        const wrapper = mount(Host, {
            props: { start: BASE },
            slots: {
                item: ({ item }: { item: DashboardItem }) =>
                    item.id === 'A'
                        ? h(DashboardGrid, {
                              modelValue: inner,
                              label: 'Spoke shelf',
                              editing: true,
                          })
                        : item.label,
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        const outer = document.querySelector<HTMLElement>(
            '[data-slot="dashboard-grid-item"][data-item="D"]:not([data-slot="dashboard-grid-item"] *)',
        )!;
        const handle = outer.querySelector<HTMLElement>('[data-slot="dashboard-grid-move"]')!;
        expect(itemOf('D')).not.toBe(outer);
        handle.focus();
        await keys(' ', 'ArrowDown');
        await flushPromises();
        expect(document.activeElement).toBe(handle);
        expect(hint()).not.toBeNull();
        await keys('Enter');
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 1 } }]);
        expect(document.activeElement).toBe(handle);
    });
});

describe('compact="vertical"', () => {
    /** One column of three, with two gaps in it. */
    const GAPPED: DashboardItem[] = [
        { id: 'P', label: 'On the bench', x: 0, y: 0, w: 4, h: 2 },
        { id: 'Q', label: 'Due today', x: 0, y: 3, w: 4, h: 2 },
        { id: 'R', label: 'Ready for pick-up', x: 0, y: 8, w: 4, h: 1 },
    ];
    const rows = () => ['P', 'Q', 'R'].map(rowOf);

    it('draws a layout with gaps without them, and writes nothing for it', async () => {
        await make({}, GAPPED);
        expect(rows()).toEqual(['1 / span 2', '4 / span 2', '9 / span 1']);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await make({ compact: 'vertical' }, GAPPED);
        expect(rows()).toEqual(['1 / span 2', '3 / span 2', '5 / span 1']);
        expect(written).toEqual([]);
        // Picked up and put down where it is: still nothing.
        moveOf('Q').focus();
        await keys(' ', ' ');
        expect(liveText()).toBe('Due today dropped at column 1 of 12, row 3.');
        resizeOf('Q').focus();
        await keys(' ', ' ');
        expect(written).toEqual([]);
        expect(moves).toEqual([]);
        expect(resizes).toEqual([]);
    });

    it('goes from place to place, draws, says and drops the row the widget ends in', async () => {
        await make({ compact: 'vertical' }, GAPPED);
        moveOf('P').focus();
        await keys(' ', 'ArrowDown');
        expect(rows()).toEqual(['3 / span 2', '1 / span 2', '5 / span 1']);
        expect(liveText()).toBe('Column 1 of 12, row 3.');
        await keys('ArrowDown');
        expect(rows()).toEqual(['4 / span 2', '1 / span 2', '3 / span 1']);
        expect(liveText()).toBe('Column 1 of 12, row 4.');
        // The last place: it stays, and says so.
        await keys('ArrowDown');
        expect(liveText()).toBe('Column 1 of 12, row 4.');
        await keys(' ');
        expect(liveText()).toBe('On the bench dropped at column 1 of 12, row 4.');
        expect(written).toHaveLength(1);
        expect(written[0]!.map((item) => [item.id, item.y])).toEqual([
            ['P', 3],
            ['Q', 0],
            ['R', 2],
        ]);
        expect(moves).toEqual([{ id: 'P', from: { x: 0, y: 0 }, to: { x: 0, y: 3 } }]);
    });

    it('says what it pushed down on the way up, and Escape puts everything back', async () => {
        await make({ compact: 'vertical' }, GAPPED);
        moveOf('R').focus();
        await keys(' ', 'ArrowUp');
        expect(liveText()).toBe('Column 1 of 12, row 3. Pushed down: 1.');
        await keys('Escape');
        expect(rows()).toEqual(['1 / span 2', '3 / span 2', '5 / span 1']);
        expect(liveText()).toBe('Cancelled. Ready for pick-up is back at column 1 of 12, row 5.');
        expect(written).toEqual([]);
    });

    it('raises a widget made narrower than what held it, and says its new place', async () => {
        await make({ compact: 'vertical' }, [
            { id: 'P', label: 'On the bench', x: 2, y: 0, w: 2, h: 2 },
            { id: 'Q', label: 'Due today', x: 0, y: 2, w: 3, h: 1 },
        ]);
        resizeOf('Q').focus();
        await keys(' ', 'ArrowLeft');
        expect(rowOf('Q')).toBe('1 / span 1');
        expect(liveText()).toBe('2 wide, 1 tall. Column 1 of 12, row 1.');
        await keys(' ');
        expect(liveText()).toBe('Due today is 2 wide, 1 tall. Column 1 of 12, row 1.');
        expect(written[0]!.map((item) => item.y)).toEqual([0, 0]);
    });

    it('orders the widgets by the layout as it is drawn', async () => {
        const start: DashboardItem[] = [
            { id: 'P', label: 'On the bench', x: 0, y: 0, w: 4, h: 3 },
            { id: 'Q', label: 'Due today', x: 0, y: 3, w: 4, h: 1 },
            { id: 'R', label: 'Ready for pick-up', x: 4, y: 4, w: 4, h: 1 },
        ];
        await make({ compact: 'vertical' }, start);
        expect(order()).toEqual(['P', 'R', 'Q']);
    });
});
