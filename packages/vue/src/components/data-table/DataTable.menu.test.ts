import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
    vi.restoreAllMocks();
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
/**
 * Runs `scroll` with every element 40px higher, as a scroll of the page or of a box leaves them. A
 * row menu closes only once its anchor has moved (#371), and jsdom lays nothing out.
 */
function whileMoved(scroll: () => void): void {
    const own = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
        const { left, top, width, height } = own.call(this);
        return new DOMRect(left, top - 40, width, height);
    };
    try {
        scroll();
    } finally {
        Element.prototype.getBoundingClientRect = own;
    }
}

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
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><!--v-if--><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid" data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0" aria-level="1" aria-setsize="3" aria-posinset="1" aria-expanded="false"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><button type="button" tabindex="-1" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" aria-label="Expand"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button><span data-slot="data-table-tree-label" class="min-w-0 font-semibold"><span>Mara Linden</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid" data-testid="data-table-row" data-body-row="" data-row-key="3" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="2"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Hannah Voss</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td><!--v-if--></tr><!--v-if--><tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid" data-testid="data-table-row" data-body-row="" data-row-key="4" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="3"><!--v-if--><!--v-if--><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Pavel Idris</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td><!--v-if--></tr><!--v-if--></tbody>"`,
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
    /** A row's box, where jsdom lays nothing out: a 60px band from `top`. */
    const boxAt = (el: Element, top: number): void => {
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
            x: 0,
            y: top,
            left: 0,
            top,
            right: 600,
            bottom: top + 60,
            width: 600,
            height: 60,
            toJSON: () => ({}),
        } as DOMRect);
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
            // The modal menu made the page inert: the press reaches the root element, and the row
            // is found by its box.
            boxAt(rowOf(1), 0);
            boxAt(rowOf(3), 80);
            document.documentElement.dispatchEvent(
                new MouseEvent('pointerdown', {
                    bubbles: true,
                    button: 2,
                    clientX: 150,
                    clientY: 90,
                }),
            );
            await flushPromises();
            const event = contextOn(document.documentElement, 150, 90);
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panels()).toHaveLength(1);
            expect(document.querySelector('[data-testid="open-3"]')).not.toBeNull();
            expect(rowOf(3).getAttribute('data-menu-open')).toBe('');
            expect(rowOf(1).hasAttribute('data-menu-open')).toBe(false);
        });
    }

    const escape = (): void => {
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
    };

    /** A second right-click on an inert page, at a point a row's box holds. */
    const secondRightClick = async (y: number): Promise<void> => {
        document.documentElement.dispatchEvent(
            new MouseEvent('pointerdown', { bubbles: true, button: 2, clientX: 150, clientY: y }),
        );
        await flushPromises();
        contextOn(document.documentElement, 150, y);
        await settle();
    };

    // Fails if: the move leaves the held press marked, so Escape drops focus to the body.
    it('returns focus to the row after its menu was moved on it', async () => {
        mountJobs({ ...menu, rowActivatable: true });
        await settle();
        boxAt(rowOf(1), 0);
        rowOf(1).focus();
        contextOn(rowOf(1).querySelector('td')!, 40, 10);
        await settle();
        await secondRightClick(20);
        expect(panels()).toHaveLength(1);
        escape();
        await settle();
        expect(document.activeElement).toBe(rowOf(1));
    });

    // Fails if: after a switch, a row that leaves while its menu is open drops focus to the body.
    it('returns focus to what held it before the first open when the switched row leaves', async () => {
        const wrapper = mountJobs({ ...menu, rowActivatable: true });
        await settle();
        boxAt(rowOf(1), 0);
        boxAt(rowOf(3), 80);
        rowOf(1).focus();
        contextOn(rowOf(1).querySelector('td')!, 40, 10);
        await settle();
        await secondRightClick(90);
        expect(rowOf(3).getAttribute('data-menu-open')).toBe('');
        await wrapper.setProps({ rows: jobs.filter((job) => job.id !== 3) } as never);
        await settle();
        await new Promise((resolve) => setTimeout(resolve, 30));
        if (panels().length > 0) {
            escape();
            await settle();
        }
        expect(document.activeElement).toBe(rowOf(1));
    });

    // Fails if: `rowActions` is called more often than at the base, two calls per row per render.
    it('asks rowActions once per row per render, for 50 rows', async () => {
        let calls = 0;
        const many = Array.from({ length: 50 }, (_, index) => ({
            id: index + 1,
            parent: null,
            customer: `Customer ${index + 1}`,
            bike: 'Tourer',
        }));
        const wrapper = mountJobs({
            rows: many,
            rowActivatable: true,
            rowActions: (row: unknown) => {
                calls += 1;
                return [{ label: 'Open', handler, testid: `open-${(row as Job).id}` }];
            },
        });
        await settle();
        calls = 0;
        await wrapper.setProps({ visibleKeys: ['customer'] } as never);
        await flushPromises();
        expect(calls).toBe(50);
    });

    // State read INSIDE the caller's `rowActions`, never passed through a prop: the table must
    // ask again when it changes, as it did before it asked once per row per render.
    describe('with state read inside rowActions', () => {
        const kebab = (id: number): HTMLElement | null =>
            document.querySelector<HTMLElement>(`[data-testid="data-table-row-menu-${id}"]`);

        // Fails if: a per-render cache outlives the state, so the open item never disables.
        it('disables an item while its menu is open when the state says so', async () => {
            const locked = ref(false);
            mountJobs({
                rowActions: (row: unknown) => [
                    {
                        label: 'Delete',
                        handler,
                        testid: `delete-${(row as Job).id}`,
                        disabled: locked.value,
                    },
                ],
            });
            await settle();
            kebab(1)!.click();
            await settle();
            const item = (): Element => document.querySelector('[data-testid="delete-1"]')!;
            expect(item().getAttribute('aria-disabled')).not.toBe('true');
            locked.value = true;
            await settle();
            expect(item().getAttribute('aria-disabled')).toBe('true');
        });

        // Fails if: a row whose actions become empty keeps its kebab and its menu target.
        it('takes the kebab off a row whose actions become empty', async () => {
            const bare = ref(false);
            mountJobs({
                rowActivatable: true,
                rowActions: (row: unknown) =>
                    bare.value && (row as Job).id === 3 ? [] : [{ label: 'Open', handler }],
            });
            await settle();
            expect(kebab(3)).not.toBeNull();
            expect(rowOf(3).getAttribute('aria-haspopup')).toBe('menu');
            bare.value = true;
            await settle();
            expect(kebab(3)).toBeNull();
            expect(rowOf(3).hasAttribute('aria-haspopup')).toBe(false);
            expect(kebab(1)).not.toBeNull();
        });

        // Fails if: the label is the one asked for before the state changed.
        it('follows a label built from state while the menu is open', async () => {
            const count = ref(0);
            mountJobs({
                rowActions: (row: unknown) => [
                    { label: `Edit ${count.value}`, handler, testid: `edit-${(row as Job).id}` },
                ],
            });
            await settle();
            kebab(1)!.click();
            await settle();
            const text = (): string =>
                document.querySelector('[data-testid="edit-1"]')!.textContent!.trim();
            const seen = [text()];
            for (const next of [1, 2, 3]) {
                count.value = next;
                await settle();
                seen.push(text());
            }
            expect(seen).toEqual(['Edit 0', 'Edit 1', 'Edit 2', 'Edit 3']);
        });
    });

    // The caller owns the sort and the page: either one hands the table other rows in another
    // order, and a right-click opens the menu of the row under the pointer.
    describe('after a sort or a page change', () => {
        const sorted = [...jobs].reverse();
        const nextPage: Job[] = [
            { id: 5, parent: null, customer: 'Ines Okafor', bike: 'Tandem' },
            { id: 6, parent: null, customer: 'Leon Brandt', bike: 'Roadster' },
        ];

        // Fails if: a row's right-click opens the menu of the row that was drawn there before.
        it('opens the menu of the row under the pointer after a sort change', async () => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            await settle();
            await wrapper.setProps({
                rows: sorted,
                sort: { column: 'customer', direction: 'desc' },
            } as never);
            await settle();
            const first = document.querySelector<HTMLElement>('tbody tr[data-row-key]')!;
            expect(first.getAttribute('data-row-key')).toBe('4');
            contextOn(rowOf(3).querySelector('td')!);
            await settle();
            expect(panels()).toHaveLength(1);
            expect(document.querySelector('[data-testid="open-3"]')).not.toBeNull();
            expect(rowOf(3).getAttribute('data-menu-open')).toBe('');
        });

        // Fails if: a second right-click after a page change finds a row of the earlier page.
        it('opens the menu of the row under the pointer after a page change', async () => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            await settle();
            await wrapper.setProps({ rows: nextPage } as never);
            await settle();
            contextOn(rowOf(5).querySelector('td')!, 40, 10);
            await settle();
            expect(document.querySelector('[data-testid="open-5"]')).not.toBeNull();
            boxAt(rowOf(5), 0);
            boxAt(rowOf(6), 80);
            await secondRightClick(90);
            expect(panels()).toHaveLength(1);
            expect(document.querySelector('[data-testid="open-6"]')).not.toBeNull();
            expect(rowOf(6).getAttribute('data-menu-open')).toBe('');
        });
    });

    // Fails if: a flush table's pinned actions cell keeps its card fill beside the held wash.
    it("gives a flush table's pinned actions cell the held wash, only while open", async () => {
        mountJobs({ ...menu, flush: true, rowActivatable: true });
        await settle();
        const cell = (): HTMLElement => rowOf(1).querySelector<HTMLElement>('[data-actions-cell]')!;
        const resting = cell().className;
        expect(resting).not.toContain('menu-open');
        contextOn(rowOf(1).querySelector('td')!);
        await settle();
        expect(cell().className).toContain(
            '[tr[data-menu-open]>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]',
        );
        escape();
        await settle();
        expect(cell().className).toBe(resting);
    });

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

// A row `rowActivatable` refuses keeps its menu: the kebab and a right-click open it, and focus
// goes back to the kebab, because the row itself is not a stop.
describe("DataTable's row menu on a row that does not open", () => {
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };
    const escape = (): void => {
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
    };
    const props = {
        rowActions: () => [{ label: 'Open', handler: () => undefined }],
        rowActivatable: (row: unknown) => (row as Job).id !== 3,
    };
    const kebab = (): HTMLElement =>
        document.querySelector<HTMLElement>('[data-testid="data-table-row-menu-3"]')!;

    // Fails if: the kebab of a refused row does not open its menu, or Escape leaves focus elsewhere.
    it('opens from the kebab and gives focus back to it', async () => {
        mountJobs(props);
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        escape();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // Fails if: a right-click menu on a refused row returns focus to the row, which takes none.
    it('opens from a right-click and gives focus back to the kebab', async () => {
        mountJobs(props);
        await settle();
        const cell = document.querySelector('tbody tr[data-row-key="3"] td')!;
        cell.dispatchEvent(
            new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: 0,
                clientY: 0,
            }),
        );
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        escape();
        await settle();
        expect(document.activeElement).toBe(kebab());
    });
});

// A row that stops opening while something of it holds focus. The menu case is the owner's
// ruling: a menu closing under the user is worse than a focus move that comes late.
describe('DataTable when a row stops opening under its menu', () => {
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };
    // Past the table's last retry of a focus move (a zero-delay timer, then 50ms).
    const pastRetries = async (): Promise<void> => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        await flushPromises();
    };
    const escape = (): void => {
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
    };
    const rowActions = () => [{ label: 'Open', handler: () => undefined }];
    const opensAll = (): boolean => true;
    const opensNotOne = (row: unknown): boolean => (row as Job).id !== 1;
    const kebab = (): HTMLElement =>
        document.querySelector<HTMLElement>('[data-testid="data-table-row-menu-1"]')!;
    const rowOf = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`tbody tr[data-row-key="${id}"]`)!;

    // Fails if: the menu closes when its row stops opening, or Escape then leaves focus anywhere
    // but the row's kebab (the roving stop, say).
    it('keeps the menu open and gives focus back to the kebab on Escape', async () => {
        const wrapper = mountJobs({ rowActions, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        await wrapper.setProps({ rowActivatable: opensNotOne } as never);
        await settle();
        // Escape comes before the table's retries have run: where focus lands must not depend
        // on how long the menu stayed open.
        expect(rowOf(1).hasAttribute('tabindex')).toBe(false);
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        escape();
        await settle();
        await pastRetries();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // Fails if: focus stays on a control inside a row that is no longer a stop, instead of moving
    // to the stop now at the row's position, as for a row that left.
    it('moves focus from a control in the row to the stop at its position', async () => {
        const wrapper = mountJobs({ rowActions, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        expect(document.activeElement).toBe(kebab());
        await wrapper.setProps({ rowActivatable: opensNotOne } as never);
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(rowOf(2));
        expect(rowOf(2).getAttribute('tabindex')).toBe('0');
    });

    // Fails if: a menu item that turns its own row off sends focus to the roving stop once the
    // menu closes, instead of back to the row's kebab. Focus was in the menu, not in the row,
    // when the change was seen, so nothing moves.
    it('gives focus back to the kebab when a menu item turns its row off', async () => {
        let wrapper: VueWrapper | null = null;
        const archive = () => [
            {
                label: 'Archive',
                handler: () => {
                    void wrapper!.setProps({ rowActivatable: opensNotOne } as never);
                },
            },
        ];
        wrapper = mountJobs({ rowActions: archive, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        document.querySelector<HTMLElement>('[role="menuitem"]')!.click();
        await settle();
        await pastRetries();
        await pastRetries();
        expect(rowOf(1).hasAttribute('tabindex')).toBe(false);
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // Fails if: Escape after the menu stayed open well past every retry of the table leaves
    // focus anywhere but the row's kebab.
    it('gives focus back to the kebab on Escape after the menu stayed open long', async () => {
        const wrapper = mountJobs({ rowActions, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        await wrapper.setProps({ rowActivatable: opensNotOne } as never);
        await settle();
        await pastRetries();
        await pastRetries();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        escape();
        await settle();
        await pastRetries();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // The row's actions for row 1 are gone with the change, so its kebab leaves the document.
    const turnsOneOff = {
        rowActivatable: opensNotOne,
        rowActions: (row: unknown) => ((row as Job).id === 1 ? [] : rowActions()),
    };

    // Fails if: a menu item that turns its row off AND takes away the row's kebab leaves focus on
    // the document; the menu has no button to give it back to, so it goes to the stop.
    it('moves focus to the stop when a menu item turns its row off and its kebab goes', async () => {
        let wrapper: VueWrapper | null = null;
        const archive = () => [
            {
                label: 'Archive',
                handler: () => {
                    void wrapper!.setProps(turnsOneOff as never);
                },
            },
        ];
        wrapper = mountJobs({ rowActions: archive, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        document.querySelector<HTMLElement>('[role="menuitem"]')!.click();
        await settle();
        await pastRetries();
        expect(kebab()).toBeNull();
        expect(document.activeElement).toBe(rowOf(2));
    });

    // Fails if: an outside change that turns the row off and takes away its kebab, under the
    // open menu, leaves focus on the document.
    it('moves focus to the stop when an outside change takes the kebab away', async () => {
        const wrapper = mountJobs({ rowActions, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        await wrapper.setProps(turnsOneOff as never);
        await settle();
        await pastRetries();
        expect(kebab()).toBeNull();
        expect(document.activeElement).toBe(rowOf(2));
    });

    // Fails if: a row that stopped opening under its open menu, and is then taken out by that
    // menu's item, drops focus to the document instead of handing it to the stop at its place.
    it('moves focus to the stop when its menu then removes the row', async () => {
        let wrapper: VueWrapper | null = null;
        const remove = (row: unknown) => [
            {
                label: 'Remove',
                handler: () => {
                    void wrapper!.setProps({
                        rows: jobs.filter((job) => job.id !== (row as Job).id),
                    } as never);
                },
            },
        ];
        wrapper = mountJobs({ rowActions: remove, rowActivatable: opensAll });
        await settle();
        kebab().focus();
        kebab().click();
        await settle();
        await wrapper.setProps({ rowActivatable: opensNotOne } as never);
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        document.querySelector<HTMLElement>('[role="menuitem"]')!.click();
        await settle();
        await pastRetries();
        expect(rowOf(1)).toBeNull();
        expect(document.activeElement).toBe(rowOf(2));
    });

    // A menu opened from the row itself: the keyboard's Shift+F10 on the focused row, or a
    // right-click on one of its cells.
    const shiftF10 = (): void => {
        rowOf(1).dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'F10',
                shiftKey: true,
                bubbles: true,
                cancelable: true,
            }),
        );
    };
    const rightClick = (): void => {
        rowOf(1)
            .querySelector('td')!
            .dispatchEvent(
                new MouseEvent('contextmenu', {
                    bubbles: true,
                    cancelable: true,
                    clientX: 5,
                    clientY: 5,
                }),
            );
    };

    for (const [how, open] of [
        ['Shift+F10', shiftF10],
        ['a right-click', rightClick],
    ] as const) {
        // Fails if: a menu opened from a row that then stops opening gives focus back to the row,
        // which takes none, so focus ends on the document instead of on the row's kebab.
        it(`gives focus back to the kebab when the row stops opening under a menu opened by ${how}`, async () => {
            const wrapper = mountJobs({ rowActions, rowActivatable: opensAll });
            await settle();
            rowOf(1).focus();
            open();
            await settle();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
            await wrapper.setProps({ rowActivatable: opensNotOne } as never);
            await settle();
            await pastRetries();
            expect(rowOf(1).hasAttribute('tabindex')).toBe(false);
            escape();
            await settle();
            await pastRetries();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
            expect(document.activeElement).toBe(kebab());
        });

        // Fails if: with no change, a menu opened from a row no longer gives focus back to the row.
        it(`gives focus back to the row from a menu opened by ${how}`, async () => {
            mountJobs({ rowActions, rowActivatable: opensAll });
            await settle();
            rowOf(1).focus();
            open();
            await settle();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
            escape();
            await settle();
            await pastRetries();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
            expect(document.activeElement).toBe(rowOf(1));
        });
    }

    // Fails if: a row that leaves while a menu opened from it is open does not hand focus to the
    // stop now at its position.
    it('moves focus to the stop when a row leaves under a menu opened from it', async () => {
        const wrapper = mountJobs({ rowActions, rowActivatable: opensAll });
        await settle();
        rowOf(1).focus();
        shiftF10();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        await wrapper.setProps({ rows: jobs.filter((job) => job.id !== 1) } as never);
        await settle();
        await pastRetries();
        expect(rowOf(1)).toBeNull();
        expect(document.activeElement).toBe(rowOf(2));
    });
});

// A row `rowActivatable` refuses is not a stop, but focus can still sit in it (its kebab, a link,
// a control in a cell) or in the menu it opened. When it leaves the drawn rows, focus goes to the
// stop now at its position: the one that took the place of the next stop after it, else the last.
describe('DataTable when a refused row leaves', () => {
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };
    // Well past the table's last retry of a focus move (a zero-delay timer, then 50ms).
    const pastRetries = async (): Promise<void> => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        await flushPromises();
    };
    const without = (id: number): Job[] => jobs.filter((job) => job.id !== id);
    const kebab = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`[data-testid="data-table-row-menu-${id}"]`)!;
    const rowOf = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`tbody tr[data-row-key="${id}"]`)!;
    const refuses =
        (id: number) =>
        (row: unknown): boolean =>
            (row as Job).id !== id;

    // Mounts a table whose row menu holds one item that takes its own row out of the data.
    function mountRemoving(rowActivatable: unknown) {
        let wrapper: VueWrapper | null = null;
        const rowActions = (row: unknown) => [
            {
                label: 'Remove',
                handler: () => {
                    void wrapper!.setProps({ rows: without((row as Job).id) } as never);
                },
            },
        ];
        wrapper = mountJobs({ rowActions, rowActivatable });
        return wrapper;
    }

    async function removeFromItsMenu(id: number): Promise<void> {
        await settle();
        kebab(id).focus();
        kebab(id).click();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        document.querySelector<HTMLElement>('[role="menuitem"]')!.click();
        await settle();
        await pastRetries();
    }

    // Fails if: focus falls to the document when a refused row's own menu takes it out, or lands
    // on any stop but the one now where the next stop after it was.
    it('moves focus to the stop at its position when its own menu removes it', async () => {
        mountRemoving(refuses(3));
        await removeFromItsMenu(3);
        expect(rowOf(3)).toBeNull();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(rowOf(4));
    });

    // Fails if: focus on a refused row's kebab falls to the document when the row is taken out
    // of the data from outside.
    it('moves focus to the stop at its position when it is removed from outside', async () => {
        const wrapper = mountJobs({
            rowActions: () => [{ label: 'Open', handler: () => undefined }],
            rowActivatable: refuses(3),
        });
        await settle();
        kebab(3).focus();
        expect(document.activeElement).toBe(kebab(3));
        await wrapper.setProps({ rows: without(3) } as never);
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(rowOf(4));
    });

    // Fails if: a refused last row hands focus to nothing, rather than the last stop.
    it('moves focus to the last stop when no stop came after it', async () => {
        mountRemoving(refuses(4));
        await removeFromItsMenu(4);
        expect(document.activeElement).toBe(rowOf(3));
    });

    // Fails if: a table with no stop at all takes focus somewhere when a row leaves; there is no
    // stop to give it to, so it is left where the browser puts it.
    it('leaves focus alone when the table has no stop', async () => {
        mountRemoving(() => false);
        await removeFromItsMenu(3);
        expect(document.activeElement).toBe(document.body);
    });

    // Fails if: an activatable row's own removal stops handing focus on as it did.
    it('still moves focus on from an activatable row its menu removes', async () => {
        mountRemoving(true);
        await removeFromItsMenu(3);
        expect(document.activeElement).toBe(rowOf(4));
    });
});

// A change that takes only a row's menu button away: the row stays drawn and stays what it was
// (a stop, or a row `rowActivatable` refuses), and `rowActions` gives it nothing now. Focus that
// was on the button, or in its menu, goes to the row if it is a stop, else to the stop at its
// position; a table with no stop, and focus that was elsewhere, are left alone.
describe('DataTable when a row loses its menu button', () => {
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };
    // Well past the table's last retry of a focus move (a zero-delay timer, then 50ms).
    const pastRetries = async (): Promise<void> => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        await flushPromises();
    };
    const kebab = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`[data-testid="data-table-row-menu-${id}"]`)!;
    const rowOf = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`tbody tr[data-row-key="${id}"]`)!;
    const refuses =
        (id: number) =>
        (row: unknown): boolean =>
            (row as Job).id !== id;
    const rowActions = () => [{ label: 'Open', handler: () => undefined }];
    /** `rowActions` that give row `id` nothing. */
    const allBut =
        (id: number) =>
        (row: unknown): { label: string; handler: () => void }[] =>
            (row as Job).id === id ? [] : rowActions();

    for (const [what, rowActivatable, id, target] of [
        ['a stop, to the row', true, 1, 1],
        ['a refused row, to the stop at its position', refuses(3), 3, 4],
    ] as const) {
        // Fails if: a focused menu button that leaves with its row's actions drops focus to the
        // document.
        it(`moves focus from the focused button of ${what}`, async () => {
            const wrapper = mountJobs({ rowActions, rowActivatable });
            await settle();
            kebab(id).focus();
            expect(document.activeElement).toBe(kebab(id));
            await wrapper.setProps({ rowActions: allBut(id) } as never);
            await settle();
            await pastRetries();
            expect(kebab(id)).toBeNull();
            expect(document.activeElement).toBe(rowOf(target));
        });

        // Fails if: an open menu whose button leaves with its row's actions drops focus to the
        // document.
        it(`moves focus from the open menu of ${what}`, async () => {
            const wrapper = mountJobs({ rowActions, rowActivatable });
            await settle();
            kebab(id).focus();
            kebab(id).click();
            await settle();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
            await wrapper.setProps({ rowActions: allBut(id) } as never);
            await settle();
            await pastRetries();
            expect(kebab(id)).toBeNull();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
            expect(document.activeElement).toBe(rowOf(target));
        });
    }

    // Fails if: an item that turns its row off (focus goes back to the button) followed, after an
    // awaited request, by the row's actions going, leaves focus on the document.
    it('moves focus to the stop when the actions go after an item turned the row off', async () => {
        let wrapper: VueWrapper | null = null;
        const archive = () => [
            {
                label: 'Archive',
                handler: async () => {
                    void wrapper!.setProps({ rowActivatable: refuses(1) } as never);
                    // The awaited request, past every retry of the table's own focus move.
                    await new Promise((resolve) => setTimeout(resolve, 120));
                    await wrapper!.setProps({ rowActions: allBut(1) } as never);
                },
            },
        ];
        wrapper = mountJobs({ rowActions: archive, rowActivatable: true });
        await settle();
        kebab(1).focus();
        kebab(1).click();
        await settle();
        document.querySelector<HTMLElement>('[role="menuitem"]')!.click();
        await settle();
        expect(document.activeElement).toBe(kebab(1));
        await pastRetries();
        expect(kebab(1)).toBeNull();
        expect(rowOf(1).hasAttribute('tabindex')).toBe(false);
        expect(document.activeElement).toBe(rowOf(2));
    });

    // Fails if: a table with no stop at all takes focus somewhere when a button leaves.
    it('leaves focus alone when the table has no stop', async () => {
        const wrapper = mountJobs({ rowActions, rowActivatable: false });
        await settle();
        kebab(3).focus();
        await wrapper.setProps({ rowActions: allBut(3) } as never);
        await settle();
        await pastRetries();
        expect(kebab(3)).toBeNull();
        expect(document.activeElement).toBe(document.body);
    });

    // Fails if: the table takes focus from a field outside it, or from another row, when a
    // button it did not hold focus on leaves.
    it('leaves focus elsewhere where it is', async () => {
        const field = document.createElement('input');
        document.body.appendChild(field);
        const wrapper = mountJobs({ rowActions, rowActivatable: true });
        await settle();
        field.focus();
        await wrapper.setProps({ rowActions: allBut(1) } as never);
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(field);
        rowOf(3).focus();
        await wrapper.setProps({ rowActions: allBut(3) } as never);
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(rowOf(3));
    });
});

// The row menu is fixed to the window: a scroll that moves its row closes it, and any other
// scroll leaves it open (#191: a search field above the table resets its own scroll as the
// right-click takes its focus).
describe("DataTable's row menu on a scroll", () => {
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };
    const panels = (): NodeListOf<HTMLElement> => document.querySelectorAll('[role="menu"]');
    const rowActions = () => [{ label: 'Open', handler: () => undefined }];

    async function openOnRow(props: Record<string, unknown> = {}): Promise<HTMLInputElement> {
        const field = document.createElement('input');
        field.value = 'a search far wider than the field it is typed into';
        document.body.appendChild(field);
        mountJobs({ rowActions, ...props });
        await settle();
        field.focus();
        document.querySelector('tbody tr[data-row-key="3"] td')!.dispatchEvent(
            new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: 0,
                clientY: 0,
            }),
        );
        await settle();
        expect(panels()).toHaveLength(1);
        return field;
    }

    for (const [mode, props] of [
        ['flat', {}],
        ['activatable', { rowActivatable: true }],
    ] as const) {
        // Fails if: a scroll of a field outside the table closes the menu that just opened.
        it(`stays open when a field outside the table scrolls (${mode})`, async () => {
            const field = await openOnRow(props);
            field.dispatchEvent(new Event('scroll'));
            await settle();
            expect(panels()).toHaveLength(1);
        });

        // Fails if: the table's own scroll box, which moves the row, stops closing the menu.
        it(`closes when the table's scroll box scrolls (${mode})`, async () => {
            await openOnRow(props);
            whileMoved(() =>
                document
                    .querySelector('[data-slot="table-container"]')!
                    .dispatchEvent(new Event('scroll')),
            );
            await settle();
            expect(panels()).toHaveLength(0);
        });
    }
});
