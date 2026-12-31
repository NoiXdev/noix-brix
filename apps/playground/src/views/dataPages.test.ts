import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { DataTable } from '@noix-dev/brix-vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { expand } from '../lib/dataDrive';
import DataTableView from './DataTableView.vue';
import FilterMenuView from './FilterMenuView.vue';

/**
 * The data pages declare the open states the contrast walk is to drive, and a declaration is
 * worth only as much as the state's own refusals. jsdom paints nothing and measures nothing, so
 * what is pinned here is what it can know: that each page declares each surface by name, that the
 * ones with a DOM presence open and close for real, and that the one that needs layout refuses
 * where there is none rather than reporting a pin it never saw.
 */
enableAutoUnmount((hook) => afterEach(hook));

async function declared(view: typeof DataTableView | typeof FilterMenuView): Promise<OpenState[]> {
    const page = mount(view, { attachTo: document.body });
    await flushPromises();

    return page.findComponent(FamilyPage).props('openStates') ?? [];
}

const named = (states: OpenState[], name: string): OpenState => {
    const found = states.find((state) => state.name === name);
    if (found === undefined) throw new Error(`no declared state "${name}"`);

    return found;
};

const present = (id: string): boolean => document.querySelector(`[data-testid="${id}"]`) !== null;

describe('the data table page', () => {
    it('declares the menus, the pinned cell and the scrolled long tables', async () => {
        const states = await declared(DataTableView);

        expect(states.map((state) => state.name)).toEqual([
            'the column menu open',
            'the sort menu open, an entry active',
            'the table scrolled sideways, the actions cell pinned',
            'the long tables scrolled, the heads stuck and Back to top drawn',
            'the reserved table scrolled past its rows, placeholder rows drawn',
        ]);
    });

    it('opens the column menu to its show-all button and closes it again', async () => {
        const state = named(await declared(DataTableView), 'the column menu open');

        await state.open();
        expect(present('column-menu-show-all')).toBe(true);
        await state.close();
        expect(present('column-menu-panel')).toBe(false);
    });

    it('opens the sort menu with an entry active', async () => {
        const state = named(await declared(DataTableView), 'the sort menu open, an entry active');

        await state.open();
        expect(
            document.querySelector('[data-testid="sortable-head-menu"] [data-active]'),
        ).not.toBeNull();
        await state.close();
        expect(present('sortable-head-menu')).toBe(false);
    });

    it('refuses to call a table that cannot scroll pinned', async () => {
        const state = named(
            await declared(DataTableView),
            'the table scrolled sideways, the actions cell pinned',
        );

        // jsdom has no layout: the scroller has no overflow, so there is nothing pinned.
        await expect(state.open()).rejects.toThrow(/does not scroll sideways/);
        expect(state.addsNoElement).toBe(true);
    });

    it('refuses to call a box that cannot scroll stuck or reserved', async () => {
        const states = await declared(DataTableView);

        // jsdom has no layout: no box overflows, so nothing sticks and no placeholder is in view.
        for (const name of [
            'the long tables scrolled, the heads stuck and Back to top drawn',
            'the reserved table scrolled past its rows, placeholder rows drawn',
        ]) {
            const state = named(states, name);
            await expect(state.open()).rejects.toThrow(/does not scroll/);
            expect(state.addsNoElement).toBeUndefined();
        }
    });
});

describe('the table built by hand', () => {
    const built = (id: string): HTMLElement | null =>
        document.querySelector(`[data-testid="datatable-built"] [data-testid="${id}"]`);

    it('draws two grouping levels and a bay with no job, which still says so', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();

        const bays = [...document.querySelectorAll('[data-testid="built-bay"]')];
        expect(bays.map((bay) => bay.getAttribute('data-group-key'))).toEqual([
            'bay-1',
            'bay-2',
            'bay-3',
        ]);
        expect(document.querySelectorAll('[data-testid="built-stage"]').length).toBeGreaterThan(2);
        expect(built('built-bay-empty')?.textContent).toContain('No job is on this bay');
    });

    it('loads with exactly one stage folded, its rows absent, and names the carets from the contract', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();

        const folded = [
            ...document.querySelectorAll<HTMLElement>(
                '[data-testid="datatable-built"] button[aria-expanded="false"]',
            ),
        ];
        expect(folded).toHaveLength(1);
        const header = folded[0]!.closest('tr');
        expect(header?.getAttribute('data-group-key')).toBe('bay-1/collected');
        expect(folded[0]!.getAttribute('aria-label')).toBe(DEFAULT_UI_LABELS.tableExpandGroup);
        const rowKeys = [...document.querySelectorAll('[data-testid="built-row"]')].map((row) =>
            row.getAttribute('data-row-key'),
        );
        expect(rowKeys).not.toContain('W-1045');
        expect(rowKeys).not.toContain('W-1051');
        expect(rowKeys).toContain('W-1042');
        const open = document.querySelector(
            '[data-testid="datatable-built"] [data-group-key="bay-1"] button',
        );
        expect(open?.getAttribute('aria-label')).toBe(DEFAULT_UI_LABELS.tableCollapseGroup);
    });

    it('folds a bay from its header and opens a row only from a plain cell', async () => {
        const page = mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const rows = (): number => document.querySelectorAll('[data-testid="built-row"]').length;

        const before = rows();
        const caret = document.querySelector<HTMLElement>(
            '[data-group-key="bay-1"] button[aria-expanded]',
        );
        caret?.click();
        await flushPromises();
        expect(rows()).toBeLessThan(before);

        const row = document.querySelector<HTMLElement>('[data-testid="built-row"]');
        row?.querySelector<HTMLElement>('button')?.click();
        await flushPromises();
        expect(page.text()).toContain('button W-');
        row?.querySelector<HTMLElement>('td')?.click();
        await flushPromises();
        expect(page.text()).toContain('row W-');
    });

    it('sorts through SortableHead and nextSort', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const heads = document.querySelectorAll<HTMLElement>(
            '[data-testid="datatable-built"] th[aria-sort]',
        );
        expect(heads[0]?.getAttribute('aria-sort')).toBe('ascending');
        heads[0]?.querySelector('button')?.click();
        await flushPromises();
        expect(
            document
                .querySelector('[data-testid="datatable-built"] th[aria-sort]')
                ?.getAttribute('aria-sort'),
        ).toBe('descending');
    });

    // Fails if: the page's Hours column stops saying `sortFirst`, or the table stops reading it.
    it('sorts the hours from the highest down on the first press', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const head = () =>
            [...document.querySelectorAll('[data-testid="datatable-main"] th[aria-sort]')].find(
                (th) => th.textContent?.trim().startsWith('Hours'),
            )!;
        head().querySelector('button')!.click();
        await flushPromises();
        expect(head().getAttribute('aria-sort')).toBe('descending');
    });
});

describe('the filter menu page', () => {
    it('declares the full menu and the empty search', async () => {
        const states = await declared(FilterMenuView);

        expect(states.map((state) => state.name)).toEqual([
            'the filter menu open, tail revealed, a group expanded',
            'the filter menu open, a search with no match',
        ]);
    });

    it('reveals the tail and expands a group', async () => {
        const state = named(
            await declared(FilterMenuView),
            'the filter menu open, tail revealed, a group expanded',
        );

        await state.open();
        // Keyed on what the component says a row is, as the drive is: `expand` throws naming
        // its own selector when no row of that kind arrives, so this case is what exercises
        // those two selectors against the real page.
        const rows = (selector: string): number =>
            document.querySelectorAll(`[data-testid^="filter-check-row-"]${selector}`).length;
        expect(rows('[data-row~="tail"]')).toBeGreaterThan(0);
        expect(rows('[data-row~="child"]')).toBeGreaterThan(0);
        expect(
            document
                .querySelector('[data-testid="filter-check-reveal"]')
                ?.getAttribute('aria-expanded'),
        ).toBe('true');
        expect(
            document
                .querySelector('[data-testid^="filter-check-group-toggle-"]')
                ?.getAttribute('aria-expanded'),
        ).toBe('true');
        await state.close();
        expect(present('filter-check-panel')).toBe(false);
    });

    it('drives a query that matches nothing to the empty sentence', async () => {
        const state = named(
            await declared(FilterMenuView),
            'the filter menu open, a search with no match',
        );

        await state.open();
        expect(present('filter-check-empty')).toBe(true);
        await state.close();
    });
});

describe('expand', () => {
    const toggle = (): HTMLButtonElement => {
        const button = document.createElement('button');
        button.setAttribute('aria-expanded', 'true');
        document.body.append(button);

        return button;
    };

    afterEach(() => {
        document.body.replaceChildren();
    });

    it('refuses an element that says it is expanded when its rows are absent', async () => {
        await expect(expand(toggle(), 'the group toggle', '[data-row]')).rejects.toThrow(
            /the group toggle says it is expanded but no row of \[data-row\]/,
        );
    });

    it('lets an already expanded element through when its rows are there', async () => {
        const row = document.createElement('li');
        row.setAttribute('data-row', '');
        document.body.append(row);

        await expect(expand(toggle(), 'the group toggle', '[data-row]')).resolves.toBeUndefined();
    });
});

describe('the data table page, stage 3 sections', () => {
    // Fails if: the own-columns table's menu cannot put its columns in order any more.
    it('puts the own columns in order from the column menu, and the button puts them back', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const table = [
            ...document.querySelectorAll<HTMLElement>('[data-testid="data-table"]'),
        ].find((each) => each.querySelector('thead')?.textContent?.includes('Work notes'))!;
        const heads = () =>
            [...table.querySelectorAll('thead th')].map((th) => th.textContent!.trim());
        expect(heads()).toEqual(['Tag', 'Due', 'Customer', 'Bike', 'Work notes']);
        table.querySelector<HTMLElement>('[data-testid="column-menu-trigger"]')!.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 5));
        const grip = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="column-menu-handle"]'),
        ].find((el) => el.getAttribute('aria-label')?.startsWith('Reorder Customer,'))!;
        expect(document.querySelector('[data-slot="column-menu-fixed"]')).not.toBeNull();
        grip.focus();
        for (const key of [' ', 'ArrowUp', ' ']) {
            grip.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
            await flushPromises();
        }
        expect(heads()).toEqual(['Tag', 'Customer', 'Due', 'Bike', 'Work notes']);
        const reset = [...document.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Reset' && !button.dataset.testid,
        )!;
        reset.click();
        await flushPromises();
        expect(heads()).toEqual(['Tag', 'Due', 'Customer', 'Bike', 'Work notes']);
    });

    // Fails if: a new section goes missing, or its table does not use the part it shows.
    it('draws the link, column, small-table and row-menu sections', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const text = document.body.textContent ?? '';
        for (const title of [
            'Rows that are links',
            'Your own columns',
            'Small table',
            'Totals under the columns',
            'Names that stay',
            'A hint on a column head',
            'Notes that wrap',
            'The open job',
            'Right-click a row',
            'Your own row menu',
            'Rows that open per row',
            'Many rows',
            'Long lists',
            'Rows on their way',
            'Cards, more on the way',
        ]) {
            expect(text).toContain(title);
        }
        expect(document.querySelectorAll('[data-testid="data-table"]')).toHaveLength(25);
        expect(
            document.querySelectorAll('[data-demo="current-row"] tr[aria-current="true"]'),
        ).toHaveLength(1);
        expect(document.querySelectorAll('[data-testid="data-table-totals"]')).toHaveLength(2);
        expect(document.querySelector('a[data-slot="data-table-row-link"]')).not.toBeNull();
        expect(document.querySelector('tfoot [data-slot="pagination"]')).not.toBeNull();
        expect(
            document.querySelectorAll('[data-demo="column-hint"] [data-slot="data-table-hint"]'),
        ).toHaveLength(3);
        expect(
            document.querySelectorAll('[data-demo="column-wrap"] td.wrap-anywhere'),
        ).toHaveLength(10);
        expect(
            document.querySelector('[data-testid="datatable-row-menu"] [data-slot="row-actions"]'),
        ).not.toBeNull();
    });

    // Fails if: the table stops handing a right-click to the page, or the page's own menu does not
    // open there with the row focused and give focus back to the row when it closes.
    it("opens the page's own row menu on a right-click and gives focus back to the row", async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const section = document.querySelector('[data-testid="datatable-own-menu"]')!;
        expect(section.querySelector('[data-slot="row-actions"]')).toBeNull();
        const row = section.querySelector<HTMLElement>('tbody tr[data-row-key]')!;
        const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        row.querySelector('td')!.dispatchEvent(menu);
        expect(menu.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(row);
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        expect(items.map((item) => item.textContent?.trim())).toEqual(['Open', 'Mark as ready']);
        expect(document.querySelector('[data-slot="menu-content"]')?.textContent).toContain(
            row.getAttribute('data-row-key')!,
        );
        items[1]!.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(section.textContent).toContain(`marked ${row.getAttribute('data-row-key')} ready`);
        expect(document.activeElement).toBe(row);
    });

    // Fails if: the card section draws a table where a viewport answers, or loses its status.
    it('draws the card section as cards where the viewport answers its query', async () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: media === '(min-width: 0px)',
                media,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            })),
        );
        try {
            mount(DataTableView, { attachTo: document.body });
            await flushPromises();
            const section = document.querySelector('[data-testid="datatable-cards"]')!;
            expect(section.querySelector('table')).toBeNull();
            const cards = section.querySelectorAll('[data-slot="data-table-card"]');
            expect(cards).toHaveLength(4);
            expect(
                cards[0]!.querySelector('[data-slot="data-table-card-status"] [data-slot="badge"]'),
            ).not.toBeNull();
            expect(
                section.querySelector('[data-testid="data-table-sort-control"]')?.textContent,
            ).toContain('Due · earliest first');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    // Fails if: the table does not draw the caller's empty state in its empty row, or the
    // state's reset does not reach the page.
    it('draws an empty state in the filtered table, whose reset brings the jobs back', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const card = document.querySelector('[data-testid="table-empty-slot"]')!;
        const empty = card.querySelector(
            '[data-testid="data-table-empty"] [data-slot="empty-state"]',
        )!;
        expect(empty.getAttribute('data-variant')).toBe('no-results');
        expect(empty.getAttribute('data-size')).toBe('block');
        (empty.querySelector('button') as HTMLButtonElement).click();
        await flushPromises();
        expect(card.querySelector('[data-testid="data-table-empty"]')).toBeNull();
        expect(card.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(2);
    });

    // Fails if: the shelf is not drawn as a tree, or the flat switch does not reach the table.
    it('draws the shelf as a tree, seven levels deep, and flat on demand', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const shelf = () => document.querySelector('[data-testid="datatable-tree"]')!;
        expect(shelf().querySelector('table')!.getAttribute('role')).toBe('treegrid');
        const deepest = Array.from(shelf().querySelectorAll('tbody tr')).find((tr) =>
            tr.textContent?.includes('Pads, finned, 2 pairs'),
        )!;
        expect(deepest.getAttribute('aria-level')).toBe('7');
        expect(deepest.querySelector('[data-slot="data-table-tree-deep"]')).not.toBeNull();
        shelf().querySelector<HTMLElement>('label [role="checkbox"]')!.click();
        await flushPromises();
        expect(shelf().querySelector('table')!.hasAttribute('role')).toBe(false);
        expect(shelf().querySelectorAll('tbody tr[data-row-key]')).toHaveLength(16);
    });
});

describe('the table of rows that open per row', () => {
    // Fails if: the collected job still opens, or is still a stop.
    it('leaves the collected job unopenable and opens the others', async () => {
        mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        const scope = document.querySelector('[data-testid="datatable-per-row"]')!;
        const row = (id: string) =>
            scope.querySelector<HTMLElement>(
                `[data-testid="data-table-row"][data-row-key="${id}"]`,
            )!;
        expect(row('W-1045').hasAttribute('tabindex')).toBe(false);
        expect(row('W-1045').className).not.toContain('cursor-pointer');
        row('W-1045').querySelector('td')!.click();
        await flushPromises();
        expect(scope.textContent).toContain('nothing yet');
        const first = scope.querySelector<HTMLElement>('[data-testid="data-table-row"]')!;
        expect(first.getAttribute('tabindex')).toBe('0');
        first.querySelector('td')!.click();
        await flushPromises();
        expect(scope.textContent).toContain(`row ${first.getAttribute('data-row-key')}`);
    });
});

describe('the many-rows table', () => {
    const manyTable = (page: ReturnType<typeof mount>) => {
        const table = page
            .findAllComponents(DataTable)
            .find(
                (found) =>
                    (found.props() as Record<string, unknown>).virtual === true &&
                    found.vm.$attrs['aria-label'] === 'Parts on the shelf',
            );
        if (table === undefined) throw new Error('no windowed table on the page');
        return table;
    };
    // A generic component's props are typed `never` from outside; read them as a record.
    const many = (page: ReturnType<typeof mount>) =>
        manyTable(page).props() as { rows: unknown[]; loadingMore: boolean };

    // Fails if: the windowed table draws every part it holds.
    it('the many-rows table draws fewer rows than it holds', async () => {
        const page = mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        expect(many(page).rows.length).toBe(1000);
        const scope = document.querySelector('[data-testid="datatable-many"]')!;
        const drawn = scope.querySelectorAll('[data-testid="data-table-row"]').length;
        expect(drawn).toBeGreaterThan(0);
        expect(drawn).toBeLessThan(100);
    });

    // Fails if: the end of the rows does not bring the next page, or brings it without a wait.
    it('loading more appends a page', async () => {
        const page = mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        vi.useFakeTimers();
        try {
            manyTable(page).vm.$emit('endReached');
            await flushPromises();
            expect(many(page).loadingMore).toBe(true);
            vi.advanceTimersByTime(600);
            await flushPromises();
            expect(many(page).rows.length).toBe(2000);
            expect(many(page).loadingMore).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('the long lists', () => {
    const table = (page: ReturnType<typeof mount>, label: string) => {
        const found = page
            .findAllComponents(DataTable)
            .find((one) => one.vm.$attrs['aria-label'] === label);
        if (found === undefined) throw new Error(`no table "${label}" on the page`);
        return found;
    };
    // A generic component's props are typed `never` from outside; read them as a record.
    const props = (page: ReturnType<typeof mount>, label: string) =>
        table(page, label).props() as Record<string, unknown> & { rows: unknown[] };

    // Fails if: a long table loses its window, its count, its pill or the ground its head takes.
    it('draws 2,000 parts windowed, on the page and in a card, with the count and the pill', async () => {
        const page = mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        for (const [label, surface, wrapper] of [
            ['Parts in the store', 'page', 'datatable-long'],
            ['Parts in the back room', 'card', 'datatable-long-card'],
        ] as const) {
            const shown = props(page, label);
            expect(shown.rows).toHaveLength(2000);
            expect(shown).toMatchObject({
                virtual: true,
                selectionCount: true,
                backToTop: true,
                stickySurface: surface,
            });
            const scope = document.querySelector(`[data-testid="${wrapper}"]`)!;
            expect(scope.querySelectorAll('[data-testid="data-table-row"]').length).toBeLessThan(
                100,
            );
            expect(
                scope.querySelector('[data-slot="data-table-selection-count"]')?.textContent,
            ).toBe('Selected: 2 of 2,000');
        }
        expect(
            document.querySelector('[data-testid="datatable-long-card"] [data-slot="card"]'),
        ).not.toBeNull();
    });

    // Fails if: the reserved table stops reserving, or its pages arrive without a wait.
    it('reserves 5,000 rows and loads the next page after a moment', async () => {
        const page = mount(DataTableView, { attachTo: document.body });
        await flushPromises();
        expect(props(page, 'Parts on order')).toMatchObject({
            virtual: true,
            reserveRows: true,
            rowCount: 5000,
        });
        expect(props(page, 'Parts on order').rows).toHaveLength(250);
        vi.useFakeTimers();
        try {
            table(page, 'Parts on order').vm.$emit('endReached');
            await flushPromises();
            expect(props(page, 'Parts on order').loadingMore).toBe(true);
            vi.advanceTimersByTime(600);
            await flushPromises();
            expect(props(page, 'Parts on order').rows).toHaveLength(500);
            expect(props(page, 'Parts on order').loadingMore).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });

    // Fails if: the card list's "loading more" line is not on the page.
    it('draws the card list with its loading more line', async () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: media === '(min-width: 0px)',
                media,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            })),
        );
        try {
            mount(DataTableView, { attachTo: document.body });
            await flushPromises();
            const scope = document.querySelector('[data-testid="datatable-more-cards"]')!;
            expect(scope.querySelectorAll('[data-slot="data-table-card"]')).toHaveLength(3);
            expect(
                scope.querySelector('[data-slot="data-table-cards-more"]')?.textContent,
            ).toContain('Loading data…');
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
