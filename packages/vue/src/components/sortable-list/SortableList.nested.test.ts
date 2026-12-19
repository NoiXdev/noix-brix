import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import SortableList from './SortableList.vue';
import type { SortableItem } from './sortableItem';

/** The sections of a service, and the steps of each; one step shares the id of a section. */
const SECTIONS: SortableItem[] = [
    { id: 'frame', label: 'Frame and fork' },
    { id: 'drivetrain', label: 'Drivetrain' },
    { id: 'brakes', label: 'Brakes' },
];
const STEPS: Record<string, SortableItem[]> = {
    frame: [{ id: 'inspect', label: 'Inspect frame' }],
    drivetrain: [
        { id: 'chain', label: 'Lube chain' },
        { id: 'gears', label: 'Index gears' },
    ],
    brakes: [
        { id: 'brakes', label: 'Adjust brakes' },
        { id: 'pads', label: 'Check pads' },
    ],
};

const mounted: VueWrapper[] = [];
let layout: MockInstance | null = null;
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const outerOrders: SortableItem[][] = [];
const innerOrders: { section: string; items: SortableItem[] }[] = [];

/** A caller that owns both levels: the sections, and the steps of each section. */
const Host = defineComponent({
    setup() {
        const sections = ref(SECTIONS.slice());
        const steps = ref<Record<string, SortableItem[]>>(
            Object.fromEntries(Object.entries(STEPS).map(([key, list]) => [key, list.slice()])),
        );
        return () =>
            h(
                SortableList,
                {
                    items: sections.value,
                    label: 'Service sections',
                    onReorder: (next: SortableItem[]) => {
                        outerOrders.push(next);
                        sections.value = next;
                    },
                },
                {
                    list: ({ item }: { item: SortableItem }) =>
                        h(SortableList, {
                            items: steps.value[item.id] ?? [],
                            label: `${item.label} steps`,
                            onReorder: (next: SortableItem[]) => {
                                innerOrders.push({ section: item.id, items: next });
                                steps.value = { ...steps.value, [item.id]: next };
                            },
                        }),
                },
            );
    },
});

async function make() {
    outerOrders.length = 0;
    innerOrders.length = 0;
    const wrapper = mount(Host, { attachTo: document.body });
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
const outerList = () => document.querySelector<HTMLElement>('[data-slot="sortable-list"] > ul')!;
const outerOrder = () =>
    [...outerList().querySelectorAll<HTMLElement>(':scope > [data-slot="sortable-list-item"]')].map(
        (row) => row.dataset.item,
    );
const innerOrder = (section: string) =>
    [
        ...outerList()
            .querySelector(`:scope > [data-item="${section}"] [data-slot="sortable-list"] > ul`)!
            .querySelectorAll<HTMLElement>(':scope > [data-slot="sortable-list-item"]'),
    ].map((row) => row.dataset.item);

async function key(target: HTMLElement, name: string) {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
    await flushPromises();
    await wait();
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}
/** jsdom lays nothing out: every row is 40px tall from y = 100, in document order. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rows = [...document.querySelectorAll('[data-slot="sortable-list-item"]')];
        const at = rows.indexOf(this);
        if (at >= 0) return rect(0, 100 + at * 40, 300, 40);
        if (this.tagName === 'UL') return rect(0, 100, 300, rows.length * 40);
        return rect(0, 0, 0, 0);
    });
}
function pointer(type: string, x: number, y: number) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });
}
async function pressAt(target: Element, x: number, y: number) {
    target.dispatchEvent(pointer('pointerdown', x, y));
    await flushPromises();
}
async function moveTo(x: number, y: number) {
    window.dispatchEvent(pointer('pointermove', x, y));
    await flushPromises();
}
async function releaseAt(x: number, y: number) {
    window.dispatchEvent(pointer('pointerup', x, y));
    await flushPromises();
}

describe('SortableList with a nested list', () => {
    it("an outer list's handle keys never reach a nested list's rows", async () => {
        await make();
        const brakes = handle('Brakes');
        brakes.focus();
        await key(brakes, ' ');
        await key(handle('Brakes'), 'ArrowUp');
        expect(outerOrder()).toEqual(['frame', 'brakes', 'drivetrain']);
        expect(innerOrder('brakes')).toEqual(['brakes', 'pads']);
        expect(document.activeElement).toBe(handle('Brakes'));
        await key(handle('Brakes'), ' ');
        expect(outerOrders).toHaveLength(1);
        expect(innerOrders).toHaveLength(0);
    });

    it('a nested list’s carry does not move the outer list', async () => {
        await make();
        const chain = handle('Lube chain');
        chain.focus();
        await key(chain, ' ');
        await key(handle('Lube chain'), 'ArrowDown');
        await key(handle('Lube chain'), ' ');
        expect(outerOrders).toHaveLength(0);
        expect(innerOrders).toEqual([
            { section: 'drivetrain', items: [STEPS.drivetrain![1], STEPS.drivetrain![0]] },
        ]);
        expect(outerOrder()).toEqual(['frame', 'drivetrain', 'brakes']);
    });

    it('a nested row wraps and draws its list under the line', async () => {
        await make();
        const row = outerList().querySelector<HTMLElement>(':scope > [data-item="drivetrain"]')!;
        expect(row.className).toContain('flex-wrap gap-y-0.5 pb-1.5');
        const nested = row.querySelector<HTMLElement>(
            ':scope > [data-slot="sortable-list-nested"]',
        )!;
        expect(nested.className).toBe('basis-full ps-7');
        const content = row.querySelector(':scope > div')!;
        expect(content.compareDocumentPosition(nested) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
            0,
        );
        // A row of the nested list holds no list of its own.
        const step = nested.querySelector<HTMLElement>('[data-slot="sortable-list-item"]')!;
        expect(step.className).not.toContain('flex-wrap');
    });

    it('Escape from an inner carry is consumed once and leaves the outer list idle', async () => {
        await make();
        const outside = vi.fn();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') outside();
        };
        window.addEventListener('keydown', onKey);
        const chain = handle('Lube chain');
        chain.focus();
        await key(chain, ' ');
        await key(handle('Lube chain'), 'Escape');
        expect(outside).not.toHaveBeenCalled();
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        expect(handle('Drivetrain').getAttribute('aria-pressed')).toBe('false');
        // The next Escape is nobody's carry: it goes on.
        await key(handle('Lube chain'), 'Escape');
        expect(outside).toHaveBeenCalledTimes(1);
        window.removeEventListener('keydown', onKey);
        expect(outerOrders).toHaveLength(0);
        expect(innerOrders).toHaveLength(0);
    });

    it('a pointer drag of a section copies its line only, painted under the drop line', async () => {
        layOut();
        await make();
        await pressAt(handle('Frame and fork'), 10, 110);
        await moveTo(10, 115);
        await moveTo(10, 330);
        const copy = document.querySelector<HTMLElement>('[data-slot="sortable-list-copy"]')!;
        expect(copy.style.width).toBe('300px');
        expect(copy.style.height).toBe('');
        expect(copy.querySelector('[data-slot="sortable-list-nested"]')).toBeNull();
        expect(copy.textContent).toContain('Frame and fork');
        expect(copy.textContent).not.toContain('Inspect frame');
        expect(outerList().firstElementChild).toBe(copy);
        const line = document.querySelector('[data-slot="sortable-list-drop"]')!;
        expect(copy.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        await releaseAt(10, 330);
    });

    it('a press on an inner handle starts only the inner drag', async () => {
        layOut();
        await make();
        await pressAt(handle('Lube chain'), 10, 180);
        await moveTo(10, 185);
        await moveTo(10, 230);
        const copies = document.querySelectorAll('[data-slot="sortable-list-copy"]');
        expect(copies).toHaveLength(1);
        expect(copies[0]!.closest('[data-slot="sortable-list-nested"]')).not.toBeNull();
        expect(handle('Drivetrain').getAttribute('aria-pressed')).toBe('false');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        await releaseAt(10, 230);
        expect(outerOrders).toHaveLength(0);
    });
});
