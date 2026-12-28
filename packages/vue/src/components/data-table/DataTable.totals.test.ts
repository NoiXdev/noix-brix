import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';
import { PINNED_CELL_WASH } from './pinned';

// The totals row (`footer-cell:<key>`): one cell per drawn column in the table's footer, before
// the full-width `footer` slot. The React package's `DataTable.totals.test.tsx` holds the same
// cases by name.

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

interface Month {
    id: number;
    mechanic: string;
    bench: string;
    hours: number;
    amount: number;
}

const columns: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic' },
    { key: 'bench', label: 'Bench', defaultVisible: false },
    { key: 'hours', label: 'Hours', align: 'right', class: 'tabular-nums' },
    { key: 'amount', label: 'Amount', align: 'right', cellClass: 'text-muted-foreground' },
];

const rows: Month[] = [
    { id: 1, mechanic: 'Ines', bench: 'Bench 1', hours: 142, amount: 9230 },
    { id: 2, mechanic: 'Pavel', bench: 'Bench 2', hours: 128, amount: 8320 },
    { id: 3, mechanic: 'Ruth', bench: 'Bench 3', hours: 97, amount: 6305 },
];

const cells = {
    'cell:mechanic': ({ row }: { row: Month }) => row.mechanic,
    'cell:bench': ({ row }: { row: Month }) => row.bench,
    'cell:hours': ({ row }: { row: Month }) => String(row.hours),
    'cell:amount': ({ row }: { row: Month }) => String(row.amount),
};

const footerCells = {
    'footer-cell:mechanic': () => 'Total',
    'footer-cell:bench': () => 'Every bench',
    'footer-cell:hours': () => '367',
    'footer-cell:amount': () => h('strong', { 'data-testid': 'amount-total' }, '23855'),
};

function mountTable(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = footerCells,
) {
    const onRowActivate = vi.fn();
    const wrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: {
            'aria-label': 'Hours this month',
            columns,
            rows,
            rowKey: (row: Month) => row.id,
            sort: null,
            columnMenu: false,
            onRowActivate,
            ...props,
        } as never,
        slots: { ...cells, ...slots } as never,
    });
    mounted.push(wrapper);
    return { wrapper, onRowActivate };
}

const totals = () => document.querySelector<HTMLElement>('[data-testid="data-table-totals"]');
const totalsCells = () => Array.from(totals()!.children) as HTMLElement[];
const headCells = () => Array.from(document.querySelectorAll('thead > tr:first-child > th'));
const bodyRows = () =>
    Array.from(document.querySelectorAll<HTMLElement>('tbody > [data-testid="data-table-row"]'));
const unmountAll = () => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
};

describe('DataTable totals row', () => {
    // Fails if: a total lands under the wrong column, loses its column's align or class, or
    // takes the body's `cellClass`.
    it('draws one cell under each drawn column, with its align', () => {
        mountTable();
        expect(totals()!.closest('tfoot')).not.toBeNull();
        const drawn = totalsCells();
        expect(drawn.map((cell) => cell.tagName)).toEqual(['TD', 'TD', 'TD']);
        expect(drawn.map((cell) => cell.getAttribute('data-footer-cell'))).toEqual([
            'mechanic',
            'hours',
            'amount',
        ]);
        expect(drawn.map((cell) => cell.textContent)).toEqual(['Total', '367', '23855']);
        expect(drawn[0]!.className).not.toContain('text-right');
        expect(drawn[1]!.className).toContain('text-right');
        expect(drawn[1]!.className).toContain('tabular-nums');
        expect(drawn[2]!.className).toContain('text-right');
        expect(drawn[2]!.className).not.toContain('text-muted-foreground');
        expect(totals()!.className).toContain('font-medium');
        expect(totals()!.className).toContain('hover:bg-transparent');
    });

    // Fails if: a hidden column draws a totals cell, or a column without one draws its neighbour's.
    it('draws no cell for a hidden column and an empty one for a column without a total', () => {
        mountTable(
            { visibleKeys: ['mechanic', 'bench', 'amount'] },
            { 'footer-cell:amount': () => '1' },
        );
        expect(totalsCells().map((cell) => cell.getAttribute('data-footer-cell'))).toEqual([
            'mechanic',
            'bench',
            'amount',
        ]);
        expect(totalsCells().map((cell) => cell.textContent)).toEqual(['', '', '1']);
        expect(document.body.textContent).not.toContain('Every bench');
    });

    // Fails if: the box, caret or actions column is left without a cell, so every total sits off.
    it('draws empty cells under the box, the caret and the actions columns', () => {
        mountTable(
            { selectedKeys: [] },
            {
                ...footerCells,
                expanded: ({ row }: { row: Month }) => row.bench,
                actions: () => h('button', { type: 'button' }, 'Open'),
            },
        );
        const drawn = totalsCells();
        expect(drawn).toHaveLength(headCells().length);
        expect(drawn).toHaveLength(6);
        for (const at of [0, 1, 5]) {
            expect(drawn[at]!.textContent).toBe('');
            expect(drawn[at]!.children).toHaveLength(0);
            expect(drawn[at]!.hasAttribute('data-footer-cell')).toBe(false);
        }
        expect(drawn.slice(2, 5).map((cell) => cell.textContent)).toEqual([
            'Total',
            '367',
            '23855',
        ]);
    });

    // Fails if: a flush table's actions cell scrolls away under the totals, or shows through.
    it('pins the actions cell of a flush table with the head’s opaque wash', () => {
        const actions = () => h('button', { type: 'button' }, 'Open');
        mountTable({ flush: true }, { ...footerCells, actions });
        const last = totalsCells().at(-1)!;
        // `PINNED_CELL`, its card fill replaced by the wash as on the head (`tailwind-merge`).
        for (const token of ['sticky', 'right-0', PINNED_CELL_WASH]) {
            expect(last.classList.contains(token)).toBe(true);
        }
        unmountAll();
        mountTable({}, { ...footerCells, actions });
        expect(totalsCells().at(-1)!.className).not.toContain('sticky');
    });

    // Fails if: the totals come after the paging footer, or one of the two goes missing.
    it('draws the totals row first and the full-width footer after it', () => {
        mountTable(
            {},
            {
                ...footerCells,
                footer: () => h('nav', { 'data-testid': 'pager' }, 'Page 1 of 1'),
            },
        );
        const footRows = Array.from(document.querySelectorAll('tfoot > tr'));
        expect(document.querySelectorAll('tfoot')).toHaveLength(1);
        expect(footRows).toHaveLength(2);
        expect(footRows[0]).toBe(totals());
        expect(footRows[1]!.querySelector('[data-testid="pager"]')).not.toBeNull();
        expect(footRows[1]!.querySelector('td')!.getAttribute('colspan')).toBe('3');
    });

    // Fails if: the row is drawn for no footer cell at all, or under no column.
    it('draws no totals row without a footer cell or without a drawn column', () => {
        mountTable({}, {});
        expect(totals()).toBeNull();
        expect(document.querySelector('tfoot')).toBeNull();
        unmountAll();
        mountTable({ visibleKeys: [] });
        expect(totals()).toBeNull();
    });

    // Fails if: the totals row reads as a record: activatable, selectable, a stop or counted.
    it('is not activatable, selectable, focusable or counted', () => {
        const { onRowActivate } = mountTable({
            rowActivatable: true,
            selectedKeys: [2],
            selectionCount: true,
        });
        totalsCells()[1]!.click();
        expect(onRowActivate).not.toHaveBeenCalled();
        const row = totals()!;
        for (const name of ['tabindex', 'data-row-key', 'data-body-row', 'data-state', 'role']) {
            expect(row.hasAttribute(name)).toBe(false);
        }
        expect(row.querySelector('input, button, [tabindex]')).toBeNull();
        expect(
            document.querySelector('[data-slot="data-table-selection-count"]')?.textContent,
        ).toBe('Selected: 1 of 3');
    });

    // Fails if: the arrows or End walk from the last row into the totals row.
    it('is skipped by the keys', async () => {
        mountTable({ rowActivatable: true });
        const [first, , last] = bodyRows();
        first!.focus();
        first!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        await nextTick();
        expect(document.activeElement).toBe(last);
        last!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        await nextTick();
        expect(document.activeElement).toBe(last);
        expect(totals()!.contains(document.activeElement)).toBe(false);
    });

    // Fails if: the totals lose their column under a group header or a tree's indent.
    it('lines up under a grouped table and a tree', () => {
        mountTable({
            groupKey: (row: Month) => (row.hours > 100 ? 'full' : 'part'),
            selectedKeys: [],
        });
        expect(totalsCells()).toHaveLength(headCells().length);
        expect(totalsCells()[1]!.getAttribute('data-footer-cell')).toBe('mechanic');
        unmountAll();
        mountTable({ parentKey: (row: Month) => (row.id === 3 ? 1 : null), expandedKeys: [1] });
        expect(totalsCells()).toHaveLength(headCells().length);
        expect(totalsCells()[0]!.getAttribute('data-footer-cell')).toBe('mechanic');
    });

    // Fails if: a table that is not windowed writes row counts because of the totals.
    it('writes no row counts outside a windowed table', () => {
        mountTable({}, { ...footerCells, footer: () => 'Page 1' });
        expect(document.querySelector('table')!.hasAttribute('aria-rowcount')).toBe(false);
        expect(totals()!.hasAttribute('aria-rowindex')).toBe(false);
    });

    // Fails if: a table given no footer cell renders anything other than it did before the
    // totals row: a comment left by the totals row's branch, a second row or another class.
    // The strings are the output of the commit before the totals row, server and client.
    it('renders a table without totals exactly as before, on the server and in the DOM', async () => {
        const ROW =
            '<tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors hover:bg-transparent">';
        const CELL =
            '<td data-slot="table-cell" class="align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 px-2.5 py-2" colspan="1">';
        const FOOT =
            '<tfoot data-slot="table-footer" class="bg-muted/50 border-t [&amp;&gt;tr]:last:border-b-0 font-normal">';
        const one = (slots: Record<string, unknown>) =>
            h(
                DataTable as never,
                {
                    'aria-label': 'Hours this month',
                    columns: [{ key: 'mechanic', label: 'Mechanic' }],
                    rows: [rows[0]],
                    rowKey: (row: Month) => row.id,
                    sort: null,
                    columnMenu: false,
                } as never,
                { 'cell:mechanic': cells['cell:mechanic'], ...slots } as never,
            );
        const after = (html: string) =>
            html.slice(html.indexOf('</tbody>'), html.indexOf('</table>'));
        const paged = { footer: () => 'Page 1' };
        expect(after(await renderToString(createSSRApp(() => one(paged))))).toBe(
            `</tbody>${FOOT}<!--[-->${ROW}<!--[-->${CELL}<!--[--><div data-slot="data-table-footer"><!--[-->Page 1<!--]--></div><!--]--></td><!--]--></tr><!--]--></tfoot><!--]-->`,
        );
        expect(after(await renderToString(createSSRApp(() => one({}))))).toBe(
            '</tbody><!--v-if--><!--]-->',
        );
        const drawn = (slots: Record<string, unknown>) => {
            const wrapper = mount({ render: () => one(slots) }, { attachTo: document.body });
            mounted.push(wrapper);
            const table = wrapper.element.querySelector('table')!;
            return table.innerHTML.slice(table.innerHTML.indexOf('</tbody>'));
        };
        expect(drawn(paged)).toBe(
            `</tbody>${FOOT}${ROW}${CELL}<div data-slot="data-table-footer">Page 1</div></td></tr></tfoot>`,
        );
        unmountAll();
        expect(drawn({})).toBe('</tbody><!--v-if-->');
    });

    // Fails if: the totals follow the column list rather than the drawn order.
    it('follows the drawn column order', () => {
        mountTable({ columnOrder: 'visibleKeys', visibleKeys: ['amount', 'mechanic', 'hours'] });
        expect(totalsCells().map((cell) => cell.getAttribute('data-footer-cell'))).toEqual([
            'amount',
            'mechanic',
            'hours',
        ]);
        expect(headCells().map((cell) => cell.textContent?.trim())).toEqual([
            'Amount',
            'Mechanic',
            'Hours',
        ]);
    });

    // Fails if: right to left, the totals leave the body's cells, whose align and pinning are
    // physical: a right-aligned total keeps `text-right`, the pinned cell `right-0`.
    it('keeps the body’s align and pinning right to left', () => {
        document.documentElement.dir = 'rtl';
        try {
            const actions = () => h('button', { type: 'button' }, 'Open');
            mountTable({ flush: true }, { ...footerCells, actions });
            const body = document.querySelector('tbody > tr')!.children;
            const drawn = totalsCells();
            expect(drawn).toHaveLength(body.length);
            expect(drawn[1]!.className).toContain('text-right');
            expect(body[1]!.className).toContain('text-right');
            expect(drawn.at(-1)!.classList.contains('right-0')).toBe(true);
            expect(body[body.length - 1]!.classList.contains('right-0')).toBe(true);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    // Fails if: a long total widens a `truncate` column the body cuts, or is cut itself.
    it('lets a total in a truncate column wrap without widening it', () => {
        mountTable({
            columns: [
                { key: 'mechanic', label: 'Mechanic', truncate: true },
                { key: 'hours', label: 'Hours', align: 'right' },
            ],
        });
        const [total, hours] = totalsCells();
        expect(total!.className).toContain('max-w-0');
        expect(total!.className).toContain('whitespace-normal');
        expect(total!.className).not.toContain('truncate');
        expect(hours!.className).not.toContain('max-w-0');
    });

    // Fails if: an open control in a totals cell lays the row's open wash over the footer's.
    it('takes no wash while a control in it is open', () => {
        mountTable(
            {},
            {
                ...footerCells,
                'footer-cell:mechanic': () =>
                    h('button', { type: 'button', 'aria-expanded': 'true' }, 'Total'),
            },
        );
        expect(totals()!.className).toContain('has-aria-expanded:bg-transparent');
        expect(totals()!.className).not.toContain('has-aria-expanded:bg-muted/50');
    });

    // Fails if: the totals row the server writes differs from the one the client draws.
    it('hydrates the totals row and the footer without a warning', async () => {
        const table = () =>
            h(
                DataTable as never,
                {
                    'aria-label': 'Hours this month',
                    columns,
                    rows,
                    rowKey: (row: Month) => row.id,
                    sort: null,
                    columnMenu: false,
                    selectedKeys: [],
                } as never,
                { ...cells, ...footerCells, footer: () => 'Page 1' } as never,
            );
        const html = await renderToString(createSSRApp(table));
        expect(html).toContain('data-testid="data-table-totals"');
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
        expect(host.querySelectorAll('[data-testid="data-table-totals"] > td')).toHaveLength(4);
        app.unmount();
        vi.restoreAllMocks();
    });
});
