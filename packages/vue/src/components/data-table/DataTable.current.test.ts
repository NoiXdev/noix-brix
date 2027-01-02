import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn } from '@noix-dev/brix-core';
import { FrameListDetail } from '../frames';
import DataTable from './DataTable.vue';
import {
    CARD_CURRENT,
    CARD_CURRENT_FLUSH,
    PINNED_CELL_CURRENT_WASH,
    ROW_CURRENT,
    ROW_CURRENT_BAR,
} from './currentRowClasses';
import { CELL_DROP_MARK, ROW_DROP_MARK } from './dataTableDragClasses';

// The current row (`currentKey`, issue #269): the row whose record is open beside the list. It
// takes an opaque `--muted` fill and a 3px `--primary` bar at its start, carries
// `aria-current="true"`, is the tab stop until a row has taken focus, and is brought into view
// when its key changes. The React package's `DataTable.current.test.tsx` holds the same cases by
// name.

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

interface Job {
    id: number;
    parent: number | null;
    bike: string;
    bench: string;
    hours: number;
}

const rows: Job[] = [
    { id: 1048, parent: null, bike: 'Wheel build, Ines', bench: 'Bench 2', hours: 3 },
    { id: 1053, parent: null, bike: 'Brake bleed, Pavel', bench: 'Bench 1', hours: 1 },
    { id: 1061, parent: 1048, bike: 'Spoke tension, Ines', bench: 'Bench 2', hours: 2 },
];

const plain: DataTableColumn[] = [
    { key: 'bike', label: 'Job', sortable: true },
    { key: 'bench', label: 'Bench' },
    { key: 'hours', label: 'Hours', align: 'right' },
];

const cells = {
    'cell:bike': ({ row }: { row: Job }) => row.bike,
    'cell:bench': ({ row }: { row: Job }) => row.bench,
    'cell:hours': ({ row }: { row: Job }) => String(row.hours),
};

const totals = {
    'footer-cell:bike': () => 'Total',
    'footer-cell:hours': () => '6',
};

const menu = () => [{ label: 'Close the job', handler: () => undefined }];

function tableProps(props: Record<string, unknown>) {
    return {
        'aria-label': 'Jobs on the bench',
        columns: plain,
        rows,
        rowKey: (row: Job) => row.id,
        sort: null,
        columnMenu: false,
        ...props,
    };
}

function mountTable(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: tableProps(props) as never,
        slots: { ...cells, ...slots } as never,
    });
    mounted.push(wrapper);
    return wrapper;
}

/** A viewport 375px wide, for the card list (`cardsBelow`). */
function phone(): void {
    vi.stubGlobal('matchMedia', (media: string) => ({
        matches: /max-width/.test(media) || /min-width:\s*(\d+)px/.exec(media)?.[1] === '0',
        media,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
    }));
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const classes = (el: Element) => el.className.split(/\s+/);
const rowOf = (key: number) =>
    document.querySelector<HTMLElement>(`[data-testid="data-table-row"][data-row-key="${key}"]`)!;
const currentRows = () => Array.from(document.querySelectorAll('[aria-current]'));
const firstCell = (key: number) => rowOf(key).querySelector<HTMLElement>(':scope > td')!;

/** The configurations a table without `currentKey` is pinned in. */
const PINNED: Record<string, Record<string, unknown>> = {
    plain: { rowHref: (row: Job) => `https://example.test/jobs/${row.id}` },
    activatable: { rowActivatable: true, selectedKeys: [1061] },
    flush: { flush: true, selectedKeys: [1053], rowActions: menu },
    tree: { parentKey: (row: Job) => row.parent, openKeys: [1048] },
    virtual: { virtual: true, rowActivatable: true },
    cards: { cardsBelow: 'md', cardTitleColumn: 'bike', rowActivatable: true },
    flushCards: { cardsBelow: 'md', cardTitleColumn: 'bike', flush: true, rowActions: menu },
};

describe('DataTable, a table without currentKey', () => {
    // Fails if: a table given no `currentKey` draws anything other than it drew before the
    // current row arrived, in the browser or on a server. The figures are the hashes of main's
    // output.
    it('draws the same markup as before the current row arrived', async () => {
        const drawn: Record<string, string> = {};
        for (const [name, extra] of Object.entries(PINNED)) {
            if (name.endsWith('ards')) phone();
            const slots = name === 'flush' ? { ...cells, ...totals } : cells;
            const wrapper = mount(DataTable as never, {
                attachTo: document.body,
                props: tableProps(extra) as never,
                slots: slots as never,
            });
            mounted.push(wrapper);
            await nextTick();
            drawn[name] = sha(wrapper.html());
            drawn[`${name} server`] = sha(
                await renderToString(
                    createSSRApp(() => h(DataTable as never, tableProps(extra) as never, slots)),
                ),
            );
            wrapper.unmount();
            mounted.splice(0);
            document.body.innerHTML = '';
            vi.unstubAllGlobals();
            vi.stubGlobal('ResizeObserver', Observer);
            vi.stubGlobal('IntersectionObserver', Observer);
        }
        await flushPromises();
        expect(drawn).toMatchInlineSnapshot(`
          {
            "activatable": "ca429d45c6900f7d",
            "activatable server": "644a429f6cb51a38",
            "cards": "a8fcf5b24a50d03b",
            "cards server": "2b962f3867309888",
            "flush": "d02fbf0e155042ad",
            "flush server": "8d032a6df05302ae",
            "flushCards": "b4a981dc49fd6e99",
            "flushCards server": "7230f3bbb0f3c79b",
            "plain": "b174efb74626fb2b",
            "plain server": "51b036b2c815b33c",
            "tree": "4616a22d41781d57",
            "tree server": "e3431099e878fecc",
            "virtual": "5c78c68e97cb7981",
            "virtual server": "dbbc5ea5c36a1f7b",
          }
        `);
    });
});

/** jsdom draws no layout and has no `scrollIntoView`: a stand-in for each case, taken away after. */
function stubScroll(impl: (this: Element, options?: ScrollIntoViewOptions) => void = () => {}) {
    const into = vi.fn(impl);
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
        value: into,
        configurable: true,
        writable: true,
    });
    return into;
}
afterEach(() => {
    delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

const FILL = ROW_CURRENT.split(' ');
const BAR = ROW_CURRENT_BAR.split(' ');
const has = (el: Element, list: string[]) => list.every((c) => classes(el).includes(c));
const lacks = (el: Element, list: string[]) => list.every((c) => !classes(el).includes(c));

function rightClick(on: Element): void {
    on.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
    on.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
}

function drag(el: Element, type: string): void {
    const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(event, 'dataTransfer', {
        value: {
            types: [],
            dropEffect: 'move',
            effectAllowed: 'all',
            items: [],
            files: [],
            getData: () => '',
            setData: () => {},
            clearData: () => {},
            setDragImage: () => {},
        },
    });
    el.dispatchEvent(event);
}

describe('DataTable, the current row (1, the API)', () => {
    // Fails if: `currentKey` marks no row, a row it does not name, or keeps a mark when it moves.
    it('1-1, 1-2: marks the one row whose key it names, and moves with the key', async () => {
        const wrapper = mountTable({ currentKey: 1053 });
        expect(currentRows()).toEqual([rowOf(1053)]);
        await wrapper.setProps({ currentKey: 1048 } as never);
        expect(currentRows()).toEqual([rowOf(1048)]);
        await wrapper.setProps({ currentKey: null } as never);
        expect(currentRows()).toEqual([]);
    });

    // Fails if: the row is not brought into view on mount and when the key changes, by the
    // nearest way, or the scroll moves focus.
    it('1-3: brings the row into view on mount and on a key change, focus untouched', async () => {
        const seen: (string | null)[] = [];
        const into = stubScroll(function (this: Element) {
            seen.push(this.getAttribute('data-row-key'));
        });
        const field = document.body.appendChild(document.createElement('input'));
        field.focus();
        const wrapper = mountTable({ currentKey: 1053, rowActivatable: true });
        await flushPromises();
        expect(seen).toEqual(['1053']);
        expect(into.mock.calls[0]).toEqual([{ block: 'nearest' }]);
        await wrapper.setProps({ currentKey: 1061 } as never);
        await flushPromises();
        expect(seen).toEqual(['1053', '1061']);
        expect(document.activeElement).toBe(field);
    });

    // Fails if: a sort, new rows or a layout change scroll to the current row again.
    it('1-3: scrolls nothing on a sort, a filter or a layout change', async () => {
        const into = stubScroll();
        const wrapper = mountTable({ currentKey: 1053 });
        await flushPromises();
        expect(into).toHaveBeenCalledTimes(1);
        await wrapper.setProps({ sort: { column: 'bike', direction: 'desc' } } as never);
        await wrapper.setProps({ rows: [...rows].reverse() } as never);
        await wrapper.setProps({ rows: rows.slice(1) } as never);
        await wrapper.setProps({ flush: true } as never);
        await flushPromises();
        expect(into).toHaveBeenCalledTimes(1);
    });

    // Fails if: the current row is not the tab stop before a row has taken focus, or still takes
    // it from the row that held focus last.
    it('1-4: is the tab stop until a row has taken focus', async () => {
        const wrapper = mountTable({ currentKey: 1053, rowActivatable: true });
        expect(rowOf(1053).getAttribute('tabindex')).toBe('0');
        expect(rowOf(1048).getAttribute('tabindex')).toBe('-1');
        rowOf(1061).focus();
        await nextTick();
        expect(rowOf(1061).getAttribute('tabindex')).toBe('0');
        await wrapper.setProps({ currentKey: 1048 } as never);
        expect(rowOf(1061).getAttribute('tabindex')).toBe('0');
        expect(rowOf(1048).getAttribute('tabindex')).toBe('-1');
    });

    // Fails if: the current row is not a stop `FrameListDetail` can put focus on when a phone's
    // detail closes and no row of the list has held it.
    it("1-4: is where FrameListDetail's way back lands", async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.matches('[data-slot="frame-list-detail"]') ? 500 : 0;
        });
        const frame = mount(FrameListDetail, {
            attachTo: document.body,
            props: { listLabel: 'Repair jobs', open: true },
            slots: {
                list: () =>
                    h(
                        DataTable as never,
                        tableProps({ currentKey: 1053, rowActivatable: true }) as never,
                        cells as never,
                    ),
                detail: () => h('p', 'Front brake pads worn'),
            },
        });
        mounted.push(frame);
        await flushPromises();
        frame.get<HTMLElement>('[data-slot="frame-list-detail-back"]').element.focus();
        await frame.setProps({ open: false });
        await flushPromises();
        expect(document.activeElement).toBe(rowOf(1053));
    });

    // Fails if: the current row of a tree is not its stop, or a plain table's rows take focus.
    it('1-4: is the stop of a tree, and adds no stop to a table without one', () => {
        mountTable({ currentKey: 1053, parentKey: (row: Job) => row.parent });
        expect(rowOf(1053).getAttribute('tabindex')).toBe('0');
        document.body.innerHTML = '';
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountTable({ currentKey: 1053 });
        expect(rowOf(1053).hasAttribute('tabindex')).toBe(false);
    });

    // Fails if: a current row that is not drawn marks another, unfolds its parent or its group,
    // or scrolls.
    it('1-5: a row that is not drawn marks nothing, unfolds nothing and scrolls nothing', async () => {
        const into = stubScroll();
        const wrapper = mountTable({
            currentKey: 1061,
            parentKey: (row: Job) => row.parent,
            openKeys: [],
        });
        await flushPromises();
        expect(currentRows()).toEqual([]);
        expect(wrapper.emitted('update:openKeys')).toBeUndefined();
        expect(rowOf(1048).getAttribute('tabindex')).toBe('0');
        wrapper.unmount();
        mounted.splice(0);
        const grouped = mountTable({
            currentKey: 1053,
            groupKey: (row: Job) => row.bench,
            collapsedGroups: ['Bench 1'],
        });
        await flushPromises();
        expect(currentRows()).toEqual([]);
        expect(grouped.emitted('update:collapsedGroups')).toBeUndefined();
        await grouped.setProps({ rows: rows.slice(0, 1), collapsedGroups: [] } as never);
        await flushPromises();
        expect(currentRows()).toEqual([]);
        expect(into).not.toHaveBeenCalled();
    });

    // Fails if: the scroll takes the current row of a table nested in a panel for its own, or
    // asks a `data-testid` of the caller's which table a row belongs to.
    it("1-3: scrolls to its own row, never to a nested table's row of the same key", async () => {
        const seen: Element[] = [];
        stubScroll(function (this: Element) {
            seen.push(this);
        });
        const wrapper = mountTable(
            { currentKey: null, expandedKeys: [1048], 'data-testid': 'bench-jobs' },
            {
                expanded: () =>
                    h(
                        DataTable as never,
                        tableProps({ currentKey: 1053 }) as never,
                        cells as never,
                    ),
            },
        );
        await flushPromises();
        seen.length = 0;
        await wrapper.setProps({ currentKey: 1053 } as never);
        await flushPromises();
        const [nested, own] = currentRows();
        expect(nested!.closest('[data-slot="data-table-panel"]')).not.toBeNull();
        expect(own!.closest('[data-slot="data-table-panel"]')).toBeNull();
        expect(seen).toEqual([own]);
    });

    // Fails if: the totals row takes the current row's mark.
    it('never marks the totals row', () => {
        mountTable({ currentKey: 1053, flush: true }, totals);
        expect(document.querySelector('tfoot')).not.toBeNull();
        expect(document.querySelector('tfoot [aria-current]')).toBeNull();
        expect(currentRows()).toEqual([rowOf(1053)]);
    });
});

describe('DataTable, the current row (2, the look)', () => {
    // Fails if: the row lacks the opaque fill or the bar, or keeps a wash that would win over it.
    it('2-1: takes the opaque --muted and the bar, and no half wash', () => {
        mountTable({ currentKey: 1053, selectedKeys: [] });
        expect(has(rowOf(1053), FILL)).toBe(true);
        expect(has(rowOf(1053), BAR)).toBe(true);
        expect(classes(rowOf(1053)).filter((c) => c.endsWith('bg-muted/50'))).toEqual([]);
        expect(lacks(rowOf(1048), [...FILL, ...BAR])).toBe(true);
    });

    // Fails if: a cell of the current row changes its ink or anything else.
    it('2-2: leaves every cell as it is on any other row', () => {
        mountTable({ currentKey: 1053, selectedKeys: [], rowActions: menu });
        const cellsOf = (key: number) =>
            Array.from(rowOf(key).querySelectorAll(':scope > td')).map((td) => td.className);
        expect(cellsOf(1053)).toEqual(cellsOf(1048));
    });

    // Fails if: the bar does not step in under the row's inset focus ring.
    it('2-3: steps the bar 2px in while the row shows its focus ring', () => {
        mountTable({ currentKey: 1053, rowActivatable: true });
        expect(classes(rowOf(1053))).toContain('focus-visible:outline-solid');
        expect(classes(rowOf(1053))).toContain(
            'focus-visible:[&>td:first-child]:after:inset-y-0.5',
        );
        expect(classes(rowOf(1053))).toContain('focus-visible:[&>td:first-child]:after:start-0.5');
    });

    // Fails if: the fill gives way to the chosen, the menu-open or the hover wash, or wins over
    // the drop mark, or the bar leaves with the drop mark.
    it('2-4: holds its fill chosen and with its menu open, and gives the fill to the drop mark', async () => {
        mountTable({
            currentKey: 1053,
            selectedKeys: [1053],
            rowActions: menu,
            canDrop: () => true,
        });
        expect(rowOf(1053).getAttribute('data-state')).toBe('selected');
        expect(has(rowOf(1053), FILL)).toBe(true);
        rightClick(firstCell(1053));
        await flushPromises();
        expect(rowOf(1053).hasAttribute('data-menu-open')).toBe(true);
        expect(has(rowOf(1053), FILL)).toBe(true);
        expect(classes(rowOf(1053)).filter((c) => c.endsWith('bg-muted/50'))).toEqual([]);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        drag(firstCell(1053), 'dragenter');
        await nextTick();
        expect(rowOf(1053).hasAttribute('data-drop-target')).toBe(true);
        expect(has(rowOf(1053), ROW_DROP_MARK.split(' '))).toBe(true);
        expect(classes(rowOf(1053))).not.toContain('bg-muted');
        expect(has(rowOf(1053), BAR)).toBe(true);
    });

    // Fails if: a flush table's pinned actions cell stays card-coloured beside the current row,
    // or keeps its current fill under the drop mark.
    it("2-4: gives a flush table's pinned cell the current fill", async () => {
        mountTable({ currentKey: 1053, flush: true, rowActions: menu, canDrop: () => true });
        const pinned = rowOf(1053).querySelector('[data-actions-cell]')!;
        expect(classes(pinned)).toContain(PINNED_CELL_CURRENT_WASH);
        expect(classes(rowOf(1048).querySelector('[data-actions-cell]')!)).not.toContain(
            PINNED_CELL_CURRENT_WASH,
        );
        drag(firstCell(1053), 'dragenter');
        await nextTick();
        expect(classes(rowOf(1053).querySelector('[data-actions-cell]')!)).not.toContain(
            PINNED_CELL_CURRENT_WASH,
        );
    });

    // Fails if: the bar is placed by a physical side, or on a pseudo-element the drop mark uses.
    it('2-5: draws the bar on the first cell, at its logical start', () => {
        expect(ROW_CURRENT_BAR).toContain('[&>td:first-child]:after:start-0');
        expect(ROW_CURRENT_BAR).toContain('[&>td:first-child]:after:border-s-3');
        expect(ROW_CURRENT_BAR).not.toMatch(/left|right|before:|border-l|border-r/);
        expect(CELL_DROP_MARK).toContain('before:');
        expect(CELL_DROP_MARK).not.toContain('after:');
    });

    // Fails if: the bar does not reach a tall row's full height, or the cells of a wrapping
    // current row lose their place at the top.
    it('spans a tall row and keeps a wrapping row at its top', () => {
        mountTable({
            currentKey: 1053,
            columns: plain.map((column) =>
                column.key === 'bike' ? { ...column, wrap: true } : column,
            ),
        });
        expect(ROW_CURRENT_BAR).toContain('[&>td:first-child]:after:inset-y-0');
        for (const td of rowOf(1053).querySelectorAll(':scope > td')) {
            expect(classes(td)).toContain('align-top');
        }
    });
});

describe('DataTable, the current row (3, what it says)', () => {
    // Fails if: the row carries another token, or says anything more than the attribute.
    it('3-1, 3-2: carries aria-current="true" and no other words', () => {
        mountTable({ currentKey: 1053, rowHref: (row: Job) => `/jobs/${row.id}` });
        expect(rowOf(1053).getAttribute('aria-current')).toBe('true');
        expect(rowOf(1053).querySelector('[aria-current]')).toBeNull();
        const names = (el: Element) =>
            ['aria-label', 'aria-labelledby', 'aria-describedby', 'title'].map((name) =>
                el.getAttribute(name),
            );
        expect(names(rowOf(1053))).toEqual(names(rowOf(1048)));
        expect(rowOf(1053).textContent).toBe('Brake bleed, PavelBench 11');
    });
});

describe('DataTable, the current row (4, the cards)', () => {
    // Fails if: a current card lacks the attribute, the fill, the ink or the bar.
    it('4-1: gives the card the row look, with its text in --foreground', () => {
        phone();
        mountTable({ currentKey: 1053, cardsBelow: 'md', cardTitleColumn: 'bike' });
        const card = rowOf(1053);
        expect(card.tagName).toBe('LI');
        expect(card.getAttribute('aria-current')).toBe('true');
        expect(has(card, CARD_CURRENT.split(' '))).toBe(true);
        expect(classes(card)).not.toContain('text-card-foreground');
        expect(classes(card)).not.toContain('bg-card');
        expect(lacks(rowOf(1048), ['bg-muted', 'text-foreground'])).toBe(true);
    });

    // Fails if: a flush current card keeps the rounded, inset bar, or does not step it in under
    // its inset ring.
    it('4-1: gives a flush card the bar its full height', () => {
        phone();
        mountTable({
            currentKey: 1053,
            cardsBelow: 'md',
            cardTitleColumn: 'bike',
            flush: true,
            rowActivatable: true,
        });
        const card = rowOf(1053);
        expect(has(card, CARD_CURRENT_FLUSH.split(' '))).toBe(true);
        expect(classes(card)).not.toContain('after:inset-y-3');
        expect(classes(card)).toContain('focus-visible:outline-solid');
        expect(card.getAttribute('tabindex')).toBe('0');
    });
});

describe('DataTable, the current row (5, density, touch and print)', () => {
    // Fails if: the bar takes another width at a density step or the touch size, or is drawn
    // as a background, which a browser leaves off paper.
    it('5-1, 5-2: is 3px everywhere and a border', () => {
        for (const bar of [ROW_CURRENT_BAR, CARD_CURRENT, CARD_CURRENT_FLUSH]) {
            expect(bar).toMatch(/after:border-s-3 /);
            expect(bar).not.toMatch(/after:bg-|after:w-|print:|density|touch/);
        }
    });
});

describe('DataTable, the current row on a server', () => {
    // Fails if: the mark is drawn only once mounted, or the scroll reads the document while
    // rendering.
    it('draws the mark on the server and hydrates without a warning', async () => {
        const table = () =>
            h(
                DataTable as never,
                tableProps({ currentKey: 1053, rowActivatable: true }) as never,
                {
                    ...cells,
                } as never,
            );
        const html = await renderToString(createSSRApp(table));
        expect(html).toMatch(/<tr[^>]*data-row-key="1053"[^>]*aria-current="true"/);
        expect(html).toMatch(/<tr[^>]*data-row-key="1053"[^>]*tabindex="0"/);
        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation((...args) => messages.push(args.join(' ')));
        vi.spyOn(console, 'error').mockImplementation((...args) => messages.push(args.join(' ')));
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(table);
        app.config.warnHandler = (message) => messages.push(message);
        app.mount(host);
        await flushPromises();
        expect(messages).toEqual([]);
        expect(host.querySelector('[aria-current="true"]')?.getAttribute('data-row-key')).toBe(
            '1053',
        );
        app.unmount();
    });
});
