import type { DashboardItem } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import DashboardGrid from './DashboardGrid.vue';
import { dashboardGridCollapse } from './dashboardGridClasses';

const BASE: DashboardItem[] = [
    { id: 'A', label: 'On the bench', x: 0, y: 0, w: 3, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 3 },
    { id: 'B', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
    { id: 'C', label: 'Parts below reorder level', x: 6, y: 0, w: 3, h: 2 },
    { id: 'D', label: 'Average turnaround', x: 9, y: 0, w: 3, h: 2 },
    { id: 'E', label: 'Jobs in, last 8 weeks', x: 0, y: 2, w: 8, h: 4 },
    { id: 'F', label: 'Due today', x: 8, y: 2, w: 4, h: 4 },
];

const mounted: VueWrapper[] = [];
let layout: MockInstance | null = null;
/** Whether `layOut` lays the columns out from the right, as a grid under `dir="rtl"` is. */
let rightToLeft = false;
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    layout?.mockRestore();
    layout = null;
    rightToLeft = false;
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/** `a / span b` as its two numbers. */
const span = (value: string) => value.split('/').map((part) => Number(part.replace('span', '')));

/**
 * jsdom lays nothing out: the page's figures, a 1188px grid from the top-left corner with 12
 * columns of 88px, 56px rows and a 12px gap, so a column step is 100px and a row step 68px; each
 * widget where its custom properties put it, its first column at the right under `rightToLeft`.
 */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const element = this as HTMLElement;
        const slot = element.dataset.slot;
        if (slot === 'dashboard-grid-item') {
            const [column, w] = span(element.style.getPropertyValue('--dashboard-grid-column'));
            const [row, h] = span(element.style.getPropertyValue('--dashboard-grid-row'));
            const width = w! * 100 - 12;
            const start = (column! - 1) * 100;
            const left = rightToLeft ? 1188 - start - width : start;
            return rect(left, (row! - 1) * 68, width, h! * 68 - 12);
        }
        if (slot === 'dashboard-grid-grid' || slot === 'dashboard-grid') {
            return rect(0, 0, 1188, 8 * 68 - 12);
        }
        return rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        // jsdom's default is false, and the engine takes only a primary pointer (ADR 0028).
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        ...init,
    });
}
async function pressAt(target: Element, x: number, y: number, init: PointerEventInit = {}) {
    target.dispatchEvent(pointer('pointerdown', x, y, init));
    await flushPromises();
}
async function moveTo(x: number, y: number, init: PointerEventInit = {}) {
    window.dispatchEvent(pointer('pointermove', x, y, init));
    await flushPromises();
}
async function releaseAt(x: number, y: number) {
    window.dispatchEvent(pointer('pointerup', x, y));
    await flushPromises();
}

const written: DashboardItem[][] = [];
const moves: unknown[] = [];
const resizes: unknown[] = [];

/** A caller that owns the layout and takes every new one, as the grid expects. */
const Host = defineComponent({
    props: {
        start: { type: Array as PropType<DashboardItem[]>, default: () => BASE },
        editing: { type: Boolean, default: true },
        compact: { type: String as PropType<'vertical'>, default: undefined },
    },
    setup(props, { expose, slots }) {
        const items = ref(props.start.slice());
        expose({ items });
        return () =>
            h(
                DashboardGrid,
                {
                    modelValue: items.value,
                    label: 'Workshop overview',
                    editing: props.editing,
                    compact: props.compact,
                    'onUpdate:modelValue': (next: DashboardItem[]) => {
                        written.push(next);
                        items.value = next;
                    },
                    onMove: (move: unknown) => moves.push(move),
                    onResize: (resize: unknown) => resizes.push(resize),
                },
                slots,
            );
    },
});

async function make(slots: Record<string, unknown> = {}) {
    layOut();
    const wrapper = mount(Host, { slots, attachTo: document.body } as never);
    mounted.push(wrapper as VueWrapper);
    await wait();
    return wrapper as unknown as VueWrapper & { vm: { items: DashboardItem[] } };
}

const itemOf = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="dashboard-grid-item"][data-item="${id}"]`)!;
const moveOf = (id: string) =>
    itemOf(id).querySelector<HTMLElement>('[data-slot="dashboard-grid-move"]')!;
const resizeOf = (id: string) =>
    itemOf(id).querySelector<HTMLElement>('[data-slot="dashboard-grid-resize"]')!;
const columnOf = (element: HTMLElement) =>
    element.style.getPropertyValue('--dashboard-grid-column');
const rowOf = (element: HTMLElement) => element.style.getPropertyValue('--dashboard-grid-row');
const liveText = () =>
    document
        .querySelector('[data-slot="dashboard-grid-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const slot = () => document.querySelector<HTMLElement>('[data-slot="dashboard-grid-slot"]');
const copy = () => document.querySelector<HTMLElement>('[data-slot="dashboard-grid-copy"]');
const readout = () => document.querySelector('[data-slot="dashboard-grid-readout"]');

/** The listeners on the window and the document still registered, by type, function and phase. */
function listenerLedger() {
    const live = new Set<string>();
    const ids = new WeakMap<object, number>();
    let next = 0;
    const idOf = (fn: unknown) => {
        if (typeof fn !== 'function' && (typeof fn !== 'object' || fn === null)) return 0;
        if (!ids.has(fn)) ids.set(fn, (next += 1));
        return ids.get(fn)!;
    };
    const keyOf = (name: string, args: unknown[]) => {
        const options = args[2];
        const capture =
            typeof options === 'boolean'
                ? options
                : Boolean((options as AddEventListenerOptions | undefined)?.capture);
        return `${name}:${String(args[0])}:${idOf(args[1])}:${capture}`;
    };
    const spies = (
        [
            [window, 'window'],
            [document, 'document'],
        ] as const
    ).flatMap(([target, name]) => {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        return [
            vi.spyOn(target, 'addEventListener').mockImplementation((...args: unknown[]) => {
                live.add(keyOf(name, args));
                (add as (...rest: unknown[]) => void)(...args);
            }),
            vi.spyOn(target, 'removeEventListener').mockImplementation((...args: unknown[]) => {
                live.delete(keyOf(name, args));
                (remove as (...rest: unknown[]) => void)(...args);
            }),
        ];
    });
    return {
        open: () => live.size,
        restore: () => spies.forEach((spy) => spy.mockRestore()),
    };
}

describe('DashboardGrid by pointer', () => {
    beforeEach(() => {
        written.length = 0;
        moves.length = 0;
        resizes.length = 0;
    });

    it('moves a widget: a ghost, a copy and a slot, what is in the way pushed live', async () => {
        await make();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        expect(liveText()).toBe('Due today picked up, column 9 of 12, row 3.');
        expect(itemOf('F').className).toContain('opacity-40');
        expect(rowOf(itemOf('F'))).toBe('3 / span 4');
        expect(copy()?.className).toContain('ring-2 ring-primary');
        expect(copy()?.getAttribute('aria-hidden')).toBe('true');
        expect(copy()?.hasAttribute('inert')).toBe(true);
        expect(copy()?.style.left).toBe('0px');
        expect(slot()?.getAttribute('aria-hidden')).toBe('true');
        expect(columnOf(slot()!)).toBe('1 / span 4');
        expect(rowOf(slot()!)).toBe('3 / span 4');
        expect(rowOf(itemOf('E'))).toBe('7 / span 4');
        expect(document.activeElement).toBe(moveOf('F'));
        expect(document.querySelector('[data-slot="dashboard-grid-hint"]')).toBeNull();
        await wait(320);
        expect(liveText()).toBe('Column 1 of 12, row 3. Pushed down: 1.');
        await releaseAt(10, 150);
        expect(written).toHaveLength(1);
        expect(written[0]!.find((item) => item.id === 'F')).toMatchObject({ x: 0, y: 2 });
        expect(written[0]!.find((item) => item.id === 'E')).toMatchObject({ x: 0, y: 6 });
        expect(moves).toEqual([{ id: 'F', from: { x: 8, y: 2 }, to: { x: 0, y: 2 } }]);
        expect(liveText()).toBe('Due today dropped at column 1 of 12, row 3.');
        expect(copy()).toBeNull();
        expect(slot()).toBeNull();
        await wait();
        expect(document.activeElement).toBe(moveOf('F'));
    });

    it('puts what it pushed back when the pointer moves back, and pushes nothing twice', async () => {
        await make();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        expect(rowOf(itemOf('E'))).toBe('7 / span 4');
        await moveTo(810, 150);
        expect(rowOf(itemOf('E'))).toBe('3 / span 4');
        expect(columnOf(slot()!)).toBe('9 / span 4');
        await releaseAt(810, 150);
        expect(written).toHaveLength(0);
        expect(moves).toHaveLength(0);
    });

    it('puts everything back on a release out of reach', async () => {
        await make();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        await moveTo(10, 2000);
        await releaseAt(10, 2000);
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Due today is back at column 9 of 12, row 3.');
        expect(rowOf(itemOf('E'))).toBe('3 / span 4');
        expect(copy()).toBeNull();
    });

    it('consumes the Escape that cancels a drag in a dialog, and the next Escape is the dialog’s', async () => {
        layOut();
        const open = ref(true);
        const wrapper = mount(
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
                        () => h(Host),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        const escape = () =>
            (document.activeElement ?? document.body).dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
        escape();
        await flushPromises();
        expect(open.value).toBe(true);
        expect(copy()).toBeNull();
        expect(liveText()).toBe('Cancelled. Due today is back at column 9 of 12, row 3.');
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await releaseAt(10, 150);
        expect(written).toEqual([]);
        await wait();
        escape();
        await flushPromises();
        await wait(20);
        expect(open.value).toBe(false);
    });

    it('resizes a widget by its corner: drawn lifted, the others pushed, a readout', async () => {
        await make();
        await pressAt(resizeOf('C'), 880, 118);
        await moveTo(880, 122);
        await moveTo(880, 186);
        expect(liveText()).toBe('Resizing Parts below reorder level, 3 wide, 2 tall.');
        expect(itemOf('C').className).toContain('ring-primary');
        expect(rowOf(itemOf('C'))).toBe('1 / span 3');
        expect(rowOf(itemOf('E'))).toBe('4 / span 4');
        expect(rowOf(itemOf('F'))).toBe('4 / span 4');
        expect(readout()?.textContent).toBe('3 × 3');
        expect(document.activeElement).toBe(resizeOf('C'));
        await wait(320);
        expect(liveText()).toBe('3 wide, 3 tall. Pushed down: 2.');
        await releaseAt(880, 186);
        expect(written).toHaveLength(1);
        expect(resizes).toEqual([{ id: 'C', from: { w: 3, h: 2 }, to: { w: 3, h: 3 } }]);
        expect(liveText()).toBe('Parts below reorder level is 3 wide, 3 tall.');
        expect(readout()).toBeNull();
    });

    it('stops a resize at a limit and names it', async () => {
        await make();
        await pressAt(resizeOf('A'), 280, 118);
        await moveTo(280, 122);
        await moveTo(280, 254);
        expect(rowOf(itemOf('A'))).toBe('1 / span 3');
        expect(readout()?.textContent).toBe('3 × 3 · at most');
        await wait(320);
        expect(liveText()).toBe('On the bench is at most 3 tall.');
        await releaseAt(280, 254);
        expect(resizes).toEqual([{ id: 'A', from: { w: 3, h: 2 }, to: { w: 3, h: 3 } }]);
    });

    it('takes a press that does not move as nothing, and the keys work as before', async () => {
        await make();
        await pressAt(moveOf('D'), 910, 10);
        await moveTo(911, 11);
        await releaseAt(911, 11);
        moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        await flushPromises();
        expect(document.querySelector('[data-slot="dashboard-grid-hint"]')).toBeNull();
        expect(copy()).toBeNull();
        moveOf('D').focus();
        const key = (k: string) =>
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
            );
        key(' ');
        await flushPromises();
        expect(document.querySelector('[data-slot="dashboard-grid-hint"]')).not.toBeNull();
        key('ArrowDown');
        await flushPromises();
        key(' ');
        await flushPromises();
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 1 } }]);
    });

    it('drags only with the primary pointer and the main button', async () => {
        await make();
        await pressAt(moveOf('F'), 810, 150, { button: 2, buttons: 2 });
        await moveTo(10, 150, { buttons: 2 });
        expect(copy()).toBeNull();
        await releaseAt(10, 150);
        await pressAt(moveOf('F'), 810, 150, { isPrimary: false });
        await moveTo(10, 150);
        expect(copy()).toBeNull();
        await releaseAt(10, 150);
        expect(written).toEqual([]);
    });

    it('blocks text selection while it drags and gives it back; the touch action is the handles’', async () => {
        await make();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(10, 150);
        expect(document.documentElement.style.userSelect).toBe('none');
        await releaseAt(10, 150);
        expect(document.documentElement.style.userSelect).toBe('');
        expect(moveOf('F').className).toContain('touch-manipulation');
        expect(resizeOf('F').className).toContain('touch-manipulation');
        const others = [
            document.querySelector('[data-slot="dashboard-grid"]')!,
            document.querySelector('[data-slot="dashboard-grid-grid"]')!,
            itemOf('F'),
        ];
        others.forEach((element) => expect(element.className).not.toMatch(/touch-/));
    });

    it('ends the drag, and says so, when the parent removes the dragged widget', async () => {
        const wrapper = await make();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(10, 150);
        wrapper.vm.items = wrapper.vm.items.filter((item) => item.id !== 'F');
        await flushPromises();
        await wait();
        expect(liveText()).toBe('Due today was removed.');
        expect(copy()).toBeNull();
        expect(slot()).toBeNull();
        await releaseAt(10, 150);
        expect(written).toEqual([]);
    });

    it('puts no id and no name in the document twice while dragging', async () => {
        await make({
            item: ({ item }: { item: DashboardItem }) =>
                h('span', [
                    h('label', { for: `note-${item.id}` }, 'Note'),
                    h('input', { id: `note-${item.id}`, name: `note-${item.id}` }),
                ]),
        });
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(10, 150);
        expect(copy()).not.toBeNull();
        expect(copy()!.textContent).toContain('Note');
        const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
        const names = [...document.querySelectorAll('[name]')].map((element) =>
            element.getAttribute('name'),
        );
        expect(new Set(ids).size).toBe(ids.length);
        expect(new Set(names).size).toBe(names.length);
        await releaseAt(10, 150);
    });

    it('leaves no listener behind after a drop, a cancel and an unmount', async () => {
        const wrapper = await make();
        const ledger = listenerLedger();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(10, 150);
        expect(ledger.open()).toBeGreaterThan(0);
        await releaseAt(10, 150);
        await wait();
        expect(ledger.open()).toBe(0);
        await pressAt(resizeOf('A'), 280, 118);
        await moveTo(280, 190);
        window.dispatchEvent(pointer('pointercancel', 280, 190));
        await flushPromises();
        await wait();
        expect(ledger.open()).toBe(0);
        await pressAt(moveOf('D'), 910, 10);
        await moveTo(10, 10);
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        await wait();
        expect(ledger.open()).toBe(0);
        expect(document.documentElement.style.userSelect).toBe('');
        ledger.restore();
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

    it('cancels a drag, and says so, when the grid turns narrow under it', async () => {
        const report = stubObserver();
        await make();
        await report(1188);
        const ledger = listenerLedger();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        expect(slot()).not.toBeNull();
        await report(700);
        await wait();
        expect(liveText()).toBe('Cancelled. Due today is back at column 9 of 12, row 3.');
        expect(copy()).toBeNull();
        expect(slot()).toBeNull();
        // A cancel with the button still down watches for its release, to swallow that click.
        await releaseAt(10, 150);
        await wait();
        expect(written).toEqual([]);
        expect(moves).toEqual([]);
        expect(ledger.open()).toBe(0);
        ledger.restore();
    });

    it('cancels a drag, and says so, when edit mode ends under it', async () => {
        const wrapper = await make();
        const ledger = listenerLedger();
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        await wrapper.setProps({ editing: false });
        await flushPromises();
        await wait();
        expect(liveText()).toBe('Cancelled. Due today is back at column 9 of 12, row 3.');
        expect(copy()).toBeNull();
        expect(slot()).toBeNull();
        // A cancel with the button still down watches for its release, to swallow that click.
        await releaseAt(10, 150);
        await wait();
        expect(written).toEqual([]);
        expect(moves).toEqual([]);
        expect(ledger.open()).toBe(0);
        ledger.restore();
    });

    it('draws the slot full width wherever the grid collapses, as every widget is', async () => {
        const report = stubObserver();
        await make();
        await report(1188);
        await pressAt(moveOf('F'), 810, 150);
        await moveTo(806, 150);
        await moveTo(10, 150);
        const tokens = slot()!.className.split(' ');
        for (const token of dashboardGridCollapse('md').wide.split(' ')) {
            expect(tokens).toContain(token);
        }
        await releaseAt(10, 150);
    });

    async function makeRtl() {
        rightToLeft = true;
        layOut();
        const wrapper = mount(
            defineComponent({ setup: () => () => h('div', { dir: 'rtl' }, [h(Host)]) }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
    }

    it('moves a widget in the reading direction under rtl', async () => {
        await makeRtl();
        await pressAt(moveOf('F'), 378, 150);
        await moveTo(374, 150);
        await moveTo(1178, 150);
        expect(columnOf(slot()!)).toBe('1 / span 4');
        await releaseAt(1178, 150);
        expect(written).toHaveLength(1);
        expect(moves).toEqual([{ id: 'F', from: { x: 8, y: 2 }, to: { x: 0, y: 2 } }]);
    });

    it('resizes a widget by its corner in the reading direction under rtl', async () => {
        await makeRtl();
        await pressAt(resizeOf('C'), 308, 118);
        await moveTo(308, 122);
        await moveTo(208, 186);
        expect(readout()?.textContent).toBe('4 × 3');
        await releaseAt(208, 186);
        expect(resizes).toEqual([{ id: 'C', from: { w: 3, h: 2 }, to: { w: 4, h: 3 } }]);
    });
});

describe('compact="vertical" under a pointer', () => {
    const GAPPED: DashboardItem[] = [
        { id: 'P', label: 'On the bench', x: 0, y: 0, w: 4, h: 2 },
        { id: 'Q', label: 'Due today', x: 0, y: 3, w: 4, h: 2 },
        { id: 'R', label: 'Ready for pick-up', x: 0, y: 8, w: 4, h: 1 },
    ];

    it('marks the row the widget ends in, says it once and drops it there', async () => {
        layOut();
        const wrapper = mount(Host, {
            props: { start: GAPPED, compact: 'vertical' },
            attachTo: document.body,
        });
        mounted.push(wrapper as VueWrapper);
        await wait();
        await pressAt(moveOf('P'), 20, 16);
        // One row down it would rise again: the slot stays where the widget is.
        await moveTo(20, 16 + 68);
        expect(rowOf(slot()!)).toBe('1 / span 2');
        await moveTo(20, 16 + 2 * 68);
        expect(rowOf(slot()!)).toBe('3 / span 2');
        expect(rowOf(itemOf('Q'))).toBe('1 / span 2');
        // Below the last widget there is one place, however far down the pointer is.
        await moveTo(20, 16 + 5 * 68);
        expect(rowOf(slot()!)).toBe('4 / span 2');
        await wait(330);
        expect(liveText()).toBe('Column 1 of 12, row 4.');
        const said = document.querySelector('[data-slot="dashboard-grid-live"]')!.textContent;
        await moveTo(20, 16 + 6 * 68);
        await wait(330);
        expect(document.querySelector('[data-slot="dashboard-grid-live"]')!.textContent).toBe(said);
        await releaseAt(20, 16 + 6 * 68);
        expect(liveText()).toBe('On the bench dropped at column 1 of 12, row 4.');
        expect(written.at(-1)!.map((item) => item.y)).toEqual([3, 0, 2]);
        expect(moves.at(-1)).toEqual({ id: 'P', from: { x: 0, y: 0 }, to: { x: 0, y: 3 } });
    });
});
