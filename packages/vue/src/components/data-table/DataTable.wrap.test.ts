import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

// A column's `wrap` (issue #268): its body cells and its total break their lines and long words
// instead of forcing a sideways scroll, its head keeps its one line and a 12rem floor, and every
// cell of a row sits at its top, by its own class, so that a caller's `align-*` still wins. The
// React package's `DataTable.wrap.test.tsx` holds the same cases by name.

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
    note: string;
    hours: number;
}

const NOTE =
    'Rear hub bearings replaced, the freehub body was worn through; customer asked us to keep the old cassette for the winter bike';

const rows: Job[] = [
    { id: 1, parent: null, bike: 'Gravel, Ines', note: NOTE, hours: 3 },
    { id: 2, parent: 1, bike: 'Commuter, Pavel', note: 'Brake pads', hours: 1 },
    {
        id: 3,
        parent: null,
        bike: 'Cargo, Ruth',
        note: 'https://example.test/parts/9471-x',
        hours: 2,
    },
];

const plain: DataTableColumn[] = [
    { key: 'bike', label: 'Bike', sortable: true },
    { key: 'note', label: 'Note' },
    { key: 'hours', label: 'Hours', align: 'right' },
];

/** The same columns with the note wrapping. */
const wrapping = (note: Partial<DataTableColumn> = {}): DataTableColumn[] =>
    plain.map((column) => (column.key === 'note' ? { ...column, wrap: true, ...note } : column));

const cells = {
    'cell:bike': ({ row }: { row: Job }) => row.bike,
    'cell:note': ({ row }: { row: Job }) => row.note,
    'cell:hours': ({ row }: { row: Job }) => String(row.hours),
};

const totals = {
    'footer-cell:bike': () => 'Total',
    'footer-cell:note': () => 'Three jobs on the bench this week, two of them waiting for parts',
    'footer-cell:hours': () => '6',
};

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
const heads = () => Array.from(document.querySelectorAll<HTMLElement>('thead > tr > th'));
const bodyRows = () =>
    Array.from(document.querySelectorAll<HTMLTableRowElement>('tbody tr[data-row-key]'));
/** The cell of a column, by its key, in a body row. */
const cellOf = (tr: HTMLTableRowElement, key: string, columns = plain) =>
    tr.querySelectorAll<HTMLElement>('td')[
        columns.findIndex((column) => column.key === key) +
            (tr.querySelector('[data-selection-cell]') === null ? 0 : 1)
    ]!;
const classes = (el: Element) => el.className.split(/\s+/);
/** Whether every cell of a row sits at its top and none in its middle. */
const allTop = (tr: Element) =>
    Array.from(tr.querySelectorAll(':scope > td')).every(
        (td) => classes(td).includes('align-top') && !classes(td).includes('align-middle'),
    );
const noneTop = (tr: Element) =>
    Array.from(tr.querySelectorAll(':scope > td')).every(
        (td) => !classes(td).includes('align-top') && classes(td).includes('align-middle'),
    );

/** The configurations a table without `wrap` is pinned in. */
const PINNED: Record<string, Record<string, unknown>> = {
    plain: {
        columns: [
            { key: 'bike', label: 'Bike', sortable: true },
            { key: 'note', label: 'Note', truncate: true },
            { key: 'hours', label: 'Hours', align: 'right' },
        ],
        rowHref: (row: Job) => `https://example.test/jobs/${row.id}`,
    },
    flush: {
        flush: true,
        selectedKeys: [2],
        rowActions: () => [{ label: 'Close the job', handler: () => undefined }],
    },
    tree: { parentKey: (row: Job) => row.parent, openKeys: [1] },
    path: {
        parentKey: (row: Job) => row.parent,
        treeFlat: true,
        rowPath: (row: Job) => (row.parent === null ? [] : ['Gravel, Ines']),
    },
    virtual: { virtual: true },
    cards: { cardsBelow: 'md', cardTitleColumn: 'bike' },
};

describe('DataTable, a table without wrap', () => {
    // Fails if: a table whose columns carry no `wrap` draws anything other than it drew before
    // `wrap` arrived, in the browser or on a server. The figures are the hashes of main's output.
    it('draws the same markup as before wrap arrived', async () => {
        const drawn: Record<string, string> = {};
        for (const [name, extra] of Object.entries(PINNED)) {
            if (name === 'cards') phone();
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
        }
        await flushPromises();
        expect(drawn).toMatchInlineSnapshot(`
          {
            "cards": "53665c1fa1f6a5e2",
            "cards server": "005a91a16e525bd7",
            "flush": "a1e625021c8ceb23",
            "flush server": "1aa41914fb4b5c2b",
            "path": "c0776ad461a3b104",
            "path server": "4b6555da34b97c93",
            "plain": "32fa181e44ffe601",
            "plain server": "8fc633b9cedba86c",
            "tree": "95f22af343708f0d",
            "tree server": "13dda86eaf1dd5c3",
            "virtual": "89b6457152db7e7d",
            "virtual server": "2844ac69010915a1",
          }
        `);
    });
});

describe('DataTable, a wrapping column', () => {
    // Fails if: a wrapping column's cells keep the cell's one line, or the others lose it.
    it('wraps its body cells and breaks long words, and leaves the other columns on one line', () => {
        mountTable({ columns: wrapping() });
        for (const tr of bodyRows()) {
            const note = classes(cellOf(tr, 'note'));
            expect(note).toContain('whitespace-normal');
            expect(note).toContain('wrap-anywhere');
            expect(note).not.toContain('whitespace-nowrap');
            expect(note).not.toContain('max-w-0');
            expect(classes(cellOf(tr, 'bike'))).toContain('whitespace-nowrap');
            expect(classes(cellOf(tr, 'hours'))).toContain('whitespace-nowrap');
        }
    });

    // Fails if: the head of a wrapping column wraps its label, or loses its floor.
    it('keeps its head on one line, with a 12rem floor', () => {
        mountTable({ columns: wrapping() });
        const [bike, note, hours] = heads();
        expect(classes(note!)).toContain('whitespace-nowrap');
        expect(classes(note!)).toContain('min-w-48');
        expect(classes(bike!)).not.toContain('min-w-48');
        expect(classes(hours!)).not.toContain('min-w-48');
    });

    // Fails if: the floor overrides a length the caller gave the column.
    it.each([
        ['width', { width: '20rem' }],
        ['minWidth', { minWidth: '8rem' }],
        ['w-* in headClass', { headClass: 'w-24' }],
        ['w-* in class', { class: 'w-24' }],
    ])('leaves the floor out when the column has a %s', (_name, length) => {
        mountTable({ columns: wrapping(length) });
        expect(classes(heads()[1]!)).not.toContain('min-w-48');
        expect(classes(cellOf(bodyRows()[0]!, 'note'))).toContain('wrap-anywhere');
    });

    // Fails if: the floor is merged after the caller's head classes and replaces their minimum.
    it.each([
        ['headClass', { headClass: 'min-w-32' }],
        ['class', { class: 'min-w-[10rem]' }],
    ])("lets a caller's min-w-* in %s replace the floor", (_name, given) => {
        mountTable({ columns: wrapping(given) });
        const head = classes(heads()[1]!);
        expect(head).not.toContain('min-w-48');
        expect(head).toContain(Object.values(given)[0]);
    });

    // Fails if: the other cells of a growing row stay in its middle, or a table without a
    // wrapping column sets its cells at the top.
    it('sets every cell of a row at its top while a column wraps', async () => {
        const wrapper = mountTable({
            columns: wrapping(),
            selectedKeys: [],
            rowActions: () => [{ label: 'Close the job', handler: () => undefined }],
        });
        for (const tr of bodyRows()) {
            expect(tr.querySelector('[data-selection-cell]')).not.toBeNull();
            expect(tr.querySelector('[data-actions-cell]')).not.toBeNull();
            expect(allTop(tr)).toBe(true);
        }
        await wrapper.setProps({ visibleKeys: ['bike', 'hours'] } as never);
        for (const tr of bodyRows()) expect(noneTop(tr)).toBe(true);
    });

    // Fails if: the top alignment outranks a caller's own `align-*` on a cell.
    it.each([
        ['cellClass', { cellClass: 'align-bottom' }],
        ['class', { class: 'align-bottom' }],
    ])("lets a caller's align-* in %s win over the top", (_name, given) => {
        const columns = plain.map((column) =>
            column.key === 'note'
                ? { ...column, wrap: true }
                : column.key === 'bike'
                  ? { ...column, ...given }
                  : column,
        );
        mountTable({ columns });
        for (const tr of bodyRows()) {
            const bike = classes(cellOf(tr, 'bike'));
            expect(bike).toContain('align-bottom');
            expect(bike).not.toContain('align-top');
            expect(classes(cellOf(tr, 'hours'))).toContain('align-top');
        }
    });

    // Fails if: a grouped table's rows stay in the middle, or its group header changes.
    it('sets grouped rows at their top and leaves the group header as it was', () => {
        const group = { groupKey: (row: Job) => (row.hours > 1 ? 'Long' : 'Short') };
        mountTable(group);
        const header = () =>
            Array.from(document.querySelectorAll('[data-testid="data-table-group"]')).map(
                (row) => row.outerHTML,
            );
        const before = header();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountTable({ ...group, columns: wrapping() });
        expect(header()).toEqual(before);
        expect(bodyRows()).toHaveLength(3);
        for (const tr of bodyRows()) {
            expect(allTop(tr)).toBe(true);
            expect(classes(cellOf(tr, 'note'))).toContain('wrap-anywhere');
        }
    });

    // Fails if: a flush table's pinned actions cell stays in the middle of a growing row.
    it('sets a flush row and its pinned actions cell at their top', () => {
        mountTable({
            columns: wrapping(),
            flush: true,
            rowActions: () => [{ label: 'Close the job', handler: () => undefined }],
        });
        for (const tr of bodyRows()) {
            expect(allTop(tr)).toBe(true);
            expect(classes(tr.querySelector('[data-actions-cell]')!)).toContain('align-top');
        }
    });

    // Fails if: a wrapping column draws differently right to left: every class is logical.
    it('draws the same classes right to left', () => {
        const drawn = () =>
            bodyRows().map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.className));
        mountTable({ columns: wrapping() });
        const ltr = drawn();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountTable({ columns: wrapping(), dir: 'rtl' });
        expect(document.querySelector('[dir="rtl"]')).not.toBeNull();
        expect(drawn()).toEqual(ltr);
    });

    // Fails if: a wrapping column's total keeps one line, or the totals row stays in the middle.
    it('wraps its total and sets the totals row at its top', () => {
        mountTable({ columns: wrapping() }, totals);
        const row = document.querySelector<HTMLElement>('[data-testid="data-table-totals"]')!;
        expect(allTop(row)).toBe(true);
        const note = row.querySelector<HTMLElement>('[data-footer-cell="note"]')!;
        expect(classes(note)).toContain('wrap-anywhere');
        expect(classes(note)).not.toContain('whitespace-nowrap');
        expect(classes(row.querySelector('[data-footer-cell="hours"]')!)).toContain(
            'whitespace-nowrap',
        );
    });

    // Fails if: a tree's caret and indent are centred against a wrapping label.
    it('keeps a tree row caret and a flat row path on the first line of a wrapping label', async () => {
        const first: DataTableColumn[] = [
            { key: 'note', label: 'Note', wrap: true },
            { key: 'hours', label: 'Hours', align: 'right' },
        ];
        const wrapper = mountTable({
            columns: first,
            parentKey: (row: Job) => row.parent,
            openKeys: [1],
        });
        const tree = document.querySelectorAll<HTMLElement>('[data-slot="data-table-tree-cell"]');
        expect(tree.length).toBe(3);
        for (const cell of tree) {
            expect(classes(cell)).toContain('items-start');
            expect(classes(cell)).not.toContain('items-center');
        }
        await wrapper.setProps({
            treeFlat: true,
            rowPath: (row: Job) => (row.parent === null ? [] : ['Gravel, Ines']),
        } as never);
        const label = document.querySelector('[data-slot="data-table-tree-label"]')!;
        expect(classes(label.parentElement!)).toContain('items-start');
    });

    // Fails if: a row link that wraps draws its ring open at every line's end.
    it('draws a wrapping row link with a ring round each line', () => {
        mountTable({
            columns: wrapping(),
            rowHref: (row: Job) => `https://example.test/jobs/${row.id}`,
            rowLinkColumn: 'note',
        });
        const link = document.querySelector<HTMLElement>('[data-slot="data-table-row-link"]')!;
        expect(classes(link)).toContain('box-decoration-clone');
    });

    // Fails if: `wrap` on a column the card draws changes the card. A guard: it passes on main.
    it('changes nothing on a card, whose values wrap already', async () => {
        phone();
        const one = mountTable({ cardsBelow: 'md', cardTitleColumn: 'bike' });
        await nextTick();
        const before = one.html();
        one.unmount();
        mounted.splice(0);
        const two = mountTable({ columns: wrapping(), cardsBelow: 'md', cardTitleColumn: 'bike' });
        await nextTick();
        expect(two.find('[data-slot="data-table-card-fields"]').exists()).toBe(true);
        expect(two.html()).toBe(before);
    });
});

describe('DataTable, wrap where it cannot hold', () => {
    // Fails if: `wrap` beats `truncate`, or the clash is not said, or is said twice.
    it('lets truncate win on the same column, with one warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountTable({ columns: wrapping({ truncate: true }) });
        const note = classes(cellOf(bodyRows()[0]!, 'note'));
        expect(note).toContain('max-w-0');
        expect(note).not.toContain('wrap-anywhere');
        expect(classes(heads()[1]!)).not.toContain('min-w-48');
        expect(noneTop(bodyRows()[0]!)).toBe(true);
        await wrapper.setProps({ rows: rows.slice(1) } as never);
        const said = warn.mock.calls.filter(([text]) => String(text).includes('`truncate` wins'));
        expect(said).toHaveLength(1);
    });

    // Fails if: a windowed table wraps, which its one measured row height cannot hold, or the
    // reason is not said once.
    it('draws a windowed table on one line, with one warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountTable({ columns: wrapping(), virtual: true });
        await nextTick();
        const tr = bodyRows()[0]!;
        expect(classes(cellOf(tr, 'note'))).not.toContain('wrap-anywhere');
        expect(noneTop(tr)).toBe(true);
        expect(classes(heads()[1]!)).not.toContain('min-w-48');
        await wrapper.setProps({ rows: rows.slice(1) } as never);
        const said = warn.mock.calls.filter(([text]) =>
            String(text).includes('a column with `wrap` does not wrap'),
        );
        expect(said).toHaveLength(1);
    });

    // Fails if: a table that wraps is warned about windowing it never asked for. A guard: it
    // passes on main.
    it('says nothing while it is not windowed', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mountTable({ columns: wrapping() });
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: the wrapping table the server writes differs from the one the client draws.
    it('hydrates a wrapping table without a warning', async () => {
        const table = () =>
            h(
                DataTable as never,
                tableProps({ columns: wrapping() }) as never,
                {
                    ...cells,
                    ...totals,
                } as never,
            );
        const html = await renderToString(createSSRApp(table));
        expect(html).toContain('wrap-anywhere');
        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation((...args) => messages.push(args.join(' ')));
        vi.spyOn(console, 'error').mockImplementation((...args) => messages.push(args.join(' ')));
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(table);
        app.config.warnHandler = (message) => messages.push(message);
        app.mount(host);
        await nextTick();
        await nextTick();
        expect(messages).toEqual([]);
        const drawn = Array.from(host.querySelectorAll('tbody tr[data-row-key]'));
        expect(drawn).toHaveLength(3);
        for (const tr of drawn) expect(allTop(tr)).toBe(true);
        app.unmount();
    });
});

// The `actions` cell's `actionsWrap` (issue #323): a reason beside or in place of the buttons takes
// several lines, in a column of 12rem, on the terms of a column's `wrap`.
describe('DataTable, a wrapping actions cell', () => {
    const REASON = 'Cannot be closed: the brake pads for it are still on order';
    const menu = { rowActions: () => [{ label: 'Print the tag', handler: () => undefined }] };
    const reason = { actions: () => h('span', { class: 'reason' }, REASON) };
    const actionCells = () => Array.from(document.querySelectorAll('td[data-actions-cell]'));
    const actionsHead = () =>
        classes(document.querySelector('[data-testid="data-table-actions-head"]')!);

    // Fails if: the cell keeps its one line, its column loses the floor, or a row's cells do not
    // sit at its top.
    it('wraps the cell in a column of 12rem and sets the row at its top', () => {
        mountTable({ actionsWrap: true }, { ...reason, ...totals });
        expect(actionCells()).toHaveLength(3);
        for (const cell of actionCells()) {
            expect(classes(cell)).toEqual(
                expect.arrayContaining(['whitespace-normal', 'wrap-anywhere', 'text-right']),
            );
            expect(classes(cell)).not.toContain('whitespace-nowrap');
        }
        expect(actionsHead()).toEqual(expect.arrayContaining(['w-px', 'min-w-48']));
        for (const tr of bodyRows()) {
            expect(allTop(tr)).toBe(true);
            expect(classes(cellOf(tr, 'note'))).toContain('whitespace-nowrap');
        }
        expect(allTop(document.querySelector('[data-testid="data-table-totals"]')!)).toBe(true);
    });

    // Fails if: a flush table's pinned cell loses its place or its wash while it wraps.
    it('keeps the pinned cell of a flush table pinned', () => {
        mountTable({ actionsWrap: true, flush: true, ...menu }, reason);
        for (const cell of [...actionCells().map(classes), actionsHead()]) {
            expect(cell).toEqual(expect.arrayContaining(['sticky', 'right-0']));
        }
        expect(classes(actionCells()[0]!)).toContain('wrap-anywhere');
        expect(actionsHead()).toContain('min-w-48');
        expect(actionCells()[0]!.querySelector('[data-slot="row-actions"]')).not.toBeNull();
    });

    // Fails if: the table changes without the prop, or with nothing in the cell that can break.
    it('changes nothing without actionsWrap, or with the kebab alone', async () => {
        const drawn = (props: Record<string, unknown>, slots = {}) => {
            const wrapper = mountTable(props, slots);
            const out = wrapper.html().replace(/id="reka-[^"]*"/g, '');
            wrapper.unmount();
            mounted.splice(0);
            return out;
        };
        expect(drawn({ ...menu, actionsWrap: true })).toBe(drawn(menu));
        expect(drawn({ actionsWrap: true })).toBe(drawn({}));
        mountTable({}, reason);
        expect(classes(actionCells()[0]!)).toContain('whitespace-nowrap');
        expect(actionsHead()).not.toContain('min-w-48');
        expect(noneTop(bodyRows()[0]!)).toBe(true);
    });

    // Fails if: a windowed table wraps the cell, or the reason is not said once.
    it('ignores it in a windowed table, with one warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountTable({ actionsWrap: true, virtual: true }, reason);
        await nextTick();
        expect(classes(actionCells()[0]!)).not.toContain('wrap-anywhere');
        expect(actionsHead()).not.toContain('min-w-48');
        expect(noneTop(bodyRows()[0]!)).toBe(true);
        await wrapper.setProps({ rows: rows.slice(1) } as never);
        const said = warn.mock.calls.filter(([text]) =>
            String(text).includes('`actionsWrap` does not wrap the actions'),
        );
        expect(said).toHaveLength(1);
    });

    // Fails if: a card's actions keep their whole width, which pushes the title off its line.
    it('gives a card its actions half of the head line at the most', async () => {
        phone();
        const cards = { cardsBelow: 'md', cardTitleColumn: 'bike' };
        const held = () => classes(document.querySelector('span[data-actions-cell]')!);
        const plainCards = mountTable(cards, reason);
        await nextTick();
        expect(held()).toEqual(['flex', 'shrink-0', 'items-center', 'gap-1']);
        plainCards.unmount();
        mounted.splice(0);
        mountTable({ ...cards, actionsWrap: true }, reason);
        await nextTick();
        expect(held()).toEqual(expect.arrayContaining(['max-w-1/2', 'flex-wrap', 'wrap-anywhere']));
    });
});
