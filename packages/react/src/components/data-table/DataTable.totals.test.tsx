import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DataTable, type DataTableProps } from './DataTable';
import { PINNED_CELL_WASH } from './pinned';

// The totals row (`footerCells`): one cell per drawn column in the table's footer, before the
// full-width `footer`. The Vue package's `DataTable.totals.test.ts` holds the same cases by name.

installDomShims();

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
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

const cells: DataTableProps<Month>['cells'] = {
    mechanic: ({ row }) => row.mechanic,
    bench: ({ row }) => row.bench,
    hours: ({ row }) => String(row.hours),
    amount: ({ row }) => String(row.amount),
};

const footerCells: DataTableProps<Month>['footerCells'] = {
    mechanic: () => 'Total',
    bench: () => 'Every bench',
    hours: () => '367',
    amount: () => <strong data-testid="amount-total">23855</strong>,
};

function mount(props: Partial<DataTableProps<Month>> = {}) {
    const onRowActivate = vi.fn();
    const view = render(
        <DataTable<Month>
            aria-label="Hours this month"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            sort={null}
            columnMenu={false}
            cells={cells}
            footerCells={footerCells}
            onRowActivate={onRowActivate}
            {...props}
        />,
    );
    return { ...view, onRowActivate };
}

const totals = () => document.querySelector<HTMLElement>('[data-testid="data-table-totals"]');
const totalsCells = () => Array.from(totals()!.children) as HTMLElement[];
const headCells = () => Array.from(document.querySelectorAll('thead > tr:first-child > th'));
const bodyRows = () =>
    Array.from(document.querySelectorAll<HTMLElement>('tbody > [data-testid="data-table-row"]'));

describe('DataTable totals row', () => {
    // Fails if: a total lands under the wrong column, loses its column's align or class, or
    // takes the body's `cellClass`.
    it('draws one cell under each drawn column, with its align', () => {
        mount();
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
        mount({ visibleKeys: ['mechanic', 'bench', 'amount'], footerCells: { amount: () => '1' } });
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
        mount({
            selectedKeys: [],
            expanded: ({ row }) => row.bench,
            actions: () => <button type="button">Open</button>,
        });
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
        mount({ flush: true, actions: () => <button type="button">Open</button> });
        const last = totalsCells().at(-1)!;
        // `PINNED_CELL`, its card fill replaced by the wash as on the head (`tailwind-merge`).
        for (const token of ['sticky', 'right-0', PINNED_CELL_WASH]) {
            expect(last.classList.contains(token)).toBe(true);
        }
        cleanup();
        mount({ actions: () => <button type="button">Open</button> });
        expect(totalsCells().at(-1)!.className).not.toContain('sticky');
    });

    // Fails if: the totals come after the paging footer, or one of the two goes missing.
    it('draws the totals row first and the full-width footer after it', () => {
        mount({ footer: <nav data-testid="pager">Page 1 of 1</nav> });
        const footRows = Array.from(document.querySelectorAll('tfoot > tr'));
        expect(document.querySelectorAll('tfoot')).toHaveLength(1);
        expect(footRows).toHaveLength(2);
        expect(footRows[0]).toBe(totals());
        expect(footRows[1]!.querySelector('[data-testid="pager"]')).not.toBeNull();
        expect(footRows[1]!.querySelector('td')!.getAttribute('colspan')).toBe('3');
    });

    // Fails if: the row is drawn for no footer cell at all, or under no column.
    it('draws no totals row without a footer cell or without a drawn column', () => {
        mount({ footerCells: {} });
        expect(totals()).toBeNull();
        expect(document.querySelector('tfoot')).toBeNull();
        cleanup();
        mount({ visibleKeys: [] });
        expect(totals()).toBeNull();
    });

    // Fails if: the totals row reads as a record: activatable, selectable, a stop or counted.
    it('is not activatable, selectable, focusable or counted', () => {
        const view = mount({ rowActivatable: true, selectedKeys: [2], selectionCount: true });
        fireEvent.click(totalsCells()[1]!);
        expect(view.onRowActivate).not.toHaveBeenCalled();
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
    it('is skipped by the keys', () => {
        mount({ rowActivatable: true });
        const [first, , last] = bodyRows();
        act(() => first!.focus());
        fireEvent.keyDown(first!, { key: 'End' });
        expect(document.activeElement).toBe(last);
        fireEvent.keyDown(last!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(last);
        expect(totals()!.contains(document.activeElement)).toBe(false);
    });

    // Fails if: the totals lose their column under a group header or a tree's indent.
    it('lines up under a grouped table and a tree', () => {
        mount({ groupKey: (row) => (row.hours > 100 ? 'full' : 'part'), selectedKeys: [] });
        expect(totalsCells()).toHaveLength(headCells().length);
        expect(totalsCells()[1]!.getAttribute('data-footer-cell')).toBe('mechanic');
        cleanup();
        mount({ parentKey: (row) => (row.id === 3 ? 1 : null), expandedKeys: [1] });
        expect(totalsCells()).toHaveLength(headCells().length);
        expect(totalsCells()[0]!.getAttribute('data-footer-cell')).toBe('mechanic');
    });

    // Fails if: a table given no footer cell renders anything other than it did before the
    // totals row: a second row, an empty one or another class. The strings are the output of
    // the commit before the totals row.
    it('renders a table without totals exactly as before', () => {
        const after = () => {
            const table = document.querySelector('table')!;
            return table.innerHTML.slice(table.innerHTML.indexOf('</tbody>'));
        };
        mount({
            columns: [{ key: 'mechanic', label: 'Mechanic' }],
            rows: [rows[0]!],
            footerCells: undefined,
            footer: 'Page 1',
        });
        expect(after()).toBe(
            '</tbody><tfoot data-slot="table-footer" class="bg-muted/50 border-t [&amp;&gt;tr]:last:border-b-0 font-normal"><tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors hover:bg-transparent"><td colspan="1" data-slot="table-cell" class="align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 px-2.5 py-2"><div data-slot="data-table-footer">Page 1</div></td></tr></tfoot>',
        );
        cleanup();
        mount({ footerCells: undefined });
        expect(after()).toBe('</tbody>');
    });

    // Fails if: the totals follow the column list rather than the drawn order.
    it('follows the drawn column order', () => {
        mount({ columnOrder: 'visibleKeys', visibleKeys: ['amount', 'mechanic', 'hours'] });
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
            mount({ flush: true, actions: () => <button type="button">Open</button> });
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
        mount({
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
        mount({
            footerCells: {
                ...footerCells,
                mechanic: () => (
                    <button type="button" aria-expanded="true">
                        Total
                    </button>
                ),
            },
        });
        expect(totals()!.className).toContain('has-aria-expanded:bg-transparent');
        expect(totals()!.className).not.toContain('has-aria-expanded:bg-muted/50');
    });

    // Fails if: a table that is not windowed writes row counts because of the totals.
    it('writes no row counts outside a windowed table', () => {
        mount({ footer: 'Page 1' });
        expect(document.querySelector('table')!.hasAttribute('aria-rowcount')).toBe(false);
        expect(totals()!.hasAttribute('aria-rowindex')).toBe(false);
    });
});
