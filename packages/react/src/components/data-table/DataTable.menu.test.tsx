import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RowMenuAction } from '../row-actions/rowAction';
import { DataTable, type DataTableProps } from './DataTable';

installDomShims();

afterEach(() => {
    cleanup();
    document.dispatchEvent(new Event('pointerdown'));
    document.body.replaceChildren();
    document.body.removeAttribute('style');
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
        await mountJobs();
        expect(tbody()).toMatchInlineSnapshot(
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><tr data-testid="data-table-row" data-row-key="1" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Mara Linden</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td></tr><tr data-testid="data-table-row" data-row-key="2" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tomás Oyelaran</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Cargo</span></td></tr><tr data-testid="data-table-row" data-row-key="3" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Hannah Voss</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td></tr><tr data-testid="data-table-row" data-row-key="4" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Pavel Idris</span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td></tr></tbody>"`,
        );
    });

    it("keeps today's tree row without rowActions", async () => {
        await mountJobs({ parentKey: (row) => row.parent, rowActivatable: true });
        expect(tbody()).toMatchInlineSnapshot(
            `"<tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0"><tr data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0" aria-level="1" aria-setsize="3" aria-posinset="1" aria-expanded="false" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><button aria-label="Expand" tabindex="-1" type="button" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button><span data-slot="data-table-tree-label" class="min-w-0 font-semibold"><span>Mara Linden</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Tourer</span></td></tr><tr data-testid="data-table-row" data-body-row="" data-row-key="3" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="2" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Hannah Voss</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Fixie</span></td></tr><tr data-testid="data-table-row" data-body-row="" data-row-key="4" tabindex="-1" aria-level="1" aria-setsize="3" aria-posinset="3" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid"><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span data-slot="data-table-tree-cell" class="flex min-w-0 items-center gap-1"><span data-slot="data-table-tree-leaf" aria-hidden="true" class="size-5 shrink-0"></span><span data-slot="data-table-tree-label" class="min-w-0"><span>Pavel Idris</span></span></span></td><td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Gravel</span></td></tr></tbody>"`,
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
            // The modal menu made the page inert: the press reaches the root element, and the row
            // is found by its box.
            boxAt(rowOf(1), 0);
            boxAt(rowOf(3), 80);
            fireEvent.pointerDown(document.documentElement, {
                button: 2,
                pointerType: 'mouse',
                clientX: 150,
                clientY: 90,
            });
            const event = contextOn(document.documentElement, 150, 90);
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panels()).toHaveLength(1);
            expect(document.querySelector('[data-testid="open-3"]')).not.toBeNull();
            expect(rowOf(3).getAttribute('data-menu-open')).toBe('');
            expect(rowOf(1).hasAttribute('data-menu-open')).toBe(false);
        });
    }

    /** A second right-click on an inert page, at a point a row's box holds. */
    const secondRightClick = async (y: number): Promise<void> => {
        fireEvent.pointerDown(document.documentElement, {
            button: 2,
            pointerType: 'mouse',
            clientX: 150,
            clientY: y,
        });
        contextOn(document.documentElement, 150, y);
        await settle();
    };

    // Fails if: the move leaves the held press marked, so Escape drops focus to the body.
    it('returns focus to the row after its menu was moved on it', async () => {
        await mountJobs({ rowActions, rowActivatable: true });
        boxAt(rowOf(1), 0);
        act(() => rowOf(1).focus());
        contextOn(rowOf(1).querySelector('td')!, 40, 10);
        await settle();
        await secondRightClick(20);
        expect(panels()).toHaveLength(1);
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(rowOf(1));
    });

    // Fails if: after a switch, a row that leaves while its menu is open drops focus to the body.
    it('returns focus to what held it before the first open when the switched row leaves', async () => {
        const view = await mountJobs({ rowActions, rowActivatable: true });
        boxAt(rowOf(1), 0);
        boxAt(rowOf(3), 80);
        act(() => rowOf(1).focus());
        contextOn(rowOf(1).querySelector('td')!, 40, 10);
        await settle();
        await secondRightClick(90);
        expect(rowOf(3).getAttribute('data-menu-open')).toBe('');
        view.rerender(
            <DataTable<Job>
                columns={columns}
                rows={jobs.filter((job) => job.id !== 3)}
                rowKey={(row) => row.id}
                visibleKeys={['customer', 'bike']}
                sort={null}
                columnMenu={false}
                cells={cells}
                rowActions={rowActions}
                rowActivatable
            />,
        );
        await settle();
        await settle();
        if (panels().length > 0) {
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await settle();
        }
        expect(document.activeElement).toBe(rowOf(1));
    });

    // Fails if: `rowActions` is called more often than at the base, two calls per row per render.
    it('asks rowActions once per row per render, for 50 rows', async () => {
        let calls = 0;
        const many: Job[] = Array.from({ length: 50 }, (_, index) => ({
            id: index + 1,
            parent: null,
            customer: `Customer ${index + 1}`,
            bike: 'Tourer',
        }));
        const counted = (row: Job) => {
            calls += 1;
            return [{ label: 'Open', handler, testid: `open-${row.id}` }];
        };
        const table = (keys: string[]) => (
            <DataTable<Job>
                columns={columns}
                rows={many}
                rowKey={(row) => row.id}
                visibleKeys={keys}
                sort={null}
                columnMenu={false}
                cells={cells}
                rowActions={counted}
                rowActivatable
            />
        );
        const view = render(table(['customer', 'bike']));
        await settle();
        calls = 0;
        view.rerender(table(['customer']));
        await settle();
        expect(calls).toBe(50);
    });

    // Fails if: rows are matched by their key as a string, so the keys 1 and '1' are one row.
    it('keeps the rows with the keys 1 and "1" apart', async () => {
        type Part = { key: number | string; name: string };
        const parts: Part[] = [
            { key: 1, name: 'Chain' },
            { key: '1', name: 'Cassette' },
        ];
        render(
            <DataTable<Part>
                columns={[{ key: 'name', label: 'Part' }]}
                rows={parts}
                rowKey={(row) => row.key}
                visibleKeys={['name']}
                sort={null}
                columnMenu={false}
                cells={{ name: ({ row }) => <span>{row.name}</span> }}
                rowActions={(row) => [
                    { label: `Order ${row.name}`, handler, testid: `order-${row.name}` },
                ]}
            />,
        );
        await settle();
        const [chain, cassette] = [
            ...document.querySelectorAll<HTMLElement>('tbody tr[data-testid="data-table-row"]'),
        ];
        boxAt(chain!, 0);
        boxAt(cassette!, 80);
        contextOn(chain!.querySelector('td')!, 40, 10);
        await settle();
        await secondRightClick(90);
        expect(document.querySelector('[data-testid="order-Cassette"]')).not.toBeNull();
        expect(document.querySelector('[data-testid="order-Chain"]')).toBeNull();
    });

    // State the caller's `rowActions` closes over, changed in the caller's own component: the
    // table must draw what the function says now. Pins of the Vue cases, where a cache froze it.
    describe('with state read inside rowActions', () => {
        const kebab = (id: number): HTMLElement | null =>
            document.querySelector<HTMLElement>(`[data-testid="data-table-row-menu-${id}"]`);
        const openKebab = async (id: number): Promise<void> => {
            fireEvent.pointerDown(kebab(id)!, { button: 0, pointerType: 'mouse' });
            await settle();
        };

        /** A caller holding one piece of state its `rowActions` reads. */
        function host<S>(initial: S, actions: (state: S) => (row: Job) => RowMenuAction[]) {
            let set: (next: S) => void = () => undefined;
            function Host() {
                const [state, setState] = useState(initial);
                set = setState;
                return (
                    <DataTable<Job>
                        columns={columns}
                        rows={jobs}
                        rowKey={(row) => row.id}
                        visibleKeys={['customer', 'bike']}
                        sort={null}
                        columnMenu={false}
                        cells={cells}
                        rowActions={actions(state)}
                        rowActivatable
                    />
                );
            }
            render(<Host />);
            return async (next: S): Promise<void> => {
                act(() => set(next));
                await settle();
            };
        }

        it('disables an item while its menu is open when the state says so', async () => {
            const setLocked = host(false, (locked) => (row) => [
                { label: 'Delete', handler, testid: `delete-${row.id}`, disabled: locked },
            ]);
            await settle();
            await openKebab(1);
            const item = (): Element => document.querySelector('[data-testid="delete-1"]')!;
            expect(item().getAttribute('aria-disabled')).not.toBe('true');
            await setLocked(true);
            expect(item().getAttribute('aria-disabled')).toBe('true');
        });

        it('takes the kebab off a row whose actions become empty', async () => {
            const setBare = host(
                false,
                (bare) => (row) => (bare && row.id === 3 ? [] : [{ label: 'Open', handler }]),
            );
            await settle();
            expect(kebab(3)).not.toBeNull();
            expect(rowOf(3).getAttribute('aria-haspopup')).toBe('menu');
            await setBare(true);
            expect(kebab(3)).toBeNull();
            expect(rowOf(3).hasAttribute('aria-haspopup')).toBe(false);
            expect(kebab(1)).not.toBeNull();
        });

        it('follows a label built from state while the menu is open', async () => {
            const setCount = host(0, (count) => (row) => [
                { label: `Edit ${count}`, handler, testid: `edit-${row.id}` },
            ]);
            await settle();
            await openKebab(1);
            const text = (): string =>
                document.querySelector('[data-testid="edit-1"]')!.textContent!.trim();
            const seen = [text()];
            for (const next of [1, 2, 3]) {
                await setCount(next);
                seen.push(text());
            }
            expect(seen).toEqual(['Edit 0', 'Edit 1', 'Edit 2', 'Edit 3']);
        });
    });

    // The caller owns the sort and the page: either one hands the table other rows in another
    // order, and a right-click opens the menu of the row under the pointer.
    describe('after a sort or a page change', () => {
        const table = (rows: Job[], sort: DataTableProps<Job>['sort'] = null) => (
            <DataTable<Job>
                columns={columns}
                rows={rows}
                rowKey={(row) => row.id}
                visibleKeys={['customer', 'bike']}
                sort={sort}
                columnMenu={false}
                cells={cells}
                rowActions={rowActions}
                rowActivatable
            />
        );

        // Fails if: a row's right-click opens the menu of the row that was drawn there before.
        it('opens the menu of the row under the pointer after a sort change', async () => {
            const view = render(table(jobs));
            await settle();
            view.rerender(table([...jobs].reverse(), { column: 'customer', direction: 'desc' }));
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
            const view = render(table(jobs));
            await settle();
            view.rerender(
                table([
                    { id: 5, parent: null, customer: 'Ines Okafor', bike: 'Tandem' },
                    { id: 6, parent: null, customer: 'Leon Brandt', bike: 'Roadster' },
                ]),
            );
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
        await mountJobs({ rowActions, flush: true, rowActivatable: true });
        const cell = (): HTMLElement => rowOf(1).querySelector<HTMLElement>('[data-actions-cell]')!;
        const resting = cell().className;
        expect(resting).not.toContain('menu-open');
        contextOn(rowOf(1).querySelector('td')!);
        await settle();
        expect(cell().className).toContain(
            '[tr[data-menu-open]>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]',
        );
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(cell().className).toBe(resting);
    });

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

// A row `rowActivatable` refuses keeps its menu: the kebab and a right-click open it, and focus
// goes back to the kebab, because the row itself is not a stop.
describe("DataTable's row menu on a row that does not open", () => {
    const props: Partial<DataTableProps<Job>> = {
        rowActions: () => [{ label: 'Open', handler: () => undefined }],
        rowActivatable: (row) => row.id !== 3,
    };
    const kebab = (): HTMLElement =>
        document.querySelector<HTMLElement>('[data-testid="data-table-row-menu-3"]')!;
    const escape = async (): Promise<void> => {
        act(() => {
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        });
        await settle();
    };

    // Fails if: the kebab of a refused row does not open its menu, or Escape leaves focus elsewhere.
    it('opens from the kebab and gives focus back to it', async () => {
        await mountJobs(props);
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        await escape();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // Fails if: a right-click menu on a refused row returns focus to the row, which takes none.
    it('opens from a right-click and gives focus back to the kebab', async () => {
        await mountJobs(props);
        fireEvent.contextMenu(document.querySelector('tbody tr[data-row-key="3"] td')!, {
            clientX: 0,
            clientY: 0,
        });
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        await escape();
        expect(document.activeElement).toBe(kebab());
    });
});

// A row that stops opening while something of it holds focus. The menu case is the owner's
// ruling: a menu closing under the user is worse than a focus move that comes late.
describe('DataTable when a row stops opening under its menu', () => {
    // Past the table's last retry of a focus move (a zero-delay timer, then 50ms).
    const pastRetries = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));
    const rowActions = (): RowMenuAction[] => [{ label: 'Open', handler: () => undefined }];
    const opensAll = (): boolean => true;
    const opensNotOne = (row: Job): boolean => row.id !== 1;
    const kebab = (): HTMLElement =>
        document.querySelector<HTMLElement>('[data-testid="data-table-row-menu-1"]')!;
    const row = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`tbody tr[data-row-key="${id}"]`)!;
    const table = (rowActivatable: (row: Job) => boolean) => (
        <DataTable<Job>
            columns={columns}
            rows={jobs}
            rowKey={(job) => job.id}
            visibleKeys={['customer', 'bike']}
            sort={null}
            columnMenu={false}
            cells={cells}
            rowActions={rowActions}
            rowActivatable={rowActivatable}
        />
    );

    // Fails if: the menu closes when its row stops opening, or Escape then leaves focus anywhere
    // but the row's kebab (the roving stop, say).
    it('keeps the menu open and gives focus back to the kebab on Escape', async () => {
        const view = await mountJobs({ rowActions, rowActivatable: opensAll });
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        view.rerender(table(opensNotOne));
        await settle();
        // Escape comes before the table's retries have run: where focus lands must not depend
        // on how long the menu stayed open.
        expect(row(1).hasAttribute('tabindex')).toBe(false);
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        act(() => {
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        });
        await settle();
        await pastRetries();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // Fails if: focus stays on a control inside a row that is no longer a stop, instead of moving
    // to the stop now at the row's position, as for a row that left.
    it('moves focus from a control in the row to the stop at its position', async () => {
        const view = await mountJobs({ rowActions, rowActivatable: opensAll });
        act(() => kebab().focus());
        expect(document.activeElement).toBe(kebab());
        view.rerender(table(opensNotOne));
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(row(2));
        expect(row(2).getAttribute('tabindex')).toBe('0');
    });

    // Fails if: a menu item that turns its own row off sends focus to the roving stop once the
    // menu closes, instead of back to the row's kebab. Focus was in the menu, not in the row,
    // when the change was seen, so nothing moves.
    it('gives focus back to the kebab when a menu item turns its row off', async () => {
        function Host() {
            const [opens, setOpens] = useState<(row: Job) => boolean>(() => opensAll);
            return (
                <DataTable<Job>
                    columns={columns}
                    rows={jobs}
                    rowKey={(job) => job.id}
                    visibleKeys={['customer', 'bike']}
                    sort={null}
                    columnMenu={false}
                    cells={cells}
                    rowActions={() => [
                        { label: 'Archive', handler: () => setOpens(() => opensNotOne) },
                    ]}
                    rowActivatable={opens}
                />
            );
        }
        render(<Host />);
        await settle();
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        fireEvent.click(document.querySelector('[role="menuitem"]')!);
        await settle();
        await pastRetries();
        await pastRetries();
        expect(row(1).hasAttribute('tabindex')).toBe(false);
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // Fails if: Escape after the menu stayed open well past every retry of the table leaves
    // focus anywhere but the row's kebab.
    it('gives focus back to the kebab on Escape after the menu stayed open long', async () => {
        const view = await mountJobs({ rowActions, rowActivatable: opensAll });
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        view.rerender(table(opensNotOne));
        await settle();
        await pastRetries();
        await pastRetries();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        act(() => {
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        });
        await settle();
        await pastRetries();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(kebab());
    });

    // The row's actions for row 1 are gone with the change, so its kebab leaves the document.
    const noneForOne = (job: Job): RowMenuAction[] => (job.id === 1 ? [] : rowActions());

    // Fails if: a menu item that turns its row off AND takes away the row's kebab leaves focus on
    // the document; the menu has no button to give it back to, so it goes to the stop.
    it('moves focus to the stop when a menu item turns its row off and its kebab goes', async () => {
        function Host() {
            const [off, setOff] = useState(false);
            return (
                <DataTable<Job>
                    columns={columns}
                    rows={jobs}
                    rowKey={(job) => job.id}
                    visibleKeys={['customer', 'bike']}
                    sort={null}
                    columnMenu={false}
                    cells={cells}
                    rowActions={
                        off ? noneForOne : () => [{ label: 'Archive', handler: () => setOff(true) }]
                    }
                    rowActivatable={off ? opensNotOne : opensAll}
                />
            );
        }
        render(<Host />);
        await settle();
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        fireEvent.click(document.querySelector('[role="menuitem"]')!);
        await settle();
        await pastRetries();
        expect(kebab()).toBeNull();
        expect(document.activeElement).toBe(row(2));
    });

    // Fails if: an outside change that turns the row off and takes away its kebab, under the
    // open menu, leaves focus on the document.
    it('moves focus to the stop when an outside change takes the kebab away', async () => {
        const view = await mountJobs({ rowActions, rowActivatable: opensAll });
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        view.rerender(
            <DataTable<Job>
                columns={columns}
                rows={jobs}
                rowKey={(job) => job.id}
                visibleKeys={['customer', 'bike']}
                sort={null}
                columnMenu={false}
                cells={cells}
                rowActions={noneForOne}
                rowActivatable={opensNotOne}
            />,
        );
        await settle();
        await pastRetries();
        expect(kebab()).toBeNull();
        expect(document.activeElement).toBe(row(2));
    });

    // Fails if: a row that stopped opening under its open menu, and is then taken out by that
    // menu's item, drops focus to the document instead of handing it to the stop at its place.
    it('moves focus to the stop when its menu then removes the row', async () => {
        let turnOff: () => void = () => undefined;
        function Host() {
            const [rows, setRows] = useState(jobs);
            const [off, setOff] = useState(false);
            turnOff = () => setOff(true);
            return (
                <DataTable<Job>
                    columns={columns}
                    rows={rows}
                    rowKey={(job) => job.id}
                    visibleKeys={['customer', 'bike']}
                    sort={null}
                    columnMenu={false}
                    cells={cells}
                    rowActions={(job) => [
                        {
                            label: 'Remove',
                            handler: () => setRows((all) => all.filter((one) => one.id !== job.id)),
                        },
                    ]}
                    rowActivatable={off ? opensNotOne : opensAll}
                />
            );
        }
        render(<Host />);
        await settle();
        act(() => kebab().focus());
        fireEvent.pointerDown(kebab(), { button: 0, pointerType: 'mouse' });
        await settle();
        act(() => turnOff());
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        fireEvent.click(document.querySelector('[role="menuitem"]')!);
        await settle();
        await pastRetries();
        expect(row(1)).toBeNull();
        expect(document.activeElement).toBe(row(2));
    });

    // A menu opened from the row itself: the keyboard's Shift+F10 on the focused row, or a
    // right-click on one of its cells.
    const shiftF10 = (): void => {
        fireEvent.keyDown(row(1), { key: 'F10', shiftKey: true });
    };
    const rightClick = (): void => {
        fireEvent.contextMenu(row(1).querySelector('td')!, { clientX: 5, clientY: 5 });
    };
    const escape = (): void => {
        act(() => {
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        });
    };

    for (const [how, open] of [
        ['Shift+F10', shiftF10],
        ['a right-click', rightClick],
    ] as const) {
        // Fails if: a menu opened from a row that then stops opening gives focus back to the row,
        // which takes none, so focus ends on the document instead of on the row's kebab.
        it(`gives focus back to the kebab when the row stops opening under a menu opened by ${how}`, async () => {
            const view = await mountJobs({ rowActions, rowActivatable: opensAll });
            act(() => row(1).focus());
            open();
            await settle();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
            view.rerender(table(opensNotOne));
            await settle();
            await pastRetries();
            expect(row(1).hasAttribute('tabindex')).toBe(false);
            escape();
            await settle();
            await pastRetries();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
            expect(document.activeElement).toBe(kebab());
        });

        // Fails if: with no change, a menu opened from a row no longer gives focus back to the row.
        it(`gives focus back to the row from a menu opened by ${how}`, async () => {
            await mountJobs({ rowActions, rowActivatable: opensAll });
            act(() => row(1).focus());
            open();
            await settle();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
            escape();
            await settle();
            await pastRetries();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
            expect(document.activeElement).toBe(row(1));
        });
    }

    // Fails if: a row that leaves while a menu opened from it is open does not hand focus to the
    // stop now at its position.
    it('moves focus to the stop when a row leaves under a menu opened from it', async () => {
        const view = await mountJobs({ rowActions, rowActivatable: opensAll });
        act(() => row(1).focus());
        shiftF10();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        view.rerender(
            <DataTable<Job>
                columns={columns}
                rows={jobs.filter((job) => job.id !== 1)}
                rowKey={(job) => job.id}
                visibleKeys={['customer', 'bike']}
                sort={null}
                columnMenu={false}
                cells={cells}
                rowActions={rowActions}
                rowActivatable={opensAll}
            />,
        );
        await settle();
        await pastRetries();
        expect(row(1)).toBeNull();
        expect(document.activeElement).toBe(row(2));
    });
});

// A row `rowActivatable` refuses is not a stop, but focus can still sit in it (its kebab, a link,
// a control in a cell) or in the menu it opened. When it leaves the drawn rows, focus goes to the
// stop now at its position: the one that took the place of the next stop after it, else the last.
describe('DataTable when a refused row leaves', () => {
    // Well past the table's last retry of a focus move (a zero-delay timer, then 50ms).
    const pastRetries = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
    const without = (id: number): Job[] => jobs.filter((job) => job.id !== id);
    const kebab = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`[data-testid="data-table-row-menu-${id}"]`)!;
    const rowOf = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`tbody tr[data-row-key="${id}"]`)!;
    const refuses =
        (id: number) =>
        (row: Job): boolean =>
            row.id !== id;

    // A table whose row menu holds one item that takes its own row out of the data.
    function Removing({
        rowActivatable,
    }: {
        rowActivatable: DataTableProps<Job>['rowActivatable'];
    }) {
        const [rows, setRows] = useState(jobs);
        return (
            <DataTable<Job>
                columns={columns}
                rows={rows}
                rowKey={(job) => job.id}
                visibleKeys={['customer', 'bike']}
                sort={null}
                columnMenu={false}
                cells={cells}
                rowActions={(job) => [
                    {
                        label: 'Remove',
                        handler: () => setRows((all) => all.filter((one) => one.id !== job.id)),
                    },
                ]}
                rowActivatable={rowActivatable}
            />
        );
    }

    async function removeFromItsMenu(
        rowActivatable: DataTableProps<Job>['rowActivatable'],
        id: number,
    ): Promise<void> {
        render(<Removing rowActivatable={rowActivatable} />);
        await settle();
        act(() => kebab(id).focus());
        fireEvent.pointerDown(kebab(id), { button: 0, pointerType: 'mouse' });
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        fireEvent.click(document.querySelector('[role="menuitem"]')!);
        await settle();
        await pastRetries();
    }

    // Fails if: focus falls to the document when a refused row's own menu takes it out, or lands
    // on any stop but the one now where the next stop after it was.
    it('moves focus to the stop at its position when its own menu removes it', async () => {
        await removeFromItsMenu(refuses(3), 3);
        expect(rowOf(3)).toBeNull();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(document.activeElement).toBe(rowOf(4));
    });

    // Fails if: focus on a refused row's kebab falls to the document when the row is taken out
    // of the data from outside.
    it('moves focus to the stop at its position when it is removed from outside', async () => {
        const rowActions = (): RowMenuAction[] => [{ label: 'Open', handler: () => undefined }];
        const table = (rows: Job[]) => (
            <DataTable<Job>
                columns={columns}
                rows={rows}
                rowKey={(job) => job.id}
                visibleKeys={['customer', 'bike']}
                sort={null}
                columnMenu={false}
                cells={cells}
                rowActions={rowActions}
                rowActivatable={refuses(3)}
            />
        );
        const view = render(table(jobs));
        await settle();
        act(() => kebab(3).focus());
        expect(document.activeElement).toBe(kebab(3));
        view.rerender(table(without(3)));
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(rowOf(4));
    });

    // Fails if: a refused last row hands focus to nothing, rather than the last stop.
    it('moves focus to the last stop when no stop came after it', async () => {
        await removeFromItsMenu(refuses(4), 4);
        expect(document.activeElement).toBe(rowOf(3));
    });

    // Fails if: a table with no stop at all takes focus somewhere when a row leaves; there is no
    // stop to give it to, so it is left where the browser puts it.
    it('leaves focus alone when the table has no stop', async () => {
        await removeFromItsMenu(() => false, 3);
        expect(document.activeElement).toBe(document.body);
    });

    // Fails if: an activatable row's own removal stops handing focus on as it did.
    it('still moves focus on from an activatable row its menu removes', async () => {
        await removeFromItsMenu(true, 3);
        expect(document.activeElement).toBe(rowOf(4));
    });
});

// A change that takes only a row's menu button away: the row stays drawn and stays what it was
// (a stop, or a row `rowActivatable` refuses), and `rowActions` gives it nothing now. Focus that
// was on the button, or in its menu, goes to the row if it is a stop, else to the stop at its
// position; a table with no stop, and focus that was elsewhere, are left alone.
describe('DataTable when a row loses its menu button', () => {
    // Well past the table's last retry of a focus move (a zero-delay timer, then 50ms).
    const pastRetries = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
    const kebab = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`[data-testid="data-table-row-menu-${id}"]`)!;
    const rowOf = (id: number): HTMLElement =>
        document.querySelector<HTMLElement>(`tbody tr[data-row-key="${id}"]`)!;
    const refuses =
        (id: number) =>
        (row: Job): boolean =>
            row.id !== id;
    const rowActions = (): RowMenuAction[] => [{ label: 'Open', handler: () => undefined }];
    /** `rowActions` that give row `id` nothing. */
    const allBut =
        (id: number) =>
        (row: Job): RowMenuAction[] =>
            row.id === id ? [] : rowActions();
    const table = (
        actions: DataTableProps<Job>['rowActions'],
        rowActivatable: DataTableProps<Job>['rowActivatable'],
    ) => (
        <DataTable<Job>
            columns={columns}
            rows={jobs}
            rowKey={(job) => job.id}
            visibleKeys={['customer', 'bike']}
            sort={null}
            columnMenu={false}
            cells={cells}
            rowActions={actions}
            rowActivatable={rowActivatable}
        />
    );

    for (const [what, rowActivatable, id, target] of [
        ['a stop, to the row', true, 1, 1],
        ['a refused row, to the stop at its position', refuses(3), 3, 4],
    ] as const) {
        // Fails if: a focused menu button that leaves with its row's actions drops focus to the
        // document.
        it(`moves focus from the focused button of ${what}`, async () => {
            const view = render(table(rowActions, rowActivatable));
            await settle();
            act(() => kebab(id).focus());
            expect(document.activeElement).toBe(kebab(id));
            view.rerender(table(allBut(id), rowActivatable));
            await settle();
            await pastRetries();
            expect(kebab(id)).toBeNull();
            expect(document.activeElement).toBe(rowOf(target));
        });

        // Fails if: an open menu whose button leaves with its row's actions drops focus to the
        // document.
        it(`moves focus from the open menu of ${what}`, async () => {
            const view = render(table(rowActions, rowActivatable));
            await settle();
            act(() => kebab(id).focus());
            fireEvent.pointerDown(kebab(id), { button: 0, pointerType: 'mouse' });
            await settle();
            expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
            view.rerender(table(allBut(id), rowActivatable));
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
        function Host() {
            const [off, setOff] = useState(false);
            const [gone, setGone] = useState(false);
            const archive = (): RowMenuAction[] => [
                {
                    label: 'Archive',
                    handler: async () => {
                        setOff(true);
                        // The awaited request, past every retry of the table's own focus move.
                        await new Promise((resolve) => setTimeout(resolve, 120));
                        setGone(true);
                    },
                },
            ];
            return table(gone ? allBut(1) : archive, off ? refuses(1) : true);
        }
        render(<Host />);
        await settle();
        act(() => kebab(1).focus());
        fireEvent.pointerDown(kebab(1), { button: 0, pointerType: 'mouse' });
        await settle();
        fireEvent.click(document.querySelector('[role="menuitem"]')!);
        await settle();
        expect(document.activeElement).toBe(kebab(1));
        await pastRetries();
        expect(kebab(1)).toBeNull();
        expect(rowOf(1).hasAttribute('tabindex')).toBe(false);
        expect(document.activeElement).toBe(rowOf(2));
    });

    // Fails if: a table with no stop at all takes focus somewhere when a button leaves.
    it('leaves focus alone when the table has no stop', async () => {
        const view = render(table(rowActions, false));
        await settle();
        act(() => kebab(3).focus());
        view.rerender(table(allBut(3), false));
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
        const view = render(table(rowActions, true));
        await settle();
        act(() => field.focus());
        view.rerender(table(allBut(1), true));
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(field);
        act(() => rowOf(3).focus());
        view.rerender(table(allBut(3), true));
        await settle();
        await pastRetries();
        expect(document.activeElement).toBe(rowOf(3));
    });
});

// The row menu is fixed to the window: a scroll that moves its row closes it, and any other
// scroll leaves it open (#191: a search field above the table resets its own scroll as the
// right-click takes its focus).
describe("DataTable's row menu on a scroll", () => {
    const panels = (): NodeListOf<HTMLElement> => document.querySelectorAll('[role="menu"]');
    const rowActions = () => [{ label: 'Open', handler: () => undefined }];
    const scrollOn = (target: EventTarget) =>
        act(() => {
            target.dispatchEvent(new Event('scroll'));
        });

    async function openOnRow(props: Partial<DataTableProps<Job>> = {}): Promise<HTMLInputElement> {
        const field = document.createElement('input');
        field.value = 'a search far wider than the field it is typed into';
        document.body.appendChild(field);
        await mountJobs({ rowActions, ...props });
        act(() => field.focus());
        fireEvent.contextMenu(document.querySelector('tbody tr[data-row-key="3"] td')!, {
            clientX: 0,
            clientY: 0,
        });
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
            scrollOn(field);
            await settle();
            expect(panels()).toHaveLength(1);
        });

        // Fails if: the table's own scroll box, which moves the row, stops closing the menu.
        it(`closes when the table's scroll box scrolls (${mode})`, async () => {
            await openOnRow(props);
            whileMoved(() => scrollOn(document.querySelector('[data-slot="table-container"]')!));
            await settle();
            expect(panels()).toHaveLength(0);
        });
    }
});
