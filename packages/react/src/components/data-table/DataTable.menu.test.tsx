import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DataTable, type DataTableProps } from './DataTable';

installDomShims();

afterEach(() => {
    cleanup();
    document.dispatchEvent(new Event('pointerdown'));
    document.body.replaceChildren();
    document.body.removeAttribute('style');
});

interface Job {
    id: number;
    parent: number | null;
    customer: string;
    bike: string;
}

const columns: DataTableColumn[] = [
    { key: 'customer', label: 'Customer' },
    { key: 'bike', label: 'Bike' },
];

const jobs: Job[] = [
    { id: 1, parent: null, customer: 'Mara Linden', bike: 'Tourer' },
    { id: 2, parent: 1, customer: 'Tomás Oyelaran', bike: 'Cargo' },
    { id: 3, parent: null, customer: 'Hannah Voss', bike: 'Fixie' },
    { id: 4, parent: null, customer: 'Pavel Idris', bike: 'Gravel' },
];

const cells: DataTableProps<Job>['cells'] = {
    customer: ({ row }) => <span>{row.customer}</span>,
    bike: ({ row }) => <span>{row.bike}</span>,
};

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function mountJobs(props: Partial<DataTableProps<Job>> = {}) {
    const result = render(
        <DataTable<Job>
            columns={columns}
            rows={jobs}
            rowKey={(row) => row.id}
            visibleKeys={['customer', 'bike']}
            sort={null}
            columnMenu={false}
            cells={cells}
            {...props}
        />,
    );
    await settle();
    return result;
}

const mask = (html: string): string =>
    html
        .replace(/ (id|aria-controls|aria-labelledby|aria-describedby)="[^"]*"/g, ' $1="…"')
        .replace(/\s+style="[^"]*"/g, '')
        // Where floating-ui put the panel is layout, not markup, and jsdom's layout leaks.
        .replace(/ data-(side|align)="[^"]*"/g, '');

const tbody = (): string => mask(document.querySelector('tbody')!.outerHTML);

// Pinned from the shipped sources before the target row: a table without `rowActions` renders
// its body rows as it did, in flat mode and in tree mode.
describe("DataTable's target row", () => {
    it("keeps today's row without rowActions", async () => {
        await mountJobs();
        expect(tbody()).toMatchInlineSnapshot(
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><tr data-testid="data-table-row" data-row-key="1" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Mara Linden</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td></tr><tr data-testid="data-table-row" data-row-key="2" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tomás Oyelaran</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Cargo</span></td></tr><tr data-testid="data-table-row" data-row-key="3" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Hannah Voss</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td></tr><tr data-testid="data-table-row" data-row-key="4" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Pavel Idris</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td></tr></tbody>"`,
        );
    });

    it("keeps today's tree row without rowActions", async () => {
        await mountJobs({ parentKey: (row) => row.parent, rowActivatable: true });
        expect(tbody()).toMatchInlineSnapshot(
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><tr data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0" aria-level="1" aria-setsize="3" aria-posinset="1" aria-expanded="false" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><button aria-label="Expand" tabindex="-1" type="button" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button><span data-slot="data-table-tree-label" class="min-w-0 font-semibold"><span>Mara Linden</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td></tr><tr data-testid="data-table-row" data-body-row="" data-row-key="3" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="2" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Hannah Voss</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td></tr><tr data-testid="data-table-row" data-body-row="" data-row-key="4" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="3" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Pavel Idris</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td></tr></tbody>"`,
        );
    });
});

describe("DataTable's target row, with a row menu", () => {
    const handler = vi.fn();
    const rowActions = (row: Job) =>
        row.id === 4
            ? []
            : [
                  { label: 'Open', handler, testid: `open-${row.id}` },
                  { label: 'Delete', handler, danger: true },
              ];
    const rowOf = (id: number): HTMLTableRowElement =>
        document.querySelector<HTMLTableRowElement>(`tbody tr[data-row-key="${id}"]`)!;
    const panels = (): NodeListOf<HTMLElement> => document.querySelectorAll('[role="menu"]');
    const contextOn = (target: Element, clientX = 120, clientY = 80): MouseEvent => {
        const event = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX,
            clientY,
        });
        act(() => {
            target.dispatchEvent(event);
        });
        return event;
    };

    for (const mode of ['flat', 'tree'] as const) {
        const extra: Partial<DataTableProps<Job>> =
            mode === 'tree' ? { parentKey: (row) => row.parent } : {};

        it(`holds the row's wash while its menu is open (${mode})`, async () => {
            await mountJobs({ rowActions, ...extra, rowActivatable: true });
            const row = rowOf(1);
            expect(row.className).not.toContain('data-[menu-open]');
            expect(row.hasAttribute('data-menu-open')).toBe(false);

            contextOn(row.querySelector('td')!);
            await settle();
            expect(row.getAttribute('data-menu-open')).toBe('');
            expect(row.className).toContain('data-[menu-open]:bg-muted/50');

            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await settle();
            expect(panels()).toHaveLength(0);
            expect(row.hasAttribute('data-menu-open')).toBe(false);
            expect(row.className).not.toContain('data-[menu-open]');
        });

        it(`marks a focusable row with a menu (${mode})`, async () => {
            await mountJobs({ rowActions, ...extra, rowActivatable: true });
            expect(rowOf(1).getAttribute('aria-haspopup')).toBe('menu');
            expect(rowOf(4).hasAttribute('aria-haspopup')).toBe(false);
        });

        it(`switches to another row in one right-click (${mode})`, async () => {
            await mountJobs({ rowActions, ...extra, rowActivatable: true });
            contextOn(rowOf(1).querySelector('td')!);
            await settle();
            const other = rowOf(3).querySelector('td span')!;
            Object.defineProperty(document, 'elementFromPoint', {
                configurable: true,
                value: () => other,
            });
            try {
                fireEvent.pointerDown(document.documentElement, {
                    button: 2,
                    pointerType: 'mouse',
                });
                const event = contextOn(document.documentElement, 150, 90);
                await settle();
                expect(event.defaultPrevented).toBe(true);
                expect(panels()).toHaveLength(1);
                expect(document.querySelector('[data-testid="open-3"]')).not.toBeNull();
                expect(rowOf(3).getAttribute('data-menu-open')).toBe('');
                expect(rowOf(1).hasAttribute('data-menu-open')).toBe(false);
            } finally {
                delete (document as unknown as Record<string, unknown>).elementFromPoint;
            }
        });
    }

    it('marks the row whose menu the kebab opened', async () => {
        await mountJobs({ rowActions });
        fireEvent.pointerDown(document.querySelector('[data-testid="data-table-row-menu-2"]')!, {
            button: 0,
            pointerType: 'mouse',
        });
        await settle();
        expect(rowOf(2).getAttribute('data-menu-open')).toBe('');
        expect(rowOf(2).hasAttribute('aria-haspopup')).toBe(false);
    });

    it("keeps the browser's menu on an image in a row", async () => {
        await mountJobs({
            rowActions,
            cells: {
                customer: ({ row }) => (
                    <img alt={row.customer} src="data:," data-testid={`img-${row.id}`} />
                ),
            },
        });
        const event = contextOn(document.querySelector('[data-testid="img-1"]')!);
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(panels()).toHaveLength(0);
    });
});
