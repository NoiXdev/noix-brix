import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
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

function mountJobs(props: Record<string, unknown> = {}) {
    const wrapper = mount(DataTable, {
        attachTo: document.body,
        props: {
            columns,
            rows: jobs,
            rowKey: (row: unknown) => (row as Job).id,
            visibleKeys: ['customer', 'bike'],
            sort: null,
            columnMenu: false,
            ...props,
        } as never,
        slots: {
            'cell:customer': ({ row }: { row: Job }) => h('span', row.customer),
            'cell:bike': ({ row }: { row: Job }) => h('span', row.bike),
        } as never,
    });
    mounted.push(wrapper);
    return wrapper;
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
        mountJobs();
        await flushPromises();
        expect(tbody()).toMatchInlineSnapshot(
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><!--v-if--><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="1"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Mara Linden</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="2"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tomás Oyelaran</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Cargo</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="3"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Hannah Voss</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="4"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Pavel Idris</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td><!--v-if--></tr><!--v-if--></tbody>"`,
        );
    });

    it("keeps today's tree row without rowActions", async () => {
        mountJobs({ parentKey: (row: unknown) => (row as Job).parent, rowActivatable: true });
        await flushPromises();
        expect(tbody()).toMatchInlineSnapshot(
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><!--v-if--><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0" aria-level="1" aria-setsize="3" aria-posinset="1" aria-expanded="false"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><button type="button" tabindex="-1" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" aria-label="Expand"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button><span data-slot="data-table-tree-label" class="min-w-0 font-semibold"><span>Mara Linden</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" data-testid="data-table-row" data-body-row="" data-row-key="3" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="2"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Hannah Voss</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" data-testid="data-table-row" data-body-row="" data-row-key="4" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="3"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Pavel Idris</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td><!--v-if--></tr><!--v-if--></tbody>"`,
        );
    });
});

describe("DataTable's target row, with a row menu", () => {
    const handler = vi.fn();
    const menu = {
        rowActions: (row: unknown) =>
            (row as Job).id === 4
                ? []
                : [
                      { label: 'Open', handler, testid: `open-${(row as Job).id}` },
                      { label: 'Delete', handler, danger: true },
                  ],
    };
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
        target.dispatchEvent(event);
        return event;
    };
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };

    for (const mode of ['flat', 'tree'] as const) {
        const extra = mode === 'tree' ? { parentKey: (row: unknown) => (row as Job).parent } : {};

        it(`holds the row's wash while its menu is open (${mode})`, async () => {
            mountJobs({ ...menu, ...extra, rowActivatable: true });
            await settle();
            const row = rowOf(1);
            expect(row.className).not.toContain('data-[menu-open]');
            expect(row.hasAttribute('data-menu-open')).toBe(false);

            contextOn(row.querySelector('td')!);
            await settle();
            expect(row.getAttribute('data-menu-open')).toBe('');
            expect(row.className).toContain('data-[menu-open]:bg-muted/50');

            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await settle();
            expect(panels()).toHaveLength(0);
            expect(row.hasAttribute('data-menu-open')).toBe(false);
            expect(row.className).not.toContain('data-[menu-open]');
        });

        it(`marks a focusable row with a menu (${mode})`, async () => {
            mountJobs({ ...menu, ...extra, rowActivatable: true });
            await settle();
            expect(rowOf(1).getAttribute('aria-haspopup')).toBe('menu');
            expect(rowOf(4).hasAttribute('aria-haspopup')).toBe(false);
        });

        it(`switches to another row in one right-click (${mode})`, async () => {
            mountJobs({ ...menu, ...extra, rowActivatable: true });
            await settle();
            contextOn(rowOf(1).querySelector('td')!);
            await settle();
            const other = rowOf(3).querySelector('td span')!;
            Object.defineProperty(document, 'elementFromPoint', {
                configurable: true,
                value: () => other,
            });
            try {
                document.documentElement.dispatchEvent(
                    new MouseEvent('pointerdown', { bubbles: true, button: 2 }),
                );
                await flushPromises();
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
        mountJobs(menu);
        await settle();
        (document.querySelector('[data-testid="data-table-row-menu-2"]') as HTMLElement).click();
        await settle();
        expect(rowOf(2).getAttribute('data-menu-open')).toBe('');
        expect(rowOf(2).hasAttribute('aria-haspopup')).toBe(false);
    });

    it("keeps the browser's menu on an image in a row", async () => {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns,
                rows: jobs,
                rowKey: (row: unknown) => (row as Job).id,
                visibleKeys: ['customer', 'bike'],
                sort: null,
                columnMenu: false,
                ...menu,
            } as never,
            slots: {
                'cell:customer': ({ row }: { row: Job }) =>
                    h('img', { alt: row.customer, src: 'data:,', 'data-testid': `img-${row.id}` }),
            } as never,
        });
        mounted.push(wrapper);
        await settle();
        const event = contextOn(document.querySelector('[data-testid="img-1"]')!);
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(panels()).toHaveLength(0);
    });
});
