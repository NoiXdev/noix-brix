import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { pageRows, scrollTopFor, virtualWindow, type DataTableColumn } from '@noix-dev/brix-core';
import type { RowMenuAction } from '../row-actions';
import DataTable from './DataTable.vue';
import { PINNED_CELL_WASH } from './pinned';

// The windowed table (`virtual`): a parts catalogue of 20,000 rows, of which only the rows in view
// are drawn. jsdom has no layout, so the box's height, the rows' and the head's boxes are stubbed:
// the box is 640px tall, the head 33px, a row 32px, and the first row starts 40px into the box.

interface Part {
    id: string;
    name: string;
    shelf: string;
    stock: number;
}

const pad = (n: number) => String(n).padStart(5, '0');
const part = (n: number): Part => ({
    id: `part-${pad(n)}`,
    name: `Brake pad #${pad(n)}`,
    shelf: `Shelf ${(n % 40) + 1}`,
    stock: n % 17,
});
const parts = (count: number, from = 1): Part[] =>
    Array.from({ length: count }, (_, i) => part(from + i));
const ALL = parts(20000);

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'shelf', label: 'Shelf' },
    { key: 'stock', label: 'Stock' },
];

const cells = {
    'cell:name': ({ row }: { row: Part }) => row.name,
    'cell:shelf': ({ row }: { row: Part }) => row.shelf,
    'cell:stock': ({ row }: { row: Part }) => String(row.stock),
};

const geometry = {
    rowHeight: 32,
    head: 33,
    offset: 40,
    viewport: 640,
    widths: [] as number[],
    /** Each row's own height by its index, for rows that differ; the rows then stack as drawn. */
    own: null as null | ((index: number) => number),
};
const observers: { callback: () => void; targets: Element[] }[] = [];

function box(wrapper: VueWrapper): HTMLElement {
    return wrapper.get('[data-slot="table-container"]').element as HTMLElement;
}

function stubLayout(): void {
    const isBox = (el: Element) => el.getAttribute('data-slot') === 'table-container';
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isBox(this) ? geometry.viewport : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isBox(this) ? 800 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isBox(this) ? 10_000_000 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rect = (top: number, width: number, height: number) =>
            ({ top, left: 0, width, height, bottom: top + height, right: width }) as DOMRect;
        const key = this.getAttribute('data-row-key');
        if (this.tagName === 'TR' && key !== null) {
            const index = Number(key.replace(/^part-/, '')) - 1;
            const scrolled = (this.closest('[data-slot="table-container"]') as HTMLElement)
                .scrollTop;
            if (geometry.own !== null) {
                let top = geometry.offset - scrolled;
                for (let el = this.previousElementSibling; el; el = el.previousElementSibling) {
                    const at = el.getAttribute('data-row-key');
                    top +=
                        at === null
                            ? parseFloat(el.querySelector('td')?.style.height || '0')
                            : geometry.own(Number(at.replace(/^part-/, '')) - 1);
                }
                return rect(top, 800, geometry.own(index));
            }
            return rect(
                geometry.offset + index * geometry.rowHeight - scrolled,
                800,
                geometry.rowHeight,
            );
        }
        if (this.tagName === 'THEAD') {
            return rect(0, 800, geometry.head);
        }
        if (this.tagName === 'TH') {
            const at = Array.from(this.parentElement!.children).indexOf(this);
            return rect(0, geometry.widths[at] ?? 0, geometry.head);
        }
        // A control in a row moves with its row.
        const row = this.closest('tr[data-row-key]');
        if (row !== null && row !== this) {
            return row.getBoundingClientRect();
        }
        return rect(0, 0, 0);
    });
    // The engine watches a reference that has a place with one, which jsdom does not have.
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe(): void {}
            disconnect(): void {}
        },
    );
    vi.stubGlobal(
        'ResizeObserver',
        class {
            record: { callback: () => void; targets: Element[] };
            constructor(callback: () => void) {
                this.record = { callback, targets: [] };
                observers.push(this.record);
            }
            observe(el: Element): void {
                this.record.targets.push(el);
            }
            unobserve(): void {}
            disconnect(): void {}
        },
    );
}

const mounted: VueWrapper[] = [];

beforeEach(() => {
    geometry.rowHeight = 32;
    geometry.viewport = 640;
    geometry.widths = [];
    geometry.own = null;
    observers.length = 0;
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function settle(): Promise<void> {
    await tick();
    await flushPromises();
    await nextTick();
}

function mountWindowed(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
    layout = true,
) {
    if (layout) {
        stubLayout();
    }
    const wrapper: VueWrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: {
            'aria-label': 'Parts',
            columns,
            rows: ALL,
            rowKey: (row: Part) => row.id,
            sort: null,
            columnMenu: false,
            virtual: true,
            'onUpdate:selectedKeys': (keys: string[]) => wrapper.setProps({ selectedKeys: keys }),
            ...props,
        } as never,
        slots: { ...cells, ...slots } as never,
    });
    mounted.push(wrapper);
    return wrapper;
}

async function scrollTo(wrapper: VueWrapper, top: number): Promise<void> {
    const el = box(wrapper);
    el.scrollTop = top;
    el.dispatchEvent(new Event('scroll'));
    await settle();
}

const drawnKeys = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-testid="data-table-row"]').map((row) => row.attributes('data-row-key'));
const spacers = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-slot="data-table-spacer"]').map((row) => row.element as HTMLElement);
const spacerHeight = (row: HTMLElement) => Number.parseFloat(row.querySelector('td')!.style.height);
const rowEl = (wrapper: VueWrapper, n: number) =>
    (wrapper.element as HTMLElement).querySelector<HTMLElement>(`[data-row-key="part-${pad(n)}"]`);

function expectedWindow(scrollTop: number, keep: number[] = []) {
    return virtualWindow({
        count: 20000,
        rowHeight: geometry.rowHeight,
        scrollTop,
        viewportHeight: geometry.viewport,
        offset: geometry.offset,
        keep,
    });
}

const menuActions = (row: Part): RowMenuAction[] => [
    { label: `Open ${row.name}`, handler: () => {} },
];

describe('DataTable with virtual', () => {
    it('draws the first rows and one spacer before anything is measured', async () => {
        const wrapper = mountWindowed({}, {}, false);
        await settle();
        expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(30);
        const [spacer, ...more] = spacers(wrapper);
        expect(more).toHaveLength(0);
        expect(spacerHeight(spacer!)).toBe((20000 - 30) * 32);
        expect(spacer!.getAttribute('aria-hidden')).toBe('true');
        expect(spacer!.hasAttribute('data-body-row')).toBe(false);
    });

    it('draws the window after measuring', async () => {
        const wrapper = mountWindowed();
        await settle();
        const want = expectedWindow(0);
        expect(drawnKeys(wrapper)).toEqual(ALL.slice(want.start, want.end).map((row) => row.id));
        const [spacer, ...more] = spacers(wrapper);
        expect(more).toHaveLength(0);
        expect(spacerHeight(spacer!)).toBe((20000 - want.end) * 32);
        expect(spacer!.nextElementSibling).toBeNull();
    });

    it('moves the window on scroll, with both spacers', async () => {
        const wrapper = mountWindowed();
        await settle();
        await scrollTo(wrapper, 320000);
        const want = expectedWindow(320000);
        expect(drawnKeys(wrapper)[0]).toBe(ALL[want.start]!.id);
        const [before, after] = spacers(wrapper);
        expect(spacerHeight(before!)).toBe(want.start * 32);
        expect(spacerHeight(after!)).toBe((20000 - want.end) * 32);
    });

    it('renders nothing new for a scroll inside the overscan', async () => {
        const wrapper = mountWindowed();
        await settle();
        await scrollTo(wrapper, 320000);
        const first = rowEl(wrapper, Number(drawnKeys(wrapper)[0]!.slice(5)));
        const keys = drawnKeys(wrapper);
        await scrollTo(wrapper, 320000 + 3 * 32);
        expect(drawnKeys(wrapper)).toEqual(keys);
        expect(rowEl(wrapper, Number(keys[0]!.slice(5)))).toBe(first);
    });

    it('keeps the scroll height of the full list', async () => {
        const wrapper = mountWindowed();
        await settle();
        for (const top of [0, 320000, 639000]) {
            await scrollTo(wrapper, top);
            const gaps = spacers(wrapper).reduce((sum, row) => sum + spacerHeight(row), 0);
            expect(gaps + drawnKeys(wrapper).length * 32).toBe(20000 * 32);
        }
    });

    it("the last body row is the body's last child at the end of the list", async () => {
        const wrapper = mountWindowed();
        await settle();
        await scrollTo(wrapper, 20000 * 32);
        const body = wrapper.get('tbody').element;
        expect(body.lastElementChild?.getAttribute('data-row-key')).toBe('part-20000');
    });

    it('follows a new row height', async () => {
        const wrapper = mountWindowed();
        await settle();
        geometry.rowHeight = 22;
        observers.forEach((observer) => observer.callback());
        await settle();
        const want = expectedWindow(0);
        expect(drawnKeys(wrapper)).toHaveLength(want.end - want.start);
        expect(spacerHeight(spacers(wrapper)[0]!)).toBe((20000 - want.end) * 22);
    });

    // #364: the first drawn row's height counts for every row, so each new height drew another
    // window, whose first row had another height, for ever.
    it('settles at the end of the list where the rows differ', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        geometry.own = (index) => 35 + (index % 2) * 3;
        geometry.viewport = 320;
        const wrapper = mountWindowed({ rows: ALL.slice(0, 400) });
        await settle();
        for (const top of [400 * 21, 400 * 35 - 320, 400 * 35 - 280]) {
            await scrollTo(wrapper, top);
            observers.forEach((observer) => observer.callback());
            await settle();
            expect(drawnKeys(wrapper).length).toBeGreaterThan(8);
        }
        expect(warn.mock.calls.flat().join(' ')).not.toContain('Maximum recursive updates');
    });

    it('keeps the row height for a difference below one pixel', async () => {
        geometry.own = (index) => 32 + (index % 2) * 0.5;
        const wrapper = mountWindowed();
        await settle();
        const counted = () =>
            spacers(wrapper).reduce((sum, row) => sum + spacerHeight(row), 0) +
            drawnKeys(wrapper).length * 32;
        expect(counted()).toBe(20000 * 32);
        await scrollTo(wrapper, 3216);
        expect(counted()).toBe(20000 * 32);
    });

    it('writes aria-rowcount and aria-rowindex', async () => {
        const wrapper = mountWindowed();
        await settle();
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20001');
        expect(box(wrapper).hasAttribute('aria-rowcount')).toBe(false);
        expect(wrapper.get('thead tr').attributes('aria-rowindex')).toBe('1');
        expect(rowEl(wrapper, 1)!.getAttribute('aria-rowindex')).toBe('2');
        await scrollTo(wrapper, 40 + 9999 * 32);
        expect(rowEl(wrapper, 10000)!.getAttribute('aria-rowindex')).toBe('10001');
        await wrapper.setProps({ rowCount: 50000 } as never);
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('50001');
    });

    it('counts the footer and gives it the last index', async () => {
        const wrapper = mountWindowed({}, { footer: () => 'Page 1' });
        await settle();
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20002');
        expect(wrapper.get('tfoot tr').attributes('aria-rowindex')).toBe('20002');
    });

    // Fails if: the totals row is windowed, left out of the count, or indexed after the footer.
    it('counts the totals row before the footer, after every row and outside the window', async () => {
        const wrapper = mountWindowed(
            {},
            { footer: () => 'Page 1', 'footer-cell:stock': () => 'Total 160000' },
        );
        await settle();
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20003');
        const [totals, footer] = wrapper.findAll('tfoot tr').map((row) => row.element);
        expect(totals!.getAttribute('data-testid')).toBe('data-table-totals');
        expect(totals!.getAttribute('aria-rowindex')).toBe('20002');
        expect(footer!.getAttribute('aria-rowindex')).toBe('20003');
        expect(totals!.closest('tbody')).toBeNull();
        expect(spacers(wrapper).at(-1)!.closest('tbody')).not.toBeNull();
        await scrollTo(wrapper, 40 + 9999 * 32);
        expect(wrapper.findAll('[data-testid="data-table-totals"]')).toHaveLength(1);
        expect(wrapper.get('[data-footer-cell="stock"]').text()).toBe('Total 160000');
    });

    // Fails if: the totals row takes an index of its own without a footer, or the footer's.
    it('gives the totals row the last index without a footer', async () => {
        const wrapper = mountWindowed({}, { 'footer-cell:stock': () => 'Total' });
        await settle();
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20002');
        expect(wrapper.get('[data-testid="data-table-totals"]').attributes('aria-rowindex')).toBe(
            '20002',
        );
    });

    // Fails if: the row count or an index keeps what the slots were at mount, so a totals cell or
    // a footer that comes or goes after mount leaves the totals row on the footer's index or past
    // the count.
    it('recounts when a totals cell or the footer comes or goes after mount', async () => {
        stubLayout();
        const showTotals = ref(false);
        const showFooter = ref(true);
        const Host = defineComponent({
            setup: () => () =>
                h(
                    DataTable as never,
                    {
                        'aria-label': 'Parts',
                        columns,
                        rows: ALL,
                        rowKey: (row: Part) => row.id,
                        sort: null,
                        columnMenu: false,
                        virtual: true,
                    } as never,
                    {
                        ...cells,
                        ...(showTotals.value ? { 'footer-cell:stock': () => 'Total' } : {}),
                        ...(showFooter.value ? { footer: () => 'Page 1' } : {}),
                    } as never,
                ),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const table = () => wrapper.get('table');
        const totals = () => wrapper.find('[data-testid="data-table-totals"]');
        expect(table().attributes('aria-rowcount')).toBe('20002');
        expect(totals().exists()).toBe(false);
        showTotals.value = true;
        await settle();
        expect(table().attributes('aria-rowcount')).toBe('20003');
        expect(totals().attributes('aria-rowindex')).toBe('20002');
        expect(wrapper.findAll('tfoot tr').at(-1)!.attributes('aria-rowindex')).toBe('20003');
        showFooter.value = false;
        await settle();
        expect(table().attributes('aria-rowcount')).toBe('20002');
        expect(totals().attributes('aria-rowindex')).toBe('20002');
        expect(wrapper.findAll('tfoot tr')).toHaveLength(1);
        showTotals.value = false;
        await settle();
        expect(table().attributes('aria-rowcount')).toBe('20001');
        expect(wrapper.find('tfoot').exists()).toBe(false);
    });

    it('selects every row with the header box, drawn or not', async () => {
        const wrapper = mountWindowed({ selectedKeys: [] });
        await settle();
        await wrapper.get('[data-testid="data-table-select-all"]').trigger('click');
        const emitted = wrapper.emitted('update:selectedKeys')!;
        expect(emitted.at(-1)![0]).toEqual(ALL.map((row) => row.id));
    });

    it('Shift-press selects a range across rows that are not drawn', async () => {
        const wrapper = mountWindowed({ selectedKeys: [] });
        await settle();
        await wrapper.get('[data-testid="data-table-select-part-00001"]').trigger('click');
        expect(wrapper.emitted('update:selectedKeys')!.at(-1)![0]).toEqual(['part-00001']);
        await scrollTo(wrapper, 40 + 14999 * 32 - 300);
        await wrapper
            .get('[data-testid="data-table-select-part-15000"]')
            .trigger('click', { shiftKey: true });
        const range = wrapper.emitted('update:selectedKeys')!.at(-1)![0] as string[];
        expect(range).toEqual(ALL.slice(0, 15000).map((row) => row.id));
        await scrollTo(wrapper, 0);
        await wrapper
            .get('[data-testid="data-table-select-part-00010"]')
            .trigger('click', { shiftKey: true });
        const after = wrapper.emitted('update:selectedKeys')!.at(-1)![0] as string[];
        expect(after).toEqual(ALL.slice(10, 15000).map((row) => row.id));
    });

    it('Shift-press without an anchor picks one row', async () => {
        const wrapper = mountWindowed({ selectedKeys: [] });
        await settle();
        await wrapper
            .get('[data-testid="data-table-select-part-00004"]')
            .trigger('click', { shiftKey: true });
        expect(wrapper.emitted('update:selectedKeys')!.at(-1)![0]).toEqual(['part-00004']);
    });

    it('Shift-press does not range in a table without virtual', async () => {
        const wrapper = mountWindowed({ virtual: false, rows: parts(5), selectedKeys: [] });
        await settle();
        await wrapper.get('[data-testid="data-table-select-part-00001"]').trigger('click');
        await wrapper
            .get('[data-testid="data-table-select-part-00004"]')
            .trigger('click', { shiftKey: true });
        expect(wrapper.emitted('update:selectedKeys')!.at(-1)![0]).toEqual([
            'part-00001',
            'part-00004',
        ]);
    });

    describe('Ctrl+A', () => {
        function press(target: Element, init: KeyboardEventInit): KeyboardEvent {
            const event = new KeyboardEvent('keydown', {
                key: 'a',
                bubbles: true,
                cancelable: true,
                ...init,
            });
            target.dispatchEvent(event);
            return event;
        }

        it('Ctrl+A on a focused row selects every page key and prevents the default', async () => {
            const wrapper = mountWindowed({ selectedKeys: [], rowActivatable: true });
            await settle();
            const event = press(rowEl(wrapper, 1)!, { ctrlKey: true });
            expect(event.defaultPrevented).toBe(true);
            expect(wrapper.emitted('update:selectedKeys')!.at(-1)![0]).toHaveLength(20000);
        });

        it('Meta+A does the same', async () => {
            const wrapper = mountWindowed({ selectedKeys: [] });
            await settle();
            const event = press(
                wrapper.get('[data-testid="data-table-select-part-00002"]').element,
                { metaKey: true },
            );
            expect(event.defaultPrevented).toBe(true);
            expect(wrapper.emitted('update:selectedKeys')!.at(-1)![0]).toHaveLength(20000);
        });

        it("Ctrl+A in a field inside a cell is the browser's", async () => {
            const wrapper = mountWindowed(
                { selectedKeys: [], rowActivatable: true },
                { 'cell:name': () => h('input', { 'data-testid': 'field' }) },
            );
            await settle();
            const event = press(wrapper.get('[data-testid="field"]').element, { ctrlKey: true });
            expect(event.defaultPrevented).toBe(false);
            expect(wrapper.emitted('update:selectedKeys')).toBeUndefined();
        });

        it('Ctrl+A does nothing without virtual', async () => {
            const wrapper = mountWindowed({
                virtual: false,
                rows: parts(5),
                selectedKeys: [],
                rowActivatable: true,
            });
            await settle();
            const event = press(rowEl(wrapper, 1)!, { ctrlKey: true });
            expect(event.defaultPrevented).toBe(false);
            expect(wrapper.emitted('update:selectedKeys')).toBeUndefined();
        });
    });

    describe('keys', () => {
        function key(target: Element, name: string): KeyboardEvent {
            const event = new KeyboardEvent('keydown', {
                key: name,
                bubbles: true,
                cancelable: true,
            });
            target.dispatchEvent(event);
            return event;
        }

        // Fails if: a windowed row with no row menu says nothing to the caller.
        it('hands a right-click and the ContextMenu key on a row to rowContextmenu', async () => {
            const heard: { id: string; type: string; focused: Element | null }[] = [];
            const wrapper = mountWindowed({
                rowActivatable: true,
                onRowContextmenu: (row: Part, event: Event) =>
                    heard.push({ id: row.id, type: event.type, focused: document.activeElement }),
            });
            await settle();
            const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            rowEl(wrapper, 2)!.querySelector('td')!.dispatchEvent(menu);
            expect(menu.defaultPrevented).toBe(false);
            expect(heard).toEqual([
                { id: 'part-00002', type: 'contextmenu', focused: rowEl(wrapper, 2) },
            ]);
            key(rowEl(wrapper, 2)!, 'ContextMenu');
            expect(heard.map((each) => each.type)).toEqual(['contextmenu', 'keydown']);
        });

        it('End on the first row focuses the last row, drawing it', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 1)!.focus();
            key(rowEl(wrapper, 1)!, 'End');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
            expect(box(wrapper).scrollTop).toBe(
                scrollTopFor({
                    index: 19999,
                    rowHeight: 32,
                    scrollTop: 0,
                    viewportHeight: 640,
                    offset: 40,
                    stickyHeight: 0,
                }),
            );
        });

        // Fails if: a windowed table does not draw the current row and bring it into view on
        // mount, once its window is measured, or when the key changes, or moves focus doing so.
        it('draws the current row and brings it into view, on mount and on a key change', async () => {
            const wrapper = mountWindowed({ rowActivatable: true, currentKey: 'part-05000' });
            await settle();
            expect(box(wrapper).scrollTop).toBe(
                scrollTopFor({
                    index: 4999,
                    rowHeight: 32,
                    scrollTop: 0,
                    viewportHeight: 640,
                    offset: 40,
                    stickyHeight: 0,
                }),
            );
            expect(rowEl(wrapper, 5000)?.getAttribute('aria-current')).toBe('true');
            expect(document.activeElement).toBe(document.body);
            await wrapper.setProps({ currentKey: 'part-12000' });
            await settle();
            expect(rowEl(wrapper, 12000)?.getAttribute('aria-current')).toBe('true');
            expect(rowEl(wrapper, 12000)?.getAttribute('tabindex')).toBe('0');
            expect(document.activeElement).toBe(document.body);
        });

        // Fails if: a table mounted before its box has a height forgets the current row once the
        // box is measured.
        it('waits for the first measurement, then brings the current row into view', async () => {
            geometry.viewport = 0;
            const wrapper = mountWindowed({ currentKey: 'part-05000' });
            await settle();
            expect(box(wrapper).scrollTop).toBe(0);
            geometry.viewport = 640;
            observers.forEach((observer) => observer.callback());
            await settle();
            expect(box(wrapper).scrollTop).toBe(
                scrollTopFor({
                    index: 4999,
                    rowHeight: 32,
                    scrollTop: 0,
                    viewportHeight: 640,
                    offset: 40,
                    stickyHeight: 0,
                }),
            );
            expect(rowEl(wrapper, 5000)?.getAttribute('aria-current')).toBe('true');
        });

        // Fails if: a windowed table scrolls to a row it does not mark, because the key names the
        // row by another type (a route parameter is a string), on mount or once it is measured.
        it('scrolls nothing for a key of another type than the row key', async () => {
            const byNumber = (row: Part) => Number(row.id.slice(5));
            const wrapper = mountWindowed({ rowKey: byNumber, currentKey: '5000' });
            await settle();
            expect(wrapper.element.querySelector('[aria-current]')).toBeNull();
            expect(box(wrapper).scrollTop).toBe(0);
            await wrapper.setProps({ currentKey: 5000 });
            await settle();
            expect(box(wrapper).scrollTop).toBeGreaterThan(0);
        });

        it('ArrowDown from the last drawn row focuses the next one', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            const last = Number(drawnKeys(wrapper).at(-1)!.slice(5));
            rowEl(wrapper, last)!.focus();
            await settle();
            key(rowEl(wrapper, last)!, 'ArrowDown');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe(
                `part-${pad(last + 1)}`,
            );
        });

        it('PageDown moves by the page and clamps', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            // The head sticks 4px down on the page, so a page is the rows under it.
            const page = pageRows(640, geometry.head + 4, 32);
            rowEl(wrapper, 1)!.focus();
            const event = key(rowEl(wrapper, 1)!, 'PageDown');
            expect(event.defaultPrevented).toBe(true);
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe(
                `part-${pad(1 + page)}`,
            );
            key(rowEl(wrapper, 1 + page)!, 'End');
            await settle();
            key(rowEl(wrapper, 20000)!, 'PageDown');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
        });

        it('End on the last row, then End from the first, still reaches the last', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 1)!.focus();
            key(rowEl(wrapper, 1)!, 'End');
            await settle();
            key(rowEl(wrapper, 20000)!, 'End');
            await settle();
            await scrollTo(wrapper, 0);
            rowEl(wrapper, 1)!.focus();
            await settle();
            key(rowEl(wrapper, 1)!, 'End');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
        });

        it('PageUp from the top stays on the first', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 1)!.focus();
            key(rowEl(wrapper, 1)!, 'PageUp');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00001');
        });

        it('PageDown is not taken without virtual', async () => {
            const wrapper = mountWindowed({
                virtual: false,
                rows: parts(5),
                rowActivatable: true,
            });
            await settle();
            rowEl(wrapper, 1)!.focus();
            expect(key(rowEl(wrapper, 1)!, 'PageDown').defaultPrevented).toBe(false);
        });

        it('keeps the stop row drawn when it scrolls out', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 5)!.focus();
            await settle();
            await scrollTo(wrapper, 320000);
            const row = rowEl(wrapper, 5)!;
            expect(row).not.toBeNull();
            expect(row.getAttribute('tabindex')).toBe('0');
            expect(row.previousElementSibling?.getAttribute('data-slot')).toBe('data-table-spacer');
            expect(row.nextElementSibling?.getAttribute('data-slot')).toBe('data-table-spacer');
            expect(spacers(wrapper)).toHaveLength(3);
        });

        it('focus moves to the row at the same position when the focused row leaves the data', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 5)!.focus();
            await settle();
            await wrapper.setProps({ rows: ALL.filter((row) => row.id !== 'part-00005') } as never);
            await settle();
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00006');
        });

        it('a focused row scrolled far out of view that leaves hands focus to its position', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 5)!.focus();
            await settle();
            await scrollTo(wrapper, 320000);
            expect(rowEl(wrapper, 5)).not.toBeNull();
            await wrapper.setProps({ rows: ALL.filter((row) => row.id !== 'part-00005') } as never);
            await settle();
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00006');
        });

        it('the last row that leaves hands focus to the new last row', async () => {
            const wrapper = mountWindowed({ rowActivatable: true });
            await settle();
            rowEl(wrapper, 1)!.focus();
            key(rowEl(wrapper, 1)!, 'End');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
            await wrapper.setProps({ rows: ALL.slice(0, 19999) } as never);
            await settle();
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-19999');
        });

        it('a refused row holding focus that leaves hands it to the stop at its position', async () => {
            const wrapper = mountWindowed(
                { rowActivatable: (row: Part) => row.id !== 'part-00005' },
                {
                    'cell:name': ({ row }: { row: Part }) =>
                        h('button', { 'data-testid': `edit-${row.id}` }, row.name),
                },
            );
            await settle();
            (wrapper.get('[data-testid="edit-part-00005"]').element as HTMLElement).focus();
            await settle();
            await scrollTo(wrapper, 320000);
            expect(rowEl(wrapper, 5)).not.toBeNull();
            await wrapper.setProps({ rows: ALL.filter((row) => row.id !== 'part-00005') } as never);
            await settle();
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00006');
        });
    });

    it('scrolls back to a focused row before its menu opens from Shift+F10', async () => {
        const wrapper = mountWindowed({ rowActions: menuActions, rowActivatable: true });
        await settle();
        rowEl(wrapper, 3)!.focus();
        await scrollTo(wrapper, 320000);
        rowEl(wrapper, 3)!.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'F10',
                shiftKey: true,
                bubbles: true,
                cancelable: true,
            }),
        );
        const back = box(wrapper).scrollTop;
        expect(back).toBeLessThan(200);
        // The browser reports that scroll afterwards, and the menu stays open.
        await settle();
        await scrollTo(wrapper, back);
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
    });

    it('keeps the row whose menu is open drawn', async () => {
        const wrapper = mountWindowed({ rowActions: menuActions });
        await settle();
        const kebab = () =>
            (wrapper.element as HTMLElement).querySelector<HTMLElement>(
                '[data-testid="data-table-row-menu-part-00003"]',
            );
        kebab()!.focus();
        kebab()!.click();
        await settle();
        expect(kebab()!.getAttribute('aria-expanded')).toBe('true');
        // A window that moves while the menu is open keeps its row.
        await wrapper.setProps({ rows: ALL.slice(0, 19999) } as never);
        await scrollTo(wrapper, 320000);
        expect(rowEl(wrapper, 3)).not.toBeNull();
        expect(kebab()).not.toBeNull();
        // The scroll closed the menu (as it does in every table) and focus went back to the
        // kebab, which holds the row; the row leaves once focus does.
        await settle();
        expect(kebab()!.getAttribute('aria-expanded')).not.toBe('true');
        expect(rowEl(wrapper, 3)).not.toBeNull();
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        await scrollTo(wrapper, 320000 + 32 * 100);
        expect(rowEl(wrapper, 3)).toBeNull();
    });

    describe('endReached', () => {
        it('emits endReached once near the end, not again until rows change', async () => {
            const wrapper = mountWindowed({ rows: ALL.slice(0, 1000) });
            await settle();
            expect(wrapper.emitted('endReached')).toBeUndefined();
            await scrollTo(wrapper, 1000 * 32);
            expect(wrapper.emitted('endReached')).toHaveLength(1);
            await scrollTo(wrapper, 1000 * 32 - 64);
            expect(wrapper.emitted('endReached')).toHaveLength(1);
            await wrapper.setProps({ rows: ALL.slice(0, 2000) } as never);
            await settle();
            await scrollTo(wrapper, 2000 * 32);
            expect(wrapper.emitted('endReached')).toHaveLength(2);
        });

        it('does not emit endReached while loadingMore or loading', async () => {
            for (const flag of ['loadingMore', 'loading']) {
                const wrapper = mountWindowed({ rows: ALL.slice(0, 1000), [flag]: true });
                await settle();
                await scrollTo(wrapper, 1000 * 32);
                expect(wrapper.emitted('endReached')).toBeUndefined();
                vi.restoreAllMocks();
            }
        });

        // Fails if: an error at the end keeps asking the source that just failed.
        it('asks for nothing while there is an error, and again once it is gone', async () => {
            const wrapper = mountWindowed({ rows: ALL.slice(0, 1000), error: 'No answer' });
            await settle();
            await scrollTo(wrapper, 1000 * 32);
            expect(wrapper.emitted('endReached')).toBeUndefined();
            expect(wrapper.find('[data-slot="data-table-error"]').text()).toBe('No answer');
            await wrapper.setProps({ error: undefined } as never);
            await settle();
            expect(wrapper.emitted('endReached')).toHaveLength(1);
        });

        it('asks again when a load on a list too short to scroll ends after the append', async () => {
            const wrapper = mountWindowed({ rows: ALL.slice(0, 5) });
            await settle();
            expect(wrapper.emitted('endReached')).toHaveLength(1);
            await wrapper.setProps({ rows: ALL.slice(0, 10), loadingMore: true } as never);
            await settle();
            expect(wrapper.emitted('endReached')).toHaveLength(1);
            await wrapper.setProps({ loadingMore: false } as never);
            await settle();
            expect(wrapper.emitted('endReached')).toHaveLength(2);
        });

        it('re-arms endReached when the window leaves the end zone and comes back', async () => {
            const wrapper = mountWindowed({ rows: ALL.slice(0, 1000) });
            await settle();
            await scrollTo(wrapper, 1000 * 32);
            expect(wrapper.emitted('endReached')).toHaveLength(1);
            await scrollTo(wrapper, 0);
            await scrollTo(wrapper, 1000 * 32);
            expect(wrapper.emitted('endReached')).toHaveLength(2);
        });
    });

    it.each([true, false])(
        'draws the loading row after the last row while loadingMore (virtual: %s)',
        async (virtual) => {
            const wrapper = mountWindowed({
                virtual,
                rows: virtual ? ALL : parts(5),
                loadingMore: true,
            });
            await settle();
            const loading = wrapper.get('tr[data-loading-more]');
            expect(loading.element.parentElement!.lastElementChild).toBe(loading.element);
            expect(loading.get('[role="status"]').text()).toBeTruthy();
            expect(loading.attributes('aria-rowindex')).toBe(virtual ? '20002' : undefined);
            expect(wrapper.get('table').attributes('aria-busy')).toBeUndefined();
            if (virtual) {
                expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20002');
            }
        },
    );

    it.each([
        ['loading', { rows: [], loading: true }],
        ['empty', { rows: [] }],
    ])('writes no row count and no header index while %s', async (_, props) => {
        const wrapper = mountWindowed(props);
        await settle();
        expect(wrapper.get('table').attributes('aria-rowcount')).toBeUndefined();
        expect(wrapper.get('thead tr').attributes('aria-rowindex')).toBeUndefined();
    });

    it('draws no loading row without rows', async () => {
        const wrapper = mountWindowed({ rows: [], loadingMore: true });
        await settle();
        expect(wrapper.find('tr[data-loading-more]').exists()).toBe(false);
    });

    describe('what it does not window', () => {
        it('ignores virtual with groupKey and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mountWindowed({
                rows: parts(40),
                groupKey: (row: Part) => row.stock % 2,
            });
            await settle();
            expect(spacers(wrapper)).toHaveLength(0);
            expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(40);
            await wrapper.setProps({ rows: parts(41) } as never);
            expect(warn.mock.calls.filter(([m]) => String(m).includes('groupKey'))).toHaveLength(1);
        });

        it('ignores virtual with a tree and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mountWindowed({
                rows: parts(40),
                parentKey: () => null,
            });
            await settle();
            expect(spacers(wrapper)).toHaveLength(0);
            expect(wrapper.get('table').attributes('aria-rowcount')).toBeUndefined();
            expect(
                warn.mock.calls.filter(([m]) => String(m).includes('not windowed')),
            ).toHaveLength(1);
        });

        it('ignores virtual with an expanded slot and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mountWindowed({ rows: parts(40) }, { expanded: () => 'Panel' });
            await settle();
            expect(spacers(wrapper)).toHaveLength(0);
            expect(
                warn.mock.calls.filter(([m]) => String(m).includes('`expanded` slot')),
            ).toHaveLength(1);
        });

        it('draws the cards whole without a warning', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            vi.stubGlobal('matchMedia', (media: string) => ({
                matches: true,
                media,
                addEventListener: () => {},
                removeEventListener: () => {},
            }));
            const wrapper = mountWindowed({ rows: parts(40), cardsBelow: 'md' }, {}, false);
            await settle();
            expect(wrapper.find('table').exists()).toBe(false);
            expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(40);
            expect(warn).not.toHaveBeenCalled();
        });

        it('treeFlat rows are windowed', async () => {
            const wrapper = mountWindowed({ parentKey: () => null, treeFlat: true });
            await settle();
            expect(spacers(wrapper).length).toBeGreaterThan(0);
            expect(drawnKeys(wrapper).length).toBeLessThan(100);
        });
    });

    it('a flush windowed header is sticky with the opaque wash', async () => {
        const wrapper = mountWindowed({ flush: true, selectedKeys: [], rowActions: menuActions });
        await settle();
        const heads = wrapper.findAll('thead th');
        expect(heads.length).toBe(5);
        for (const head of heads) {
            for (const name of ['sticky', 'top-0', 'z-10', ...PINNED_CELL_WASH.split(' ')]) {
                expect(head.classes()).toContain(name);
            }
            expect(head.classes()).toContain('shadow-[inset_0_-1px_0_var(--border)]');
        }
        expect(wrapper.get('[data-testid="data-table-actions-head"]').classes()).toContain(
            'right-0',
        );
    });

    it('a non-flush windowed header sticks on the page by default', async () => {
        const wrapper = mountWindowed({ selectedKeys: [], rowActions: menuActions });
        await settle();
        const heads = wrapper.findAll('thead th');
        expect(heads.length).toBe(5);
        for (const head of heads) {
            for (const name of ['sticky', 'top-0', 'z-10', 'bg-background']) {
                expect(head.classes()).toContain(name);
            }
            expect(head.classes()).toContain(
                'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background)]',
            );
            expect(head.classes()).toContain(
                '[[data-stuck]_&]:shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background),0_6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]',
            );
            for (const name of PINNED_CELL_WASH.split(' ')) {
                expect(head.classes()).not.toContain(name);
            }
        }
        expect(wrapper.get('thead').classes()).toContain('[&_tr]:border-b-0');
    });

    it('a non-flush windowed header sticks on a card with stickySurface card', async () => {
        const wrapper = mountWindowed({ stickySurface: 'card' });
        await settle();
        for (const head of wrapper.findAll('thead th')) {
            expect(head.classes()).toContain('bg-card');
            expect(head.classes()).not.toContain('bg-background');
            expect(head.classes()).toContain(
                'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--card)]',
            );
        }
    });

    it('writes data-stuck on the header row while the box is scrolled', async () => {
        const wrapper = mountWindowed();
        await settle();
        const headRow = () => wrapper.get('thead tr');
        expect(headRow().attributes('data-stuck')).toBeUndefined();
        await scrollTo(wrapper, 3200);
        expect(headRow().attributes('data-stuck')).toBe('');
        await scrollTo(wrapper, 0);
        expect(headRow().attributes('data-stuck')).toBeUndefined();
    });

    it('a flush windowed header takes no surface and no data-stuck', async () => {
        const wrapper = mountWindowed({ flush: true, stickySurface: 'card' });
        await settle();
        await scrollTo(wrapper, 3200);
        expect(wrapper.get('thead tr').attributes('data-stuck')).toBeUndefined();
        for (const head of wrapper.findAll('thead th')) {
            expect(head.classes()).toContain('top-0');
            expect(head.classes()).not.toContain('bg-card');
        }
    });

    it('a table without virtual ignores stickySurface', async () => {
        const wrapper = mountWindowed({ virtual: false, stickySurface: 'card', rows: parts(20) });
        await settle();
        for (const head of wrapper.findAll('thead th')) {
            expect(head.classes()).not.toContain('sticky');
            expect(head.classes()).not.toContain('bg-card');
        }
        expect(wrapper.get('thead').classes()).not.toContain('[&_tr]:border-b-0');
    });

    it('freezes the column widths it measured', async () => {
        geometry.widths = [120, 80, 200];
        const wrapper = mountWindowed({ visibleKeys: ['name', 'shelf', 'stock'] });
        await settle();
        expect(wrapper.get('table').classes()).toContain('table-fixed');
        expect(
            wrapper.findAll('thead th').map((th) => (th.element as HTMLElement).style.width),
        ).toEqual(['120px', '80px', '200px']);
        geometry.widths = [150, 250];
        await wrapper.setProps({ visibleKeys: ['name', 'stock'] } as never);
        await settle();
        expect(
            wrapper.findAll('thead th').map((th) => (th.element as HTMLElement).style.width),
        ).toEqual(['150px', '250px']);
    });

    it('a table without virtual renders exactly as before', async () => {
        const props = { rows: parts(5), selectedKeys: [], flush: true, rowActivatable: true };
        const off = mountWindowed({ ...props, virtual: false }, {}, false);
        const absent = mountWindowed({ ...props, virtual: undefined }, {}, false);
        await settle();
        const html = off.html();
        expect(absent.html()).toBe(html);
        expect(html).not.toContain('aria-rowcount');
        expect(html).not.toContain('data-table-spacer');
        expect(html).not.toContain('table-fixed');
        expect(html).not.toContain('max-height');
    });

    it('a windowed table hydrates without a warning', async () => {
        const app = () =>
            createSSRApp({
                render: () =>
                    h(
                        DataTable as never,
                        {
                            'aria-label': 'Parts',
                            columns,
                            rows: ALL,
                            rowKey: (row: Part) => row.id,
                            sort: null,
                            columnMenu: false,
                            virtual: true,
                            selectedKeys: [],
                        } as never,
                        cells as never,
                    ),
            });
        const html = await renderToString(app());
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const instance = app();
        instance.mount(host);
        await settle();
        const said = [...warn.mock.calls, ...error.mock.calls].map(([m]) => String(m));
        expect(said.filter((m) => /hydrat/i.test(m))).toEqual([]);
        expect(host.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(30);
        instance.unmount();
    });
});

describe('DataTable with virtual, back to top', () => {
    const pill = (wrapper: VueWrapper) => wrapper.find('[data-slot="data-table-back-to-top"]');

    it('draws no pill and no relative root without backToTop', async () => {
        const wrapper = mountWindowed();
        await settle();
        await scrollTo(wrapper, 5000);
        expect(pill(wrapper).exists()).toBe(false);
        expect(wrapper.classes()).not.toContain('relative');
    });

    it('draws the pill once the box has scrolled more than its height', async () => {
        const wrapper = mountWindowed({ backToTop: true });
        await settle();
        expect(wrapper.classes()).toContain('relative');
        expect(pill(wrapper).exists()).toBe(false);
        await scrollTo(wrapper, geometry.viewport);
        expect(pill(wrapper).exists()).toBe(false);
        await scrollTo(wrapper, geometry.viewport + 1);
        const button = pill(wrapper);
        expect(button.element.tagName).toBe('BUTTON');
        expect(button.attributes('type')).toBe('button');
        expect(button.text()).toBe('Back to top');
        expect(button.get('svg').attributes('aria-hidden')).toBe('true');
        expect(button.classes()).toEqual(
            expect.arrayContaining(['bg-foreground', 'text-background', 'absolute', 'z-10']),
        );
        // A child of the root after the box, whose foot is the root's.
        expect(button.element.parentElement).toBe(wrapper.element);
        expect(
            box(wrapper).compareDocumentPosition(button.element) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        await scrollTo(wrapper, 100);
        expect(pill(wrapper).exists()).toBe(false);
    });

    it('stays drawn while it holds focus', async () => {
        const wrapper = mountWindowed({ backToTop: true });
        await settle();
        await scrollTo(wrapper, 2000);
        (pill(wrapper).element as HTMLElement).focus();
        await scrollTo(wrapper, 100);
        expect(pill(wrapper).exists()).toBe(true);
        (pill(wrapper).element as HTMLElement).blur();
        await settle();
        expect(pill(wrapper).exists()).toBe(false);
    });

    it('scrolls to the top and focuses the first row when rows are stops', async () => {
        const wrapper = mountWindowed({ backToTop: true, rowActivatable: true });
        await settle();
        await scrollTo(wrapper, 20000);
        await pill(wrapper).trigger('click');
        await settle();
        expect(box(wrapper).scrollTop).toBe(0);
        expect(document.activeElement).toBe(rowEl(wrapper, 1));
        expect(pill(wrapper).exists()).toBe(false);
    });

    it('focuses the header box without stops, and the first sort head without a box', async () => {
        const boxed = mountWindowed({ backToTop: true, selectedKeys: [] });
        await settle();
        await scrollTo(boxed, 20000);
        await pill(boxed).trigger('click');
        await settle();
        expect(box(boxed).scrollTop).toBe(0);
        expect(document.activeElement?.getAttribute('data-testid')).toBe('data-table-select-all');
        boxed.unmount();
        mounted.splice(mounted.indexOf(boxed), 1);
        vi.restoreAllMocks();

        const sorted = mountWindowed({
            backToTop: true,
            columns: [{ key: 'name', label: 'Name', sortable: true }, ...columns.slice(1)],
        });
        await settle();
        await scrollTo(sorted, 20000);
        await pill(sorted).trigger('click');
        await settle();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('sortable-head-button');
    });

    it('passes over a disabled header box to the first sort head, else the table box', async () => {
        const sorted = mountWindowed({
            backToTop: true,
            selectedKeys: [],
            selectable: () => false,
            columns: [{ key: 'name', label: 'Name', sortable: true }, ...columns.slice(1)],
        });
        await settle();
        expect(sorted.get('[data-testid="data-table-select-all"]').attributes()).toHaveProperty(
            'disabled',
        );
        await scrollTo(sorted, 20000);
        await pill(sorted).trigger('click');
        await settle();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('sortable-head-button');
        sorted.unmount();
        mounted.splice(mounted.indexOf(sorted), 1);
        vi.restoreAllMocks();

        const plain = mountWindowed({
            backToTop: true,
            selectedKeys: [],
            selectable: () => false,
        });
        await settle();
        expect(box(plain).hasAttribute('tabindex')).toBe(false);
        await scrollTo(plain, 20000);
        await pill(plain).trigger('click');
        await settle();
        expect(document.activeElement).toBe(box(plain));
        expect(box(plain).getAttribute('tabindex')).toBe('-1');
    });

    it('reads a box that is already scrolled as the window starts', async () => {
        vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function (
            this: Element,
        ) {
            return this.getAttribute('data-slot') === 'table-container' ? 5000 : 0;
        });
        const wrapper = mountWindowed({ backToTop: true });
        await settle();
        expect(pill(wrapper).exists()).toBe(true);
        expect(wrapper.find('thead [data-stuck]').exists()).toBe(true);
    });

    it('draws the pill at once when backToTop is turned on while scrolled', async () => {
        const wrapper = mountWindowed();
        await settle();
        await scrollTo(wrapper, 5000);
        expect(pill(wrapper).exists()).toBe(false);
        await wrapper.setProps({ backToTop: true });
        expect(pill(wrapper).exists()).toBe(true);
        await wrapper.setProps({ backToTop: false });
        expect(pill(wrapper).exists()).toBe(false);
    });

    it('ignores backToTop without virtual', async () => {
        const wrapper = mountWindowed({ virtual: false, backToTop: true, rows: parts(20) });
        await settle();
        expect(wrapper.classes()).not.toContain('relative');
        expect(pill(wrapper).exists()).toBe(false);
    });
});

describe('DataTable with virtual, reserved rows', () => {
    const LOADED = parts(1000);
    const placeholders = (wrapper: VueWrapper) =>
        wrapper.findAll('[data-slot="data-table-placeholder-row"]');
    const bodyHeight = (wrapper: VueWrapper) =>
        spacers(wrapper).reduce((sum, row) => sum + spacerHeight(row), 0) +
        (wrapper.findAll('tbody > tr').length - spacers(wrapper).length) * geometry.rowHeight;

    it('reserves nothing with rowCount alone', async () => {
        const wrapper = mountWindowed({ rows: LOADED, rowCount: 20000 });
        await settle();
        await scrollTo(wrapper, 40 + 1100 * 32);
        expect(placeholders(wrapper)).toHaveLength(0);
        expect(bodyHeight(wrapper)).toBe(1000 * 32);
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20001');
    });

    it('reserves the scroll height of rowCount rows and draws the reserved rows in view', async () => {
        const wrapper = mountWindowed({ rows: LOADED, rowCount: 20000, reserveRows: true });
        await settle();
        expect(bodyHeight(wrapper)).toBe(20000 * 32);
        expect(placeholders(wrapper)).toHaveLength(0);
        await scrollTo(wrapper, 40 + 990 * 32);
        expect(placeholders(wrapper).length).toBeGreaterThan(0);
        expect(bodyHeight(wrapper)).toBe(20000 * 32);
        expect(drawnKeys(wrapper).at(-1)).toBe('part-01000');
        const drawn = wrapper
            .findAll('tbody > tr')
            .filter((row) => !row.attributes('data-slot')?.includes('spacer'));
        const firstPlaceholder = drawn.findIndex(
            (row) => row.attributes('data-slot') === 'data-table-placeholder-row',
        );
        expect(drawn[firstPlaceholder - 1]!.attributes('data-row-key')).toBe('part-01000');
        await scrollTo(wrapper, 40 + 15000 * 32);
        expect(drawnKeys(wrapper)).toEqual([]);
        expect(placeholders(wrapper).length).toBe(
            expectedWindow(40 + 15000 * 32).end - expectedWindow(40 + 15000 * 32).start,
        );
        expect(bodyHeight(wrapper)).toBe(20000 * 32);
    });

    it('draws a placeholder hidden, with a skeleton line per column and empty box and actions cells', async () => {
        const wrapper = mountWindowed(
            {
                rows: LOADED,
                rowCount: 20000,
                reserveRows: true,
                selectedKeys: [],
                columns: [...columns.slice(0, 2), { key: 'stock', label: 'Stock', align: 'right' }],
            },
            { actions: () => h('button', 'Open') },
        );
        await settle();
        await scrollTo(wrapper, 40 + 15000 * 32);
        const row = placeholders(wrapper)[0]!;
        expect(row.element.tagName).toBe('TR');
        expect(row.attributes('aria-hidden')).toBe('true');
        expect(row.classes()).toEqual(['border-b']);
        expect(row.attributes('data-body-row')).toBeUndefined();
        expect(row.attributes('data-row-key')).toBeUndefined();
        expect(row.attributes('aria-rowindex')).toBeUndefined();
        expect(row.attributes('tabindex')).toBeUndefined();
        const cells = row.findAll('td');
        expect(cells).toHaveLength(5);
        expect(cells[0]!.find('[data-slot="skeleton"]').exists()).toBe(false);
        expect(cells[4]!.find('[data-slot="skeleton"]').exists()).toBe(false);
        const lines = row.findAll('[data-slot="skeleton"]');
        expect(lines.map((line) => (line.element as HTMLElement).style.width)).toEqual([
            '62%',
            '70%',
            '55%',
        ]);
        expect(lines.map((line) => line.classes().includes('ms-auto'))).toEqual([
            false,
            false,
            true,
        ]);
    });

    it('chooses the loaded rows only from the header box', async () => {
        const wrapper = mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            selectedKeys: [],
        });
        await settle();
        await wrapper.get('[data-testid="data-table-select-all"]').trigger('click');
        await settle();
        expect(wrapper.props('selectedKeys' as never)).toHaveLength(1000);
    });

    it('asks for the next page each time one lands while the window sits among placeholders', async () => {
        const wrapper = mountWindowed({ rows: LOADED, rowCount: 20000, reserveRows: true });
        await settle();
        await scrollTo(wrapper, 40 + 15000 * 32);
        expect(wrapper.emitted('endReached')).toHaveLength(1);
        await wrapper.setProps({ loadingMore: true });
        await settle();
        expect(wrapper.emitted('endReached')).toHaveLength(1);
        await wrapper.setProps({ rows: parts(2000), loadingMore: false });
        await settle();
        expect(wrapper.emitted('endReached')).toHaveLength(2);
        // Without loadingMore, a page that lands asks again too.
        await wrapper.setProps({ rows: parts(3000) });
        await settle();
        expect(wrapper.emitted('endReached')).toHaveLength(3);
    });

    it('draws no loading row and says the loading words at once in the status line', async () => {
        const wrapper = mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            loadingMore: true,
        });
        await settle();
        await scrollTo(wrapper, 40 + 15000 * 32);
        expect(wrapper.find('[data-loading-more]').exists()).toBe(false);
        expect(wrapper.get('table').attributes('aria-rowcount')).toBe('20001');
        const status = wrapper.get('[data-slot="data-table-status"]');
        expect(status.attributes('role')).toBe('status');
        expect(status.text()).toBe('Loading data…');
        await wrapper.setProps({ loadingMore: false });
        expect(status.text()).toBe('');
        await wrapper.setProps({ loadingMore: true, loadingText: 'Fetching parts' });
        expect(status.text()).toBe('Fetching parts');
    });

    it('draws the ordinary loading row when nothing is reserved, and says nothing in the status line', async () => {
        for (const rowCount of [undefined, 1000, 600]) {
            const wrapper = mountWindowed({
                rows: LOADED,
                rowCount,
                reserveRows: true,
                loadingMore: true,
            });
            await settle();
            await scrollTo(wrapper, 40 + 990 * 32);
            expect(placeholders(wrapper)).toHaveLength(0);
            expect(wrapper.find('[data-loading-more]').exists()).toBe(true);
            expect(wrapper.get('[data-slot="data-table-status"]').text()).toBe('');
            // The loaded rows, the head and the loading row.
            expect(wrapper.get('table').attributes('aria-rowcount')).toBe('1002');
            wrapper.unmount();
        }
    });

    it('draws each placeholder at the measured row height, as the window counts it', async () => {
        geometry.rowHeight = 48;
        const wrapper = mountWindowed({ rows: LOADED, rowCount: 20000, reserveRows: true });
        await settle();
        await scrollTo(wrapper, 40 + 15000 * 48);
        const rows = placeholders(wrapper);
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) {
            expect((row.element as HTMLElement).style.height).toBe('48px');
        }
    });

    it('says the count once per selection, not again when a page lands', async () => {
        const wrapper = mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            selectionCount: true,
            selectedKeys: [],
        });
        await settle();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const status = wrapper.get('[data-slot="data-table-status"]');
            await wrapper.setProps({ selectedKeys: ['part-00001', 'part-00002'] });
            vi.advanceTimersByTime(500);
            await nextTick();
            expect(status.text()).toBe('Selected: 2 of 1,000');
            await wrapper.setProps({ loadingMore: true });
            expect(status.text()).toBe('Loading data…');
            await wrapper.setProps({ rows: parts(2000), loadingMore: false });
            // The stale count is not said again, and the new total alone says nothing.
            expect(status.text()).toBe('');
            vi.advanceTimersByTime(1000);
            await nextTick();
            expect(status.text()).toBe('');
            expect(wrapper.get('[data-slot="data-table-selection-count"]').text()).toBe(
                'Selected: 2 of 2,000',
            );
            await wrapper.setProps({ selectedKeys: ['part-00001', 'part-00002', 'part-00003'] });
            vi.advanceTimersByTime(500);
            await nextTick();
            expect(status.text()).toBe('Selected: 3 of 2,000');
        } finally {
            vi.useRealTimers();
        }
    });

    it('says a count that rested while the loading words held the line once they leave', async () => {
        const wrapper = mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            selectionCount: true,
            selectedKeys: [],
            loadingMore: true,
        });
        await settle();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const status = wrapper.get('[data-slot="data-table-status"]');
            await wrapper.setProps({ selectedKeys: ['part-00001'] });
            vi.advanceTimersByTime(500);
            await nextTick();
            expect(status.text()).toBe('Loading data…');
            await wrapper.setProps({ rows: parts(2000), loadingMore: false });
            expect(status.text()).toBe('Selected: 1 of 2,000');
        } finally {
            vi.useRealTimers();
        }
    });

    it('ignores reserveRows without virtual', async () => {
        const wrapper = mountWindowed({
            virtual: false,
            rows: parts(20),
            rowCount: 200,
            reserveRows: true,
        });
        await settle();
        expect(placeholders(wrapper)).toHaveLength(0);
        expect(wrapper.find('[data-slot="data-table-status"]').exists()).toBe(false);
    });
});

describe('DataTable with virtual, dragging rows', () => {
    it('a dragged row scrolled out of the window still ends cleanly', async () => {
        const wrapper = mountWindowed({ rowDraggable: true, canDrop: () => true });
        await settle();
        const first = rowEl(wrapper, 1)!;
        expect(first.getAttribute('draggable')).toBe('true');
        const start = new Event('dragstart', { bubbles: true, cancelable: true });
        Object.defineProperty(start, 'dataTransfer', {
            value: { setData: () => {}, clearData: () => {}, setDragImage: () => {}, types: [] },
        });
        first.dispatchEvent(start);
        await settle();
        expect(first.className).toContain('opacity-40');
        // The drag preview is not a row: it sits outside the table, beyond the spacer rows.
        const preview = wrapper.find('[data-slot="data-table-drag-preview"]').element;
        expect(preview.closest('table')).toBeNull();
        await scrollTo(wrapper, 5000 * 32);
        expect(rowEl(wrapper, 1)).toBeNull();
        document.dispatchEvent(new Event('dragend'));
        await scrollTo(wrapper, 0);
        expect(rowEl(wrapper, 1)!.className).not.toContain('opacity-40');
        expect(wrapper.findAll('[data-drop-target]')).toHaveLength(0);
        expect(spacers(wrapper).every((row) => !row.hasAttribute('draggable'))).toBe(true);
    });
});
